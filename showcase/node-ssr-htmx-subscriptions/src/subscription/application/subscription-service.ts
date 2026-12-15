import {
  assertPageRequest,
  assertSubscriptionTransition,
  assertSubscribeInput,
  assertPauseInput,
  assertCancelInput,
  type Subscription,
  type SubscribeInput,
  type PauseInput,
  type CancelInput,
  type Page,
  type PageRequest,
} from '../domain/subscription.js';
import { SubscriptionStatus } from '../domain/subscription-status.js';
import { type IntegrationEvent } from '../domain/events.js';
import type { SubscriptionRepository } from './subscription-repository.js';

export type EventQueue = {
  enqueue(event: IntegrationEvent): void;
};

export type SubscriptionServiceDeps = {
  subscriptions: SubscriptionRepository;
  events: EventQueue;
};

export function createSubscriptionOperations(deps: SubscriptionServiceDeps) {
  return {
    /** Creates the subscription from the input; fields it does not have start empty. */
    async createSubscription(input: SubscribeInput): Promise<Subscription> {
      assertSubscribeInput(input);
      const saved = await deps.subscriptions.insert({
        customerEmail: input.customerEmail,
        plan: input.plan,
        startDate: input.startDate,
        resumeOn: null,
        status: SubscriptionStatus.ACTIVE,
      });
      return saved;
    },

    /** Command on an existing subscription; its @transition is checked against the current status. */
    async pauseSubscription(id: number, input: PauseInput): Promise<Subscription | null> {
      const existing = await deps.subscriptions.findById(id);
      if (!existing) {
        return null;
      }
      assertSubscriptionTransition(existing, [SubscriptionStatus.ACTIVE], 'pauseSubscription');
      assertPauseInput(input);
      const saved = await deps.subscriptions.update({
        id,
        expectedVersion: existing.version,
        customerEmail: existing.customerEmail,
        plan: existing.plan,
        startDate: existing.startDate,
        resumeOn: input.resumeOn,
        status: SubscriptionStatus.PAUSED,
      });
      return saved;
    },

    /** Command on an existing subscription; its @transition is checked against the current status. */
    async resumeSubscription(id: number): Promise<Subscription | null> {
      const existing = await deps.subscriptions.findById(id);
      if (!existing) {
        return null;
      }
      assertSubscriptionTransition(existing, [SubscriptionStatus.PAUSED], 'resumeSubscription');
      const saved = await deps.subscriptions.update({
        id,
        expectedVersion: existing.version,
        customerEmail: existing.customerEmail,
        plan: existing.plan,
        startDate: existing.startDate,
        resumeOn: existing.resumeOn,
        status: SubscriptionStatus.ACTIVE,
      });
      return saved;
    },

    /** Command on an existing subscription; its @transition is checked against the current status. */
    async cancelSubscription(id: number, input: CancelInput): Promise<Subscription | null> {
      const existing = await deps.subscriptions.findById(id);
      if (!existing) {
        return null;
      }
      assertSubscriptionTransition(
        existing,
        [SubscriptionStatus.ACTIVE, SubscriptionStatus.PAUSED],
        'cancelSubscription',
      );
      assertCancelInput(input);
      const saved = await deps.subscriptions.update({
        id,
        expectedVersion: existing.version,
        customerEmail: existing.customerEmail,
        plan: existing.plan,
        startDate: existing.startDate,
        resumeOn: existing.resumeOn,
        status: SubscriptionStatus.CANCELLED,
      });
      return saved;
    },

    async getSubscription(id: number): Promise<Subscription | null> {
      return deps.subscriptions.findById(id);
    },

    async listSubscriptions(page: PageRequest): Promise<Page<Subscription>> {
      assertPageRequest(page);
      return deps.subscriptions.search(page);
    },
  };
}

export type SubscriptionOperations = ReturnType<typeof createSubscriptionOperations>;
