import { Hotel } from '@mui/icons-material';
import { HudPanel } from './HudPanel';

export interface RestTimerProps {
  /** In-game minutes until the driver has to sleep. Negative when overdue. */
  minutesLeft: number;
  /** How long the driver can drive between sleeps, in in-game minutes. */
  maxMinutes: number;
}

const WARNING_MINUTES = 120;

export const RestTimer = ({ minutesLeft, maxMinutes }: RestTimerProps) => {
  const isOverdue = minutesLeft <= 0;
  return (
    <HudPanel
      Icon={Hotel}
      label={'Rest level'}
      value={formatHoursAndMinutes(Math.abs(minutesLeft))}
      level={minutesLeft / maxMinutes}
      status={
        isOverdue
          ? 'critical'
          : minutesLeft <= WARNING_MINUTES
            ? 'warning'
            : 'normal'
      }
      caption={isOverdue ? 'overdue' : 'until rest'}
    />
  );
};

function formatHoursAndMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}
