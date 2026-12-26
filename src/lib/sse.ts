export type SseMessage = {
  event: string;
  data: string;
  id?: string;
};

/**
 * Потоковый парсер text/event-stream: принимает куски текста, отдаёт
 * собранные события. Строки-комментарии (`:`) — heartbeat сервера.
 */
export function createSseParser(handlers: {
  onMessage: (message: SseMessage) => void;
  onComment?: (comment: string) => void;
}) {
  let buffer = '';
  let eventName = '';
  let dataLines: string[] = [];
  let lastEventId: string | undefined;

  const dispatch = () => {
    if (dataLines.length) {
      handlers.onMessage({
        event: eventName || 'message',
        data: dataLines.join('\n'),
        id: lastEventId,
      });
    }
    eventName = '';
    dataLines = [];
  };

  const processLine = (line: string) => {
    if (line === '') {
      dispatch();
      return;
    }

    if (line.startsWith(':')) {
      handlers.onComment?.(line.slice(1).trim());
      return;
    }

    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? '' : line.slice(colon + 1);
    if (value.startsWith(' ')) value = value.slice(1);

    switch (field) {
      case 'event':
        eventName = value;
        break;
      case 'data':
        dataLines.push(value);
        break;
      case 'id':
        if (!value.includes('\u0000')) lastEventId = value;
        break;
      default:
        // `retry` и неизвестные поля игнорируем: переподключением управляет клиент.
        break;
    }
  };

  return {
    push(chunk: string) {
      buffer += chunk;
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';
      lines.forEach(processLine);
    },
  };
}

export type SseStreamOptions = {
  url: string;
  headers: Record<string, string>;
  signal: AbortSignal;
  onOpen?: () => void;
  onMessage: (message: SseMessage) => void;
  /** Любые данные из сокета, включая heartbeat-комментарии. */
  onActivity?: () => void;
};

export class SseHttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'SseHttpError';
    this.status = status;
  }
}

/**
 * Открывает SSE через fetch (EventSource не умеет передавать заголовок
 * Authorization, а токен в URL передавать нельзя). Промис завершается,
 * когда сервер закрыл поток; отклоняется при сетевой/HTTP-ошибке или abort.
 */
export async function readSseStream(options: SseStreamOptions) {
  const response = await fetch(options.url, {
    method: 'GET',
    headers: { Accept: 'text/event-stream', ...options.headers },
    cache: 'no-store',
    signal: options.signal,
  });

  if (!response.ok) {
    let message = `HTTP ${response.status}`;
    try {
      const payload = (await response.json()) as {
        message?: string;
        error?: { message?: string };
      };
      message = payload?.error?.message || payload?.message || message;
    } catch {
      // тело не JSON — оставляем HTTP-код
    }
    throw new SseHttpError(response.status, message);
  }

  if (!response.body) {
    throw new Error('Браузер не поддерживает потоковое чтение ответа');
  }

  options.onOpen?.();

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const parser = createSseParser({ onMessage: options.onMessage });

  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      options.onActivity?.();
      parser.push(decoder.decode(value, { stream: true }));
    }
    parser.push(decoder.decode());
  } finally {
    reader.releaseLock();
  }
}
