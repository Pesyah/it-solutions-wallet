import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { failure, Identity } from './auth';
import { PrismaService } from './prisma/prisma.service';

type Tx = Prisma.TransactionClient;
type Movement = {
  from: number | null;
  to: number | null;
  amount: string;
  requestId: string;
};
type Receipt = { id: number; amount: string };
type Account = { id: number; currency: string; owner: string };
type Previous = Receipt & { from: number | null; to: number | null };
type Entry = {
  accountId: number;
  id: number;
  amount: string;
  status: string;
  createdAt: Date;
};
type Funds = {
  id: number;
  currency: string;
  balance: string;
  available: string;
};
type Month = {
  month: string;
  currency: string;
  income: string;
  expense: string;
  count: number;
};
export function normalizeAmount(value: string): string {
  if (
    !/^(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$/.test(value) ||
    /^0(?:\.0{1,2})?$/.test(value)
  )
    return failure(
      'Amount must be positive, with at most two decimal places',
      'BAD_USER_INPUT',
    );
  const [whole, fraction = ''] = value.split('.');
  return whole + '.' + fraction.padEnd(2, '0');
}
@Injectable()
export class Ledger {
  constructor(private readonly db: PrismaService) {}
  async user(name: string, who: Identity, history: boolean) {
    if (!who.cashier && who.owner !== name)
      return failure('Access denied', 'FORBIDDEN');
    return this.db.$transaction(
      async (tx) => {
        const user = await tx.user.findFirst({
          where: { name },
          select: { id: true, name: true },
        });
        if (!user) return null;
        const accounts = await tx.$queryRaw<
          Funds[]
        >`SELECT id,currency,balance::numeric(30,2)::text,available::numeric(30,2)::text FROM account_funds WHERE user_id=${user.id} ORDER BY id`;
        const monthlyStats = await tx.$queryRaw<
          Month[]
        >`SELECT month,currency,income::numeric(30,2)::text,expense::numeric(30,2)::text,count FROM user_months WHERE user_id=${user.id} ORDER BY month,currency`;
        const entries = history
          ? await tx.$queryRaw<
              Entry[]
            >`SELECT e.account_id AS "accountId",e.id,e.signed_amount::text AS amount,e.status::text,e.created_at AS "createdAt" FROM ledger_entries e JOIN accounts a ON a.id=e.account_id WHERE a.user_id=${user.id} ORDER BY e.created_at,e.id`
          : [];
        const grouped = new Map<
          number,
          Array<Omit<Entry, 'createdAt'> & { createdAt: string }>
        >();
        for (const row of entries) {
          const group = grouped.get(row.accountId) ?? [];
          group.push({ ...row, createdAt: row.createdAt.toISOString() });
          grouped.set(row.accountId, group);
        }
        return {
          name: user.name,
          monthlyStats,
          accounts: accounts.map((a) => ({
            ...a,
            transactions: grouped.get(a.id) ?? [],
          })),
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }

  async post(input: Movement, who: Identity): Promise<Receipt> {
    const { from, to, requestId } = input;
    const amount = normalizeAmount(input.amount);
    if (
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(requestId) ||
      from === to
    )
      return failure('Invalid request ID or endpoints', 'BAD_USER_INPUT');
    if (from === null && !who.cashier)
      return failure('Cashier credential required for deposits', 'FORBIDDEN');
    return this.db.$transaction(
      async (tx) => {
        // Serialize retries even if two callers reuse a key with different endpoints.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(lower(${requestId}),0))`;
        const ids = [
          ...new Set([from, to].filter((n): n is number => n !== null)),
        ].sort((a, b) => a - b);
        const accounts = await tx.$queryRaw<
          Account[]
        >`SELECT a.id,a.currency,u.name AS owner FROM accounts a JOIN users u ON a.user_id=u.id WHERE a.id IN (${Prisma.join(ids)}) ORDER BY a.id FOR UPDATE OF a`;
        const source = accounts.find((a) => a.id === from);
        if (accounts.length !== ids.length)
          return failure('Unknown account', 'BAD_USER_INPUT');
        if (!who.cashier && source?.owner !== who.owner)
          return failure('Access denied', 'FORBIDDEN');
        if (
          accounts.length === 2 &&
          accounts[0].currency !== accounts[1].currency
        )
          return failure(
            'Cross-currency transfer is unsupported',
            'BAD_USER_INPUT',
          );
        const [old] = await tx.$queryRaw<
          Previous[]
        >`SELECT id,amount::text,account_from AS "from",account_to AS "to" FROM transactions WHERE request_id=${requestId}::uuid`;
        if (old) {
          if (old.from !== from || old.to !== to || old.amount !== amount)
            return failure(
              'Request ID already used for a different operation',
              'CONFLICT',
            );
          return { id: old.id, amount: old.amount };
        }
        if (from !== null) await this.ensureFunds(tx, from, amount);
        const [receipt] = await tx.$queryRaw<
          Receipt[]
        >`INSERT INTO transactions(account_from,account_to,amount,status,created_at,request_id) VALUES (${from}::int,${to}::int,${amount}::numeric,'COMPLETED',now(),${requestId}::uuid) RETURNING id,amount::text`;
        return receipt;
      },
      { isolationLevel: 'ReadCommitted' },
    );
  }
  private async ensureFunds(tx: Tx, id: number, amount: string) {
    const [row] = await tx.$queryRaw<
      { enough: boolean }[]
    >`SELECT available>=${amount}::numeric AS enough FROM account_funds WHERE id=${id}`;
    if (!row?.enough)
      return failure('Insufficient available funds', 'INSUFFICIENT_FUNDS');
  }
}
