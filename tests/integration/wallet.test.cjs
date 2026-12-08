// Run against TWO fresh API processes pointing at the same seeded test database.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const urls = (process.env.TEST_WALLET_URLS || '').split(',').filter(Boolean);
const tokens = JSON.parse(
  process.env.WALLET_KEYS ||
    '{"$cashier":"local-only-cashier-key","Alice":"local-only-alice-key","Bob":"local-only-bob-key","Charlie":"local-only-charlie-key"}',
);
async function graphql(url, query, variables, owner) {
  const r = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + tokens[owner],
    },
    body: JSON.stringify({ query, variables }),
  });
  assert.equal(r.status, 200);
  return r.json();
}
const userQuery =
  'query($name:String!){user(name:$name){name accounts{id currency balance available transactions{id amount createdAt status}} monthlyStats{month currency income expense count}}}';
const withdraw =
  'mutation($n:Int!,$v:String!,$k:ID!){withdraw(accountId:$n,amount:$v,requestId:$k){id amount}}';
const deposit = withdraw.replace('withdraw(', 'deposit(');
const transfer =
  'mutation($a:Int!,$b:Int!,$v:String!,$k:ID!){transfer(from:$a,to:$b,amount:$v,requestId:$k){id amount}}';
test('seed balances, atomic mutations, idempotency and authorization across separate replicas', async () => {
  assert.equal(
    urls.length,
    2,
    'Set TEST_WALLET_URLS to two distinct replica URLs',
  );
  assert.notEqual(urls[0], urls[1]);
  const unauthorized = await fetch(urls[0], {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: '{ping}' }),
  });
  assert.equal(unauthorized.status, 401);
  const charlie = (
    await graphql(urls[0], userQuery, { name: 'Charlie' }, 'Charlie')
  ).data.user;
  assert.equal(charlie.accounts.find((a) => a.id === 301).balance, '1047.23');
  const startGbp = BigInt(
    charlie.accounts.find((a) => a.id === 302).available.replace('.', ''),
  );
  const jan = charlie.monthlyStats.find(
    (r) => r.month === '2026-01' && r.currency === 'USD',
  );
  assert.deepEqual(jan, {
    month: '2026-01',
    currency: 'USD',
    income: '1250.00',
    expense: '77.77',
    count: 3,
  });
  const alice = (await graphql(urls[0], userQuery, { name: 'Alice' }, 'Alice'))
    .data.user;
  const usd = alice.accounts.find((a) => a.id === 101);
  const cents = (s) => BigInt(s.replace('.', ''));
  assert.equal(cents(usd.balance) - cents(usd.available), 30000n);
  assert.equal(alice.accounts.find((a) => a.id === 104).available, '0.00');
  assert.ok(alice.monthlyStats.some((s) => s.currency === 'EUR'));
  assert.ok(
    (await graphql(urls[1], userQuery, { name: 'Alice' }, 'Bob')).errors,
  );
  const op = { n: 104, v: '1.00', k: randomUUID() };
  assert.ok((await graphql(urls[0], deposit, op, 'Alice')).errors);
  const credited = await graphql(urls[0], deposit, op, '$cashier');
  assert.equal(credited.data.deposit.amount, '1.00');
  assert.ok(credited.data.deposit.id > 70);
  const retry = await graphql(urls[1], deposit, op, '$cashier');
  assert.deepEqual(retry.data, credited.data);
  assert.ok(
    (await graphql(urls[1], deposit, { ...op, v: '1.01' }, '$cashier')).errors,
  );
  const attempts = await Promise.all(
    urls.map((url) =>
      graphql(url, withdraw, { n: 104, v: '0.75', k: randomUUID() }, 'Alice'),
    ),
  );
  assert.equal(attempts.filter((x) => x.data?.withdraw).length, 1);
  assert.equal(
    attempts.filter(
      (x) => x.errors?.[0]?.extensions?.code === 'INSUFFICIENT_FUNDS',
    ).length,
    1,
  );
  assert.ok(
    (
      await graphql(
        urls[0],
        withdraw,
        { n: 104, v: '0.01', k: randomUUID() },
        'Bob',
      )
    ).errors,
  );
  assert.ok(
    (
      await graphql(
        urls[0],
        transfer,
        { a: 104, b: 101, v: '0.01', k: randomUUID() },
        'Alice',
      )
    ).errors,
  );
  const transferOp = { a: 104, b: 302, v: '0.25', k: randomUUID() };
  const copies = await Promise.all(
    urls.map((url) => graphql(url, transfer, transferOp, 'Alice')),
  );
  assert.ok(copies[0].data?.transfer);
  assert.deepEqual(copies[0].data, copies[1].data);
  const after = (await graphql(urls[1], userQuery, { name: 'Alice' }, 'Alice'))
    .data.user;
  assert.equal(after.accounts.find((a) => a.id === 104).available, '0.00');
  const dest = (
    await graphql(urls[0], userQuery, { name: 'Charlie' }, 'Charlie')
  ).data.user;
  assert.equal(
    cents(dest.accounts.find((a) => a.id === 302).available) - startGbp,
    25n,
  );
});
