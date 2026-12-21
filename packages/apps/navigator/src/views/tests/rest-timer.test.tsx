import { render, screen } from '@testing-library/react';
import { RestTimer } from '../../components/RestTimer';

describe('RestTimer', () => {
  it.each([
    { minutesLeft: 630, time: '10h 30m', percent: '75%', label: 'until rest' },
    { minutesLeft: 840, time: '14h 0m', percent: '100%', label: 'until rest' },
    { minutesLeft: 1, time: '1m', percent: '1%', label: 'until rest' },
    { minutesLeft: 0, time: '0m', percent: '0%', label: 'overdue' },
    { minutesLeft: -70, time: '1h 10m', percent: '0%', label: 'overdue' },
  ])(
    'shows $time $label for $minutesLeft minutes',
    ({ minutesLeft, time, percent, label }) => {
      render(<RestTimer minutesLeft={minutesLeft} maxMinutes={840} />);
      expect(screen.getByText(time)).toBeVisible();
      expect(screen.getByText(percent)).toBeVisible();
      expect(screen.getByText(label)).toBeVisible();
    },
  );
});
