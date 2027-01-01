/** Stored as the ZDL values (the position when a member has none): ACTIVE(0), PAUSED(1), CANCELLED(2). */
export const SubscriptionStatus = {
  ACTIVE: 0,
  PAUSED: 1,
  CANCELLED: 2,
} as const;

export type SubscriptionStatus = (typeof SubscriptionStatus)[keyof typeof SubscriptionStatus];

export type SubscriptionStatusName = keyof typeof SubscriptionStatus;

const namesByValue: Record<SubscriptionStatus, SubscriptionStatusName> = {
  [SubscriptionStatus.ACTIVE]: 'ACTIVE',
  [SubscriptionStatus.PAUSED]: 'PAUSED',
  [SubscriptionStatus.CANCELLED]: 'CANCELLED',
};

export function isSubscriptionStatus(value: unknown): value is SubscriptionStatus {
  return Object.values(SubscriptionStatus).includes(value as SubscriptionStatus);
}

export function subscriptionStatusFromName(name: string): SubscriptionStatus | undefined {
  if (Object.hasOwn(SubscriptionStatus, name)) {
    return SubscriptionStatus[name as SubscriptionStatusName];
  }
  return undefined;
}

export function subscriptionStatusName(value: SubscriptionStatus): SubscriptionStatusName {
  return namesByValue[value];
}
