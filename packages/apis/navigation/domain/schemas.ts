import { z } from 'zod';

export const SpeedSchema = z.object({
  value: z.number(), // m/s
  kph: z.number(),
  mph: z.number(),
});

export const PositionSchema = z.object({
  X: z.number(),
  Y: z.number(),
  Z: z.number(),
});

export const OrientationSchema = z.object({
  // [0(north), 1], CCW
  heading: z.number().min(0).max(1),
});

export const JobLocationSchema = z.object({
  city: z.object({
    id: z.string().max(12),
    name: z.string().max(100),
  }),
  company: z.object({
    id: z.string().max(12),
    name: z.string().max(100),
  }),
});

export const TruckSimTelemetrySchema = z.object({
  navigation: z.object({
    speedLimit: SpeedSchema,
    // in-game milliseconds until the driver has to sleep. negative when overdue.
    // optional, because older telemetry clients don't send it.
    nextRestStop: z.number().optional(),
    // what's left of the route in the game's own GPS. 0 when it has no route.
    distance: z.number().optional(), // m
    time: z.number().optional(), // in-game milliseconds
  }),
  truck: z.object({
    speed: SpeedSchema,
    // these are optional, because older telemetry clients don't send them.
    odometer: z.number().optional(), // km
    fuel: z
      .object({
        value: z.number(), // liters
        capacity: z.number(), // liters
        range: z.number(), // km
      })
      .optional(),
    position: PositionSchema,
    orientation: OrientationSchema,
    acceleration: z.object({
      linearVelocity: PositionSchema,
      linearAcceleration: PositionSchema,
      angularVelocity: PositionSchema,
      angularAcceleration: PositionSchema,
    }),
  }),
  trailer: z.object({
    attached: z.boolean(),
    position: PositionSchema,
    orientation: OrientationSchema,
  }),
  job: z.object({
    destination: JobLocationSchema,
    source: JobLocationSchema,
    cargo: z
      .object({
        name: z.string().max(200),
        mass: z.number(), // kg
        isLoaded: z.boolean(),
      })
      .optional(),
    deliverBy: z.number().optional(), // minutes since Day 0
    income: z.number().optional(),
  }),
  // about the last job that was delivered or cancelled
  jobEnd: z
    .object({
      time: z.number(), // minutes since Day 0
      // these flip whenever a job is delivered or cancelled
      delivered: z.boolean(),
      cancelled: z.boolean(),
      distanceKm: z.number(),
      revenue: z.number().optional(),
      earnedXp: z.number().optional(),
      cargoDamage: z.number().optional(), // [0, 1]
    })
    .optional(),
  // about the last fine
  fine: z
    .object({
      // flips whenever the driver is fined
      active: z.boolean(),
      amount: z.number(),
    })
    .optional(),
  // from the latest save file
  bank: z
    .object({
      balance: z.number(),
      ageMs: z.number(),
    })
    .optional(),
  game: z.object({
    game: z.object({
      name: z.enum(['ats', 'ets2']),
    }),
    paused: z.boolean(),
    timestamp: z.object({
      // goes up when game isn't paused
      value: z.number(),
    }),
    time: z.object({
      // minutes since Day 0
      value: z.number(),
    }),
    scale: z.number(),
  }),
});
