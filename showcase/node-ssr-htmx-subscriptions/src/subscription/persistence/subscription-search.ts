import { Prisma } from '@prisma/client';
import type { PageRequest, Sort, SortField } from '../domain/subscription.js';
import type { DbClient } from '../../infrastructure/transactions/transaction-manager.js';

const sortColumns: Record<SortField, string> = {
  id: 'c.id',
  customerEmail: 'c.customer_email',
};

/**
 * Extension point: the search query. Generated once; regeneration keeps your changes.
 * A text named like a column, or like a member of a JSON array column, matches as a case-insensitive
 * contains. Another value is equal to the column of its name and type. Criteria with no stored counterpart are ignored.
 */
export async function searchSubscriptions(
  db: DbClient,
  page: PageRequest,
): Promise<{ ids: bigint[]; total: number }> {
  const conditions: Prisma.Sql[] = [];
  const where = conditions.length > 0 ? Prisma.join(conditions, ' AND ') : Prisma.sql`TRUE`;
  const order = orderBy(page.sort);
  const offset = page.page * page.limit;

  const totalRows = await db.$queryRaw<{ count: bigint }[]>`
    SELECT COUNT(*)::bigint AS count
    FROM subscription c
    WHERE ${where}
  `;
  const idRows = await db.$queryRaw<{ id: bigint }[]>`
    SELECT c.id
    FROM subscription c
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
