import type { Mission } from './missionTypes';
import { BAKERY } from './missionsBakery';
import { GYM } from './missionsGym';

export type { ClientId, Goal, Mission } from './missionTypes';

export const MISSIONS: readonly Mission[] = [...BAKERY, ...GYM];

export const missionById = (id: string): Mission | undefined => MISSIONS.find((m) => m.id === id);

/** A contract opens when the one before it is finished. The first is always open. */
export const opensAfter = (m: Mission): Mission | null => MISSIONS[MISSIONS.indexOf(m) - 1] ?? null;

export const CLIENTS = {
  crumb: { name: 'Crumb & Co.', trade: 'Bakery', owner: 'Mira', role: 'Owner and head baker' },
  pulse: { name: 'Pulse Gym', trade: 'Gym', owner: 'Sami', role: 'Manager' },
} as const;
