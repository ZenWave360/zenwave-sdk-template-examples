/** Stored as the ZDL values (the position when a member has none): BASIC(0), PRO(1), TEAM(2). */
export const Plan = {
  BASIC: 0,
  PRO: 1,
  TEAM: 2,
} as const;

export type Plan = (typeof Plan)[keyof typeof Plan];

export type PlanName = keyof typeof Plan;

const namesByValue: Record<Plan, PlanName> = {
  [Plan.BASIC]: 'BASIC',
  [Plan.PRO]: 'PRO',
  [Plan.TEAM]: 'TEAM',
};

export function isPlan(value: unknown): value is Plan {
  return Object.values(Plan).includes(value as Plan);
}

export function planFromName(name: string): Plan | undefined {
  if (Object.hasOwn(Plan, name)) {
    return Plan[name as PlanName];
  }
  return undefined;
}

export function planName(value: Plan): PlanName {
  return namesByValue[value];
}
