import { useToastStore } from '../store/toasts';
import { triggerTelegramImpact } from '../telegram/webApp';

let audioContext: AudioContext | null = null;

/** Заказы, о которых уже сообщили (SSE и опрос списка не должны дублировать сигнал). */
const announcedOrderIds = new Set<string>();
const MAX_ANNOUNCED = 500;

export function notifyNewOrder() {
  triggerTelegramImpact();
  playNewOrderTone();
}

/**
 * Звук/вибрация/тост «Новый заказ» — не более одного раза на заказ.
 * Вызывается и из SSE (`order_status` со статусом 0), и при появлении
 * новых ID в списке заказов.
 */
export function announceNewOrders(orderIds: Array<string | number>) {
  const fresh = orderIds
    .map((id) => String(id))
    .filter((id) => id.length > 0 && !announcedOrderIds.has(id));

  if (!fresh.length) return;

  fresh.forEach((id) => announcedOrderIds.add(id));
  if (announcedOrderIds.size > MAX_ANNOUNCED) {
    const overflow = announcedOrderIds.size - MAX_ANNOUNCED;
    Array.from(announcedOrderIds)
      .slice(0, overflow)
      .forEach((id) => announcedOrderIds.delete(id));
  }

  notifyNewOrder();
  useToastStore.getState().showToast({
    type: 'order',
    title: fresh.length > 1 ? `Новые заказы: ${fresh.length}` : `Новый заказ № ${fresh[0]}`,
    message:
      fresh.length > 1 ? `№ ${fresh.join(', № ')}` : 'Ожидает принятия',
    orderId: fresh.length === 1 ? fresh[0] : undefined,
    durationMs: 10_000,
  });
}

/** Отметить заказы как известные без сигнала (первая загрузка списка). */
export function markOrdersKnown(orderIds: Array<string | number>) {
  orderIds.forEach((id) => {
    const key = String(id);
    if (key) announcedOrderIds.add(key);
  });
}

function playNewOrderTone() {
  const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextCtor) return;

  try {
    audioContext ??= new AudioContextCtor();

    if (audioContext.state === 'suspended') {
      void audioContext.resume();
    }

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(880, audioContext.currentTime);
    oscillator.frequency.setValueAtTime(1174, audioContext.currentTime + 0.09);
    gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.06, audioContext.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.26);

    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.28);
  } catch {
    // Browsers can block audio until the first user gesture; Telegram haptic still works.
  }
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}
