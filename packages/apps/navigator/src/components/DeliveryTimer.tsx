import type { Currency } from './format';
import { formatHoursAndMinutes, formatMoney } from './format';
import { TextPanel } from './TextPanel';

export interface DeliveryTimerProps {
  /** In-game minutes until the job is late. Negative when late. */
  minutesLeft: number;
  /** In-game minutes until arrival, if it's known. */
  minutesToArrival: number | undefined;
  income: number;
  currency: Currency;
}

const WARNING_MINUTES = 60;

export const DeliveryTimer = (props: DeliveryTimerProps) => {
  const { minutesLeft, minutesToArrival, income, currency } = props;
  const spare = minutesLeft - (minutesToArrival ?? 0);
  const isLate = minutesLeft <= 0;
  return (
    <TextPanel
      label={'Delivery deadline'}
      value={formatHoursAndMinutes(Math.abs(minutesLeft))}
      status={
        isLate || spare < 0
          ? 'critical'
          : spare < WARNING_MINUTES
            ? 'warning'
            : 'normal'
      }
      captions={[
        isLate
          ? 'overdue'
          : minutesToArrival == null
            ? 'to deliver'
            : spare < 0
              ? `late by ${formatHoursAndMinutes(-spare)}`
              : `${formatHoursAndMinutes(spare)} to spare`,
        `pays ${formatMoney(income, currency)}`,
      ]}
    />
  );
};
