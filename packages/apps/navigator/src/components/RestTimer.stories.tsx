import type { Meta, StoryObj } from '@storybook/react';
import { RestTimer } from './RestTimer';

const meta = {
  title: 'HUD/Rest Timer',
  component: RestTimer,
  parameters: {
    layout: 'centered',
  },
} satisfies Meta<typeof RestTimer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Rested: Story = {
  args: {
    minutesLeft: 630,
    maxMinutes: 840,
  },
};

export const Tired: Story = {
  args: {
    ...Rested.args,
    minutesLeft: 95,
  },
};

export const Overdue: Story = {
  args: {
    ...Rested.args,
    minutesLeft: -10,
  },
};
