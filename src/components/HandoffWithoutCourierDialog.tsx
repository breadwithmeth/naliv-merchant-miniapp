import { useState } from 'react';
import {
  HANDOFF_WITHOUT_COURIER_REASONS,
  type HandoffWithoutCourierReason,
} from '../lib/statuses';
import { Button } from './Button';
import { Dialog } from './Dialog';

export function HandoffWithoutCourierDialog({
  open,
  busy,
  onConfirm,
  onClose,
}: {
  open: boolean;
  busy?: boolean;
  onConfirm: (reason: HandoffWithoutCourierReason) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState<HandoffWithoutCourierReason>('pickup');
  const selected = HANDOFF_WITHOUT_COURIER_REASONS.find((item) => item.reason === reason);

  return (
    <Dialog
      open={open}
      title="Выдан без курьера"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Закрыть
          </Button>
          <Button
            variant={reason === 'client_refused' ? 'danger' : 'primary'}
            onClick={() => onConfirm(reason)}
            disabled={busy}
          >
            {busy ? 'Сохраняем' : 'Подтвердить'}
          </Button>
        </>
      }
    >
      <fieldset>
        <legend className="label-text mb-2">Как ушёл заказ</legend>
        <div className="border-b border-line">
          {HANDOFF_WITHOUT_COURIER_REASONS.map((item) => (
            <label
              key={item.reason}
              className="flex min-h-[52px] cursor-pointer items-center gap-3 border-t border-line py-2 text-body-l"
            >
              <input
                type="radio"
                name="handoff-reason"
                value={item.reason}
                checked={reason === item.reason}
                onChange={() => setReason(item.reason)}
                className="h-5 w-5 shrink-0 accent-accent"
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="mt-3 text-small text-fg-2">{selected?.hint}</p>
    </Dialog>
  );
}
