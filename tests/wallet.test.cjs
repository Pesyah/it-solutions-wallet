const { test } = require('node:test');
const assert = require('node:assert/strict');
const { normalizeAmount } = require('../dist/ledger');
const { authenticate, readKeys } = require('../dist/auth');
const { schema } = require('../dist/app.resolver');
const { parse, validate } = require('graphql');
test('money is exact at the upper boundary and at a single cent', () => {
  for (const [input, expected] of [
    ['0.01', '0.01'],
    ['1', '1.00'],
    ['1.1', '1.10'],
    ['9999999999999999.99', '9999999999999999.99'],
  ])
    assert.equal(normalizeAmount(input), expected);
});
test('reject invalid amounts before writes', () => {
  for (const input of [
    '0',
    '0.0',
    '0.00',
    '-1',
    '1.000',
    '1e2',
    'NaN',
    '01',
    ' 1',
    '10000000000000000',
  ])
    assert.throws(() => normalizeAmount(input));
});
test('tokens distinguish account owners and cashier', () => {
  const keys = readKeys(
    JSON.stringify({
      Alice: 'local-only-alice-key',
      $cashier: 'local-only-cashier-key',
    }),
  );
  assert.equal(
    authenticate('Bearer local-only-alice-key', keys).owner,
    'Alice',
  );
  assert.equal(
    authenticate('Bearer local-only-cashier-key', keys).cashier,
    true,
  );
  assert.throws(() => authenticate('Bearer invalid', keys));
  assert.throws(() => readKeys('{"Alice":"secret"}'));
  assert.throws(() => readKeys('{}'));
});
test('the requested query is valid GraphQL', () => {
  assert.deepEqual(
    validate(
      schema,
      parse(
        '{user(name:"Alice"){name accounts{currency balance available transactions{amount createdAt}} monthlyStats{month income expense count}}}',
      ),
    ),
    [],
  );
});
