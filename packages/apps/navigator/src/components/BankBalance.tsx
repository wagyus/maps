import { Stack, Typography } from '@mui/joy';

export interface BankBalanceProps {
  balance: number;
  minutesOld: number;
  currency: 'USD' | 'EUR';
}

export const BankBalance = (props: BankBalanceProps) => {
  const { balance, minutesOld, currency } = props;
  const color = balance < 0 ? '#ff5252' : 'white';
  return (
    <Stack
      gap={0.5}
      width={'7.25em'}
      paddingInline={1}
      paddingBlock={0.75}
      borderRadius={'0.5em'}
      alignItems={'end'}
      sx={{ backgroundColor: '#000' }}
    >
      <Typography
        level={'title-lg'}
        lineHeight={1}
        fontWeight={'bold'}
        noWrap={true}
        sx={{ color }}
      >
        {formatMoney(balance, currency)}
      </Typography>
      <Typography level={'body-xs'} lineHeight={1} sx={{ color: 'white' }}>
        {formatAge(minutesOld)}
      </Typography>
    </Stack>
  );
};

function formatMoney(amount: number, currency: 'USD' | 'EUR'): string {
  // big amounts don't fit.
  const isBig = Math.abs(amount) >= 10_000_000;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: isBig ? 2 : 0,
    notation: isBig ? 'compact' : 'standard',
  }).format(amount);
}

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
