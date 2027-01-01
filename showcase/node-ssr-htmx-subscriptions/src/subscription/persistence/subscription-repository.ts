import type { Prisma } from '@prisma/client';
import type {
  SubscriptionRepository,
  SubscriptionUpdate,
  NewSubscription,
} from '../application/subscription-repository.js';
import type { Subscription, Page, PageRequest } from '../domain/subscription.js';
import { ConflictError } from '../domain/errors.js';
import { isPlan } from '../domain/plan.js';
import { isSubscriptionStatus } from '../domain/subscription-status.js';
import type {
  DbClient,
  TransactionManager,
} from '../../infrastructure/transactions/transaction-manager.js';
import { searchSubscriptions } from './subscription-search.js';
type SubscriptionRow = Prisma.SubscriptionGetPayload<object>;

export function createSubscriptionRepository(
  transactions: TransactionManager,
): SubscriptionRepository {
  return {
    insert(input) {
      return insertSubscription(transactions.client(), input);
    },
    findById(id) {
      return findSubscription(transactions.client(), id);
    },
    update(input) {
      return updateSubscription(transactions.client(), input);
    },
    deleteById(id) {
      return deleteSubscription(transactions.client(), id);
    },
    async search(page) {
      const db = transactions.client();
      const found = await searchSubscriptions(db, page);
      return toPage(await findSubscriptions(db, found.ids), found.total, page);
    },
  };
}

async function insertSubscription(db: DbClient, input: NewSubscription): Promise<Subscription> {
  const created = await db.subscription.create({
    data: {
      customerEmail: input.customerEmail,
      plan: input.plan,
      startDate: toDbDate(input.startDate),
      resumeOn: input.resumeOn == null ? null : toDbDate(input.resumeOn),
      status: input.status,
      version: 0,
    },
  });
  return toSubscription(created);
}

async function findSubscription(db: DbClient, id: number): Promise<Subscription | null> {
  const row = await db.subscription.findUnique({
    where: { id: BigInt(id) },
  });
  return row ? toSubscription(row) : null;
}

async function updateSubscription(db: DbClient, input: SubscriptionUpdate): Promise<Subscription> {
  const updated = await db.subscription.updateMany({
    where: { id: BigInt(input.id), version: input.expectedVersion },
    data: {
      customerEmail: input.customerEmail,
      plan: input.plan,
      startDate: toDbDate(input.startDate),
      resumeOn: input.resumeOn == null ? null : toDbDate(input.resumeOn),
      status: input.status,
      version: { increment: 1 },
    },
  });
  if (updated.count !== 1) {
    throw new ConflictError(`subscription ${input.id} version conflict`);
  }

  const row = await db.subscription.findUniqueOrThrow({
    where: { id: BigInt(input.id) },
  });
  return toSubscription(row);
}

async function deleteSubscription(db: DbClient, id: number): Promise<void> {
  await db.subscription.deleteMany({ where: { id: BigInt(id) } });
}

/** Load whole aggregates for the ids, keeping the order of `ids`. */
async function findSubscriptions(db: DbClient, ids: bigint[]): Promise<Subscription[]> {
  if (ids.length === 0) {
    return [];
  }
  const rows = await db.subscription.findMany({
    where: { id: { in: ids } },
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.flatMap((id) => {
    const row = byId.get(id);
    return row ? [toSubscription(row)] : [];
  });
}

function toPage(content: Subscription[], total: number, page: PageRequest): Page<Subscription> {
  return {
    content,
    totalElements: total,
    totalPages: Math.ceil(total / page.limit),
    size: page.limit,
    number: page.page,
    numberOfElements: content.length,
  };
}

function toSubscription(row: SubscriptionRow): Subscription {
  if (!isPlan(row.plan)) {
    throw new Error(`unknown subscription plan ${row.plan}`);
  }
  if (!isSubscriptionStatus(row.status)) {
    throw new Error(`unknown subscription status ${row.status}`);
  }
  return {
    id: asId(row.id),
    version: row.version,
    customerEmail: row.customerEmail,
    plan: row.plan,
    startDate: fromDbDate(row.startDate),
    resumeOn: row.resumeOn == null ? null : fromDbDate(row.resumeOn),
    status: row.status,
  };
}

/** `yyyy-mm-dd` to a DATE column value (UTC midnight). */
function toDbDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function fromDbDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function asId(value: bigint): number {
  const id = Number(value);
  if (!Number.isSafeInteger(id)) {
    throw new Error(`id ${value.toString()} exceeds Number.MAX_SAFE_INTEGER`);
  }
  return id;
}
