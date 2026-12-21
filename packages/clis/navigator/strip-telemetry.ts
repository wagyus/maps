import type { TruckSimTelemetry } from '@truckermudgeon/navigation/types';
import type { TelemetryData } from 'trucksim-telemetry';
import type { Balance } from './balance-reader';

export function strip(t: TelemetryData, balance?: Balance): TruckSimTelemetry {
  return {
    navigation: {
      speedLimit: t.navigation.speedLimit,
      nextRestStop: t.navigation.nextRestStop,
      distance: t.navigation.distance,
      time: t.navigation.time,
    },
    truck: {
      speed: t.truck.speed,
      odometer: t.truck.odometer,
      fuel: {
        value: t.truck.fuel.value,
        capacity: t.truck.fuel.capacity,
        range: t.truck.fuel.range,
      },
      position: t.truck.position,
      orientation: {
        heading: t.truck.orientation.heading,
      },
      acceleration: {
        linearVelocity: t.truck.acceleration.linearVelocity ?? {
          X: 0,
          Y: 0,
          Z: 0,
        },
        linearAcceleration: t.truck.acceleration.linearAcceleration ?? {
          X: 0,
          Y: 0,
          Z: 0,
        },
        angularVelocity: t.truck.acceleration.angularVelocity,
        angularAcceleration: t.truck.acceleration.angularAcceleration,
      },
    },
    trailer: {
      position: t.trailer.position,
      orientation: {
        heading: t.trailer.orientation.heading,
      },
      attached: t.trailer.attached,
    },
    job: {
      destination: t.job.destination,
      source: t.job.source,
      cargo: {
        name: t.job.cargo.name,
        mass: t.job.cargo.mass,
        isLoaded: t.job.cargo.isLoaded,
      },
      deliverBy: t.job.expectedDeliveryTimestamp.value,
      income: t.job.income,
    },
    jobEnd: t.events && {
      time: t.events.job.delivered.deliveredTimestamp.value,
      delivered: t.events.job.delivered.active,
      cancelled: t.events.job.cancelled.active,
      distanceKm: t.events.job.delivered.distance.km,
      revenue: t.events.job.delivered.revenue,
      earnedXp: t.events.job.delivered.earnedXP,
      cargoDamage: t.events.job.delivered.cargoDamage,
    },
    fine: t.events && {
      active: !!t.events.fine.active,
      amount: t.events.fine.amount,
    },
    bank: balance && {
      balance: balance.balance,
      ageMs: Math.max(0, Date.now() - balance.savedAt),
    },
    game: {
      game: {
        name: t.game.game.name as 'ats' | 'ets2',
      },
      paused: t.game.paused,
      timestamp: {
        value: t.game.timestamp.value,
      },
      time: {
        value: t.game.time.value,
      },
      scale: t.game.scale,
    },
  };
}
