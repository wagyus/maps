import type { Currency } from './format';
import { formatMoney } from './format';
import { TextPanel } from './TextPanel';

export interface BankBalanceProps {
  balance: number;
  minutesOld: number;
  currency: Currency;
}

export const BankBalance = (props: BankBalanceProps) => (
  <TextPanel
    label={'Bank balance'}
    value={formatMoney(props.balance, props.currency)}
    status={props.balance < 0 ? 'critical' : 'normal'}
    captions={[formatAge(props.minutesOld)]}
  />
);

function formatAge(minutes: number): string {
  if (minutes < 1) {
    return 'just saved';
  }
  if (minutes < 60) {
    return `${minutes} min ago`;
  }
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours} hr ago` : 'over a day ago';
}
