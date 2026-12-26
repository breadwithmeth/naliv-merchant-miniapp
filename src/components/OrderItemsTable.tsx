import { Package, Pencil } from 'lucide-react';
import { BASE_URL } from '../api/client';
import { formatMoney, formatNumber, safeText } from '../lib/format';
import type { OrderItem } from '../types/api';
import { Button } from './Button';
import { ScrollShadow } from './ScrollShadow';

function resolveImage(src?: string | null) {
  if (!src) return null;
  if (src.startsWith('http')) return src;
  if (src.startsWith('/')) return `${BASE_URL}${src}`;
  return src;
}

function splitBarcodes(value?: string | null) {
  return (value ?? '')
    .split(',')
    .map((code) => code.trim())
    .filter(Boolean);
}

function itemKey(item: OrderItem) {
  return String(item.relation_id ?? item.item_id ?? item.name);
}

function quantityText(item: OrderItem) {
  return `${formatNumber(item.amount)} ${item.unit?.trim() || 'шт'}`;
}

function optionNames(item: OrderItem) {
  return (item.options ?? [])
    .map((option) => safeText(option.option_name || option.name, ''))
    .filter(Boolean);
}

function Thumb({ item, size }: { item: OrderItem; size: 'sm' | 'md' }) {
  const image = resolveImage(item.img);
  const box = size === 'sm' ? 'h-11 w-11' : 'h-12 w-12';
  return (
    <div
      className={`${box} flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface-2 text-fg-2`}
      aria-hidden="true"
    >
      {image ? (
        <img src={image} alt="" className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <Package className="h-5 w-5" strokeWidth={1.5} />
      )}
    </div>
  );
}

/**
 * Товары заказа: на телефоне — список строк, от 768 px — плоская таблица.
 * Кнопка изменения количества показывается, только когда правка разрешена.
 */
export function OrderItemsTable({
  items,
  canEdit,
  onEdit,
}: {
  items: OrderItem[];
  canEdit: boolean;
  onEdit: (item: OrderItem) => void;
}) {
  if (!items.length) {
    return <p className="py-4 text-small text-fg-2">Состав заказа не передан.</p>;
  }

  return (
    <>
      <ul className="-mx-4 md:hidden">
        {items.map((item) => {
          const barcodes = splitBarcodes(item.barcode);
          const options = optionNames(item);
          const name = safeText(item.name, 'Товар');
          return (
            <li
              key={itemKey(item)}
              className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 border-b border-line px-4 py-2.5"
            >
              <Thumb item={item} size="sm" />
              <div className="min-w-0">
                <p className="line-clamp-2 text-body font-medium leading-snug">{name}</p>
                {options.length ? (
                  <p className="mt-0.5 truncate text-small text-fg-2">{options.join(' · ')}</p>
                ) : null}
                <p className="num mt-0.5 truncate text-small text-fg-2">
                  {quantityText(item)} × {formatMoney(item.price)}
                  {barcodes.length
                    ? ` · ШК ${barcodes[0]}${barcodes.length > 1 ? ` +${barcodes.length - 1}` : ''}`
                    : ''}
                </p>
              </div>
              {canEdit ? (
                <Button
                  variant="secondary"
                  size="icon"
                  onClick={() => onEdit(item)}
                  aria-label={`Изменить количество: ${name}`}
                  icon={<Pencil className="h-[18px] w-[18px]" aria-hidden="true" />}
                />
              ) : (
                <span />
              )}
            </li>
          );
        })}
      </ul>

      <ScrollShadow className="hidden md:block" label="Товары заказа">
        <table className="data-table min-w-[680px]">
          <thead>
            <tr>
              <th scope="col">Товар</th>
              <th scope="col">Штрихкоды</th>
              <th scope="col" className="!text-right">
                Кол-во
              </th>
              <th scope="col" className="!text-right">
                Цена
              </th>
              <th scope="col" className="!text-right">
                Итог
              </th>
              {canEdit ? (
                <th scope="col">
                  <span className="sr-only">Действия</span>
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const options = optionNames(item);
              const name = safeText(item.name, 'Товар');
              return (
                <tr key={itemKey(item)}>
                  <td className="min-w-[260px]">
                    <div className="flex gap-3">
                      <Thumb item={item} size="md" />
                      <div className="min-w-0">
                        <p className="font-medium">{name}</p>
                        {item.description ? (
                          <p className="mt-0.5 line-clamp-2 text-small text-fg-2">
                            {item.description}
                          </p>
                        ) : null}
                        {options.length ? (
                          <p className="mt-0.5 text-small text-fg-2">{options.join(' · ')}</p>
                        ) : null}
                      </div>
                    </div>
                  </td>
                  <td className="max-w-56 break-words text-small text-fg-2">
                    {splitBarcodes(item.barcode).join(', ')}
                  </td>
                  <td className="whitespace-nowrap text-right font-semibold">{quantityText(item)}</td>
                  <td className="whitespace-nowrap text-right text-fg-2">{formatMoney(item.price)}</td>
                  <td className="whitespace-nowrap text-right font-semibold">
                    {formatMoney(item.total_cost)}
                  </td>
                  {canEdit ? (
                    <td className="w-px whitespace-nowrap text-right">
                      <Button
                        variant="secondary"
                        className="min-h-touch px-3"
                        onClick={() => onEdit(item)}
                        aria-label={`Изменить количество: ${name}`}
                        icon={<Pencil className="h-4 w-4" aria-hidden="true" />}
                      >
                        Изменить
                      </Button>
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </ScrollShadow>
    </>
  );
}
