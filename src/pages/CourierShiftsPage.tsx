import { useQuery } from '@tanstack/react-query';
import { RefreshCw, Route } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCourierShifts } from '../api/couriers';
import { Button } from '../components/Button';
import { DateTimeValue } from '../components/DateTimeValue';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { MoneyValue } from '../components/MoneyValue';
import { ScrollShadow } from '../components/ScrollShadow';
import { buttonClassName } from '../components/buttonStyles';
import { safeText, toNumber } from '../lib/format';
import { queryKeys } from '../lib/query';
import type { CourierShift } from '../types/api';

export function CourierShiftsPage() {
  const [inputCourierId, setInputCourierId] = useState('');
  const [courierId, setCourierId] = useState<string | undefined>();

  const shiftsQuery = useQuery({
    queryKey: queryKeys.courierShifts(courierId),
    queryFn: () => getCourierShifts(courierId),
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCourierId(inputCourierId.trim() || undefined);
  };

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="page-title">Смены курьеров</h1>
          <p className="mt-2 text-body text-fg-2">
            Все смены или смены одного курьера по его ID.
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => void shiftsQuery.refetch()}
          disabled={shiftsQuery.isFetching}
          aria-label="Обновить список смен"
          icon={
            <RefreshCw
              className={shiftsQuery.isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'}
              aria-hidden="true"
            />
          }
        />
      </div>

      <form onSubmit={submit} className="mt-6 border-t border-line pt-3">
        <label htmlFor="courier-id" className="label-text mb-1.5 block">
          ID курьера
        </label>
        <div className="flex gap-2 md:max-w-md">
          <input
            id="courier-id"
            value={inputCourierId}
            onChange={(event) => setInputCourierId(event.target.value)}
            className="field num min-w-0 flex-1"
            placeholder="Пусто — все курьеры"
            inputMode="numeric"
            enterKeyHint="search"
          />
          <Button type="submit" variant="secondary">
            Показать
          </Button>
        </div>
      </form>

      {shiftsQuery.isLoading ? <LoadingState label="Загрузка смен" /> : null}

      {shiftsQuery.isError ? (
        <ErrorState
          message={shiftsQuery.error.message}
          onRetry={() => void shiftsQuery.refetch()}
        />
      ) : null}

      {!shiftsQuery.isLoading && !shiftsQuery.isError && !shiftsQuery.data?.length ? (
        <EmptyState
          title="Смены не найдены"
          message={courierId ? 'У этого курьера нет смен.' : 'Сервер вернул пустой список смен.'}
          icon={<Route />}
        />
      ) : null}

      {shiftsQuery.data?.length ? (
        <ScrollShadow className="mt-6" label="Смены курьеров">
          <table className="data-table min-w-[760px]">
            <thead>
              <tr>
                <th scope="col">Курьер</th>
                <th scope="col">Начало</th>
                <th scope="col">Окончание</th>
                <th scope="col">Статус</th>
                <th scope="col" className="!text-right">Заказы</th>
                <th scope="col" className="!text-right">Сумма</th>
                <th scope="col">
                  <span className="sr-only">Детали</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shiftsQuery.data.map((shift) => (
                <ShiftRow key={getShiftId(shift)} shift={shift} />
              ))}
            </tbody>
          </table>
        </ScrollShadow>
      ) : null}
    </div>
  );
}

function ShiftRow({ shift }: { shift: CourierShift }) {
  const shiftId = getShiftId(shift);
  const courierId = shift.courier_id ?? shift.courier?.courier_id ?? shift.courier?.id;
  const detailUrl = `/couriers/shifts/${shiftId}?courier_id=${courierId ?? ''}`;

  return (
    <tr>
      <td className="font-semibold">
        {safeText(shift.courier?.name ?? shift.courier?.login, 'Курьер')}
      </td>
      <td className="text-fg-2"><DateTimeValue value={shift.started_at} /></td>
      <td className="text-fg-2">
        {shift.ended_at ? <DateTimeValue value={shift.ended_at} /> : null}
      </td>
      <td>{shiftStatusLabel(shift.status)}</td>
      <td className="text-right">{toNumber(shift.orders_count ?? shift.totals?.orders_count)}</td>
      <td className="text-right font-semibold">
        <MoneyValue value={shift.total_amount ?? shift.totals?.total_amount} />
      </td>
      <td className="w-px text-right">
        <Link
          to={detailUrl}
          className={buttonClassName('secondary', 'default', '-my-2 min-h-touch px-3')}
        >
          Открыть
        </Link>
      </td>
    </tr>
  );
}

function shiftStatusLabel(status?: string | null) {
  switch (String(status ?? '').toUpperCase()) {
    case 'CLOSED':
      return 'Закрыта';
    case 'ACTIVE':
    case 'OPEN':
      return 'Идёт';
    default:
      return safeText(status, '');
  }
}

function getShiftId(shift: CourierShift) {
  return String(shift.shift_id ?? shift.id ?? '');
}
