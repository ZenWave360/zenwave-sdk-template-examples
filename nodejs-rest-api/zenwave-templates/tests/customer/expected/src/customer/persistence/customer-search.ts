import { Prisma } from '@prisma/client';
import type { CustomerSearchCriteria, PageRequest, Sort, SortField } from '../domain/customer.js';
import type { DbClient } from '../../infrastructure/transactions/transaction-manager.js';

const sortColumns: Record<SortField, string> = {
  id: 'c.id',
  name: 'c.name',
  email: 'c.email',
  createdDate: 'c.created_date',
};

/**
 * Extension point: the search query. Generated once; regeneration keeps your changes.
 * Criteria named like a string column, or like a string member of a JSON array column, match as a
 * case-insensitive contains. Criteria with no stored counterpart are ignored.
 */
export async function searchCustomers(
  db: DbClient,
  criteria: CustomerSearchCriteria,
  page: PageRequest,
): Promise<{ ids: bigint[]; total: number }> {
  const conditions: Prisma.Sql[] = [];
  const name = likePattern(criteria.name);
  if (name) {
    conditions.push(Prisma.sql`c.name ILIKE ${name} ESCAPE '\\'`);
  }
  const email = likePattern(criteria.email);
  if (email) {
    conditions.push(Prisma.sql`c.email ILIKE ${email} ESCAPE '\\'`);
  }
  const city = likePattern(criteria.city);
  if (city) {
    conditions.push(Prisma.sql`EXISTS (
      SELECT 1
      FROM jsonb_array_elements(COALESCE(c.addresses::jsonb, '[]'::jsonb)) AS item
      WHERE item->>'city' ILIKE ${city} ESCAPE '\\'
    )`);
  }
  const where = conditions.length > 0 ? Prisma.join(conditions, ' AND ') : Prisma.sql`TRUE`;
  const order = orderBy(page.sort);
  const offset = page.page * page.limit;

  const totalRows = await db.$queryRaw<{ count: bigint }[]>`
    SELECT COUNT(*)::bigint AS count
    FROM customer c
    WHERE ${where}
  `;
  const idRows = await db.$queryRaw<{ id: bigint }[]>`
    SELECT c.id
    FROM customer c
    WHERE ${where}
    ORDER BY ${order}
    LIMIT ${page.limit}
    OFFSET ${offset}
  `;
  return {
    ids: idRows.map((row) => row.id),
    total: Number(totalRows[0]?.count ?? 0n),
  };
}

function orderBy(sorts: readonly Sort[]): Prisma.Sql {
  const effective =
    sorts.length > 0 ? sorts : [{ field: 'id' as const, direction: 'asc' as const }];
  return Prisma.join(
    effective.map((sort) =>
      Prisma.raw(`${sortColumns[sort.field]} ${sort.direction === 'desc' ? 'DESC' : 'ASC'}`),
    ),
    ', ',
  );
}

function likePattern(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  return `%${trimmed.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}
