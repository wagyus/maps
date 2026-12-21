import type { Meta, StoryObj } from '@storybook/react';
import { BankBalance } from './BankBalance';
import { DeliveryTimer } from './DeliveryTimer';
import { FuelGauge } from './FuelGauge';
import { TripScoreCard } from './TripScoreCard';

const meta = {
  title: 'HUD/Panels',
  parameters: {
    layout: 'centered',
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Fuel: Story = {
  render: () => <FuelGauge level={0.52} rangeKm={701} units={'imperial'} />,
};

export const LowFuel: Story = {
  render: () => <FuelGauge level={0.12} rangeKm={90} units={'metric'} />,
};

export const Balance: Story = {
  render: () => (
    <BankBalance balance={53_868} minutesOld={3} currency={'USD'} />
  ),
};

export const Delivery: Story = {
  render: () => (
    <DeliveryTimer
      minutesLeft={492}
      minutesToArrival={410}
      income={12_345}
      currency={'USD'}
    />
  ),
};

export const TripScore: Story = {
  render: () => (
    <TripScoreCard
      trip={{
        id: 1,
        cargoName: 'Lumber',
        cargoMassKg: 20_000,
        distanceKm: 167,
        jobDistanceKm: 167,
        fuelLiters: 52,
        expectedLitersPer100Km: 34,
        score: 84,
      }}
      units={'imperial'}
      onClose={() => undefined}
    />
  ),
};
