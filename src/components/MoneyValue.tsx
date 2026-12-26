import { formatMoney } from '../lib/format';

export function MoneyValue({ value }: { value: unknown }) {
  return <span className="num whitespace-nowrap">{formatMoney(value)}</span>;
}
