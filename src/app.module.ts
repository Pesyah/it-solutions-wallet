import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { createHandler } from 'graphql-http/lib/use/express';
import { GraphQLResolveInfo, Kind, SelectionSetNode } from 'graphql';
import { authenticate, readKeys, Identity } from './auth';
import { schema } from './app.resolver';
import { Ledger } from './ledger';
import { PrismaModule } from './prisma/prisma.module';

function needsHistory(info: GraphQLResolveInfo): boolean {
  const visited = new Set<string>();
  function visit(set: SelectionSetNode | undefined): boolean {
    return !!set?.selections.some((s) => {
      if (s.kind === Kind.FRAGMENT_SPREAD) {
        if (visited.has(s.name.value)) return false;
        visited.add(s.name.value);
        return visit(info.fragments[s.name.value]?.selectionSet);
      }
      return (
        (s.kind === Kind.FIELD && s.name.value === 'transactions') ||
        visit(s.selectionSet)
      );
    });
  }
  return info.fieldNodes.some((n) => visit(n.selectionSet));
}
@Module({ imports: [PrismaModule], providers: [Ledger] })
class AppModule {}
export async function createApp() {
  const keys = readKeys(process.env.WALLET_KEYS);
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn'],
  });
  const ledger = app.get(Ledger);
  type Args = { accountId: number; amount: string; requestId: string };
  const rootValue = {
    ping: () => 'pong',
    user: (
      { name }: { name: string },
      who: Identity,
      info: GraphQLResolveInfo,
    ) => ledger.user(name, who, needsHistory(info)),
    deposit: ({ accountId, amount, requestId }: Args, who: Identity) =>
      ledger.post({ from: null, to: accountId, amount, requestId }, who),
    withdraw: ({ accountId, amount, requestId }: Args, who: Identity) =>
      ledger.post({ from: accountId, to: null, amount, requestId }, who),
    transfer: (
      args: { from: number; to: number; amount: string; requestId: string },
      who: Identity,
    ) => ledger.post(args, who),
  };
  app.use(
    '/graphql',
    createHandler({
      schema,
      rootValue,
      context: (req) => {
        try {
          return authenticate(req.raw.headers.authorization, keys);
        } catch {
          return [
            null,
            {
              status: 401,
              statusText: 'Unauthorized',
              headers: { 'WWW-Authenticate': 'Bearer' },
            },
          ] as const;
        }
      },
    }),
  );
  app.enableShutdownHooks();
  return app;
}
