import type { Subscription, Page, PageRequest } from '../domain/subscription.js';
import type { Plan } from '../domain/plan.js';
import type { SubscriptionStatus } from '../domain/subscription-status.js';

export type NewSubscription = {
  customerEmail: string;
  plan: Plan;
  startDate: string;
  resumeOn: string | null;
  status: SubscriptionStatus;
};

export type SubscriptionUpdate = {
  id: number;
  expectedVersion: number;
  customerEmail: string;
  plan: Plan;
  startDate: string;
  resumeOn: string | null;
  status: SubscriptionStatus;
};

export interface SubscriptionRepository {
  insert(input: NewSubscription): Promise<Subscription>;
  findById(id: number): Promise<Subscription | null>;
  update(input: SubscriptionUpdate): Promise<Subscription>;
  deleteById(id: number): Promise<void>;
  search(page: PageRequest): Promise<Page<Subscription>>;
}
