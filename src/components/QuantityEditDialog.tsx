import { useEffect, useState } from 'react';
import { toNumber } from '../lib/format';
import type { OrderItem } from '../types/api';
import { Button } from './Button';
import { Dialog } from './Dialog';

export function QuantityEditDialog({
  item,
  open,
  busy,
  onSave,
  onClose,
}: {
  item: OrderItem | null;
  open: boolean;
  busy?: boolean;
  onSave: (amount: number) => void;
  onClose: () => void;
}) {
  const currentAmount = toNumber(item?.amount);
  const [amount, setAmount] = useState(currentAmount || 1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setAmount(currentAmount || 1);
    setError(null);
  }, [currentAmount, open]);

  const submit = () => {
    if (amount <= 0) {
      setError('Количество должно быть больше 0');
      return;
    }

    if (amount > currentAmount) {
      setError('Количество не может быть больше текущего');
      return;
    }

    onSave(amount);
  };

  return (
    <Dialog
      open={open && Boolean(item)}
      title="Изменить количество"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Закрыть
          </Button>
          <Button onClick={submit} disabled={busy}>
            {busy ? 'Сохранение' : 'Сохранить'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <p className="text-body-l font-medium">{item?.name || 'Товар'}</p>
          <p className="num mt-1 text-small text-fg-2">Сейчас в заказе: {currentAmount}</p>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium" htmlFor="amount">
            Новое количество
          </label>
          <input
            id="amount"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(event) => setAmount(Number(event.target.value))}
            className="field num w-full"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'amount-error' : undefined}
          />
          {error ? (
            <p id="amount-error" className="mt-1.5 text-small text-bad">
              {error}
            </p>
          ) : (
            <p className="mt-1.5 text-small text-fg-2">Можно только уменьшить.</p>
          )}
        </div>
      </div>
    </Dialog>
  );
}
