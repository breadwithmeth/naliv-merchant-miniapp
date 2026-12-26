import { useState } from 'react';
import { CANCEL_REASONS } from '../lib/statuses';
import { Button } from './Button';
import { Dialog } from './Dialog';

export function CancelOrderDialog({
  open,
  busy,
  onCancel,
  onClose,
}: {
  open: boolean;
  busy?: boolean;
  onCancel: (status: number) => void;
  onClose: () => void;
}) {
  const [status, setStatus] = useState(51);

  return (
    <Dialog
      open={open}
      title="Отмена заказа"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Закрыть
          </Button>
          <Button variant="danger" onClick={() => onCancel(status)} disabled={busy}>
            {busy ? 'Отмена' : 'Отменить заказ'}
          </Button>
        </>
      }
    >
      <fieldset>
        <legend className="label-text mb-2">Причина отмены</legend>
        <div className="border-b border-line">
          {CANCEL_REASONS.map((reason) => (
            <label
              key={reason.status}
              className="flex min-h-[52px] cursor-pointer items-center gap-3 border-t border-line py-2 text-body-l"
            >
              <input
                type="radio"
                name="cancel-reason"
                value={reason.status}
                checked={status === reason.status}
                onChange={() => setStatus(reason.status)}
                className="h-5 w-5 shrink-0 accent-accent"
              />
              <span>{reason.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="mt-3 text-small text-fg-2">Отменённый заказ нельзя вернуть в работу.</p>
    </Dialog>
  );
}
