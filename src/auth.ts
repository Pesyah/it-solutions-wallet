import { timingSafeEqual } from 'node:crypto';
import { GraphQLError } from 'graphql';
export function failure(message: string, code: string): never {
  throw new GraphQLError(message, { extensions: { code } });
}
export type Identity = { owner: string; cashier: boolean };
export function authenticate(
  header: string | undefined,
  keys: ReadonlyMap<string, Identity>,
): Identity {
  const match = /^Bearer (\S+)$/.exec(header ?? '');
  if (match) {
    const value = Buffer.from(match[1]);
    for (const [key, identity] of keys) {
      const expected = Buffer.from(key);
      if (value.length === expected.length && timingSafeEqual(value, expected))
        return identity;
    }
  }
  return failure('Valid bearer credential required', 'UNAUTHENTICATED');
}
export function readKeys(raw: string | undefined): Map<string, Identity> {
  const config: unknown = JSON.parse(raw ?? '{}');
  if (!config || typeof config !== 'object' || Array.isArray(config))
    throw Error('Invalid WALLET_KEYS');
  const keys = new Map<string, Identity>();
  for (const [owner, key] of Object.entries(config)) {
    if (!owner || typeof key !== 'string' || key.length < 16 || keys.has(key))
      throw Error('Invalid or duplicate wallet credential');
    keys.set(key, { owner, cashier: owner === '$cashier' });
  }
  if (!keys.size) throw Error('WALLET_KEYS must be configured');
  return keys;
}
