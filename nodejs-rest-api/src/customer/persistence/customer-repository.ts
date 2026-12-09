import { Prisma } from '@prisma/client';
import type {
  CustomerRepository,
  CustomerUpdate,
  NewCustomer,
} from '../application/customer-repository.js';
import type { Address, Customer, Page, PageRequest, PaymentMethod } from '../domain/customer.js';
import { ConflictError } from '../domain/errors.js';
import { isPaymentMethodType } from '../domain/payment-method-type.js';
import type {
  DbClient,
  TransactionManager,
} from '../../infrastructure/transactions/transaction-manager.js';
import { searchCustomers } from './customer-search.js';

const customerInclude = {
  paymentMethods: { orderBy: { id: 'asc' as const } },
};

type CustomerRow = Prisma.CustomerGetPayload<{ include: typeof customerInclude }>;

export function createCustomerRepository(transactions: TransactionManager): CustomerRepository {
  return {
    insert(input) {
      return insertCustomer(transactions.client(), input);
    },
    findById(id) {
      return findCustomer(transactions.client(), id);
    },
    update(input) {
      return updateCustomer(transactions.client(), input);
    },
    deleteById(id) {
      return deleteCustomer(transactions.client(), id);
    },
    async search(criteria, page) {
      const db = transactions.client();
      const found = await searchCustomers(db, criteria, page);
      return toPage(await findCustomers(db, found.ids), found.total, page);
    },
  };
}

async function insertCustomer(db: DbClient, input: NewCustomer): Promise<Customer> {
  const created = await db.customer.create({
    data: {
      name: input.name,
      email: input.email,
      addresses: addressesToJson(input.addresses),
      version: 0,
      createdBy: input.actor,
      createdDate: input.at,
      lastModifiedBy: input.actor,
      lastModifiedDate: input.at,
      paymentMethods: {
        create: input.paymentMethods.map((paymentMethod) => ({
          type: paymentMethod.type,
          cardNumber: paymentMethod.cardNumber,
          version: 0,
          createdBy: input.actor,
          createdDate: input.at,
          lastModifiedBy: input.actor,
          lastModifiedDate: input.at,
        })),
      },
    },
    include: customerInclude,
  });
  return toCustomer(created);
}

async function findCustomer(db: DbClient, id: number): Promise<Customer | null> {
  const row = await db.customer.findUnique({
    where: { id: BigInt(id) },
    include: customerInclude,
  });
  return row ? toCustomer(row) : null;
}

async function updateCustomer(db: DbClient, input: CustomerUpdate): Promise<Customer> {
  const updated = await db.customer.updateMany({
    where: { id: BigInt(input.id), version: input.expectedVersion },
    data: {
      name: input.name,
      email: input.email,
      addresses: addressesToJson(input.addresses),
      version: { increment: 1 },
      lastModifiedBy: input.actor,
      lastModifiedDate: input.at,
    },
  });
  if (updated.count !== 1) {
    throw new ConflictError(`customer ${input.id} version conflict`);
  }

  for (const change of input.paymentMethods) {
    if (change.op === 'delete') {
      await db.paymentMethod.delete({ where: { id: BigInt(change.id) } });
      continue;
    }
    if (change.op === 'create') {
      await db.paymentMethod.create({
        data: {
          type: change.type,
          cardNumber: change.cardNumber,
          version: 0,
          customerId: BigInt(input.id),
          createdBy: input.actor,
          createdDate: input.at,
          lastModifiedBy: input.actor,
          lastModifiedDate: input.at,
        },
      });
      continue;
    }
    const result = await db.paymentMethod.updateMany({
      where: {
        id: BigInt(change.id),
        customerId: BigInt(input.id),
        version: change.version,
      },
      data: {
        type: change.type,
        cardNumber: change.cardNumber,
        version: { increment: 1 },
        lastModifiedBy: input.actor,
        lastModifiedDate: input.at,
      },
    });
    if (result.count !== 1) {
      throw new ConflictError(`paymentMethod ${change.id} version conflict`);
    }
  }

  const row = await db.customer.findUniqueOrThrow({
    where: { id: BigInt(input.id) },
    include: customerInclude,
  });
  return toCustomer(row);
}

async function deleteCustomer(db: DbClient, id: number): Promise<void> {
  await db.customer.deleteMany({ where: { id: BigInt(id) } });
}

/** Load whole aggregates for the ids, keeping the order of `ids`. */
async function findCustomers(db: DbClient, ids: bigint[]): Promise<Customer[]> {
  if (ids.length === 0) {
    return [];
  }
  const rows = await db.customer.findMany({
    where: { id: { in: ids } },
    include: customerInclude,
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.flatMap((id) => {
    const row = byId.get(id);
    return row ? [toCustomer(row)] : [];
  });
}

function toPage(content: Customer[], total: number, page: PageRequest): Page<Customer> {
  return {
    content,
    totalElements: total,
    totalPages: Math.ceil(total / page.limit),
    size: page.limit,
    number: page.page,
    numberOfElements: content.length,
  };
}

function addressesToJson(value: Address[] | null): Prisma.InputJsonValue | typeof Prisma.DbNull {
  if (value == null) return Prisma.DbNull;
  return value;
}

function toCustomer(row: CustomerRow): Customer {
  return {
    id: asId(row.id),
    version: row.version,
    name: row.name,
    email: row.email,
    addresses: readAddresses(row.addresses),
    paymentMethods: row.paymentMethods.map(toPaymentMethod),
    createdBy: row.createdBy,
    createdDate: row.createdDate,
    lastModifiedBy: row.lastModifiedBy,
    lastModifiedDate: row.lastModifiedDate,
  };
}

function toPaymentMethod(row: CustomerRow['paymentMethods'][number]): PaymentMethod {
  if (!isPaymentMethodType(row.type)) {
    throw new Error(`unknown paymentMethod type ${row.type}`);
  }
  return {
    id: asId(row.id),
    version: row.version,
    type: row.type,
    cardNumber: row.cardNumber,
    createdBy: row.createdBy,
    createdDate: row.createdDate,
    lastModifiedBy: row.lastModifiedBy,
    lastModifiedDate: row.lastModifiedDate,
  };
}

function readAddresses(value: Prisma.JsonValue): Address[] | null {
  if (value == null) return null;
  if (!Array.isArray(value)) {
    throw new Error('customer.addresses is not a JSON array');
  }
  return value.map((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error(`customer.addresses[${index}] is not an object`);
    }
    const street = item.street;
    const city = item.city;
    if (typeof street !== 'string' || typeof city !== 'string') {
      throw new Error(`customer.addresses[${index}] is missing street or city`);
    }
    return { street, city };
  });
}

function asId(value: bigint): number {
  const id = Number(value);
  if (!Number.isSafeInteger(id)) {
    throw new Error(`id ${value.toString()} exceeds Number.MAX_SAFE_INTEGER`);
  }
  return id;
}
