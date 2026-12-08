# GraphQL wallet

A runnable sample based on hopeinframeworks/template-319. NestJS serves GraphQL, PostgreSQL stores the ledger, and nginx balances two stateless application replicas.

## Start

```sh
docker compose up --build -d
docker compose ps -a
```

Open http://localhost:3917/graphql using a GraphQL client. The proxy binds to loopback. The migration job must exit with status 0. Stop the project with `docker compose down`. The named database volume survives shutdown.

## Access and a first query

The shipped tokens are public local fixtures. For another deployment, set `WALLET_ENV_FILE` to a private file with unique `WALLET_KEYS` and set `DB_PASSWORD`. Use a secrets manager and a TLS-terminating gateway before exposing the service. An owner may read their own wallet, withdraw, and send transfers. Only the cashier can deposit. The example uses Alice's local fixture.

```sh
curl -s http://localhost:3917/graphql -H 'Content-Type: application/json' -H 'Authorization: Bearer local-only-alice-key' --data '{"query":"{ user(name: \"Alice\") { name accounts { currency balance available transactions { amount createdAt } } monthlyStats { month currency income expense count } } }"}'
```

Supply amounts as positive fixed-point strings with up to two fractional digits. The API returns decimal strings, including trailing zeros. Each mutation requires a UUID request ID. Retry the same operation with the same ID after a timeout. Changing its arguments returns a conflict. Transfers require different accounts in the same currency. Transaction amounts are signed from the perspective of each account. Stats report completed external flows by UTC month and currency, including refunds in the direction in which money actually moved.

```graphql
mutation {
  transfer(from: 101, to: 201, amount: "12.35", requestId: "d504ef81-13f1-4023-886b-487b449d9913") {
    id
    amount
  }
}
```

## Verification

Node.js 22.12+ is required for local checks.

```sh
npm ci
npm test
npm run lint
```

The integration suite writes a small transfer in the test database. Use a disposable project name and the seed data. The following command runs the same test against the two replica DNS names on their private Docker network.

```sh
docker compose -p it-solutions-wallet-test up -d --build
docker compose -p it-solutions-wallet-test exec -T --index 1 -e TEST_WALLET_URLS=http://it-solutions-wallet-test-app-1:3917/graphql,http://it-solutions-wallet-test-app-2:3917/graphql app node - < tests/integration/wallet.test.cjs
docker compose -p it-solutions-wallet-test down
```

PowerShell equivalent for the test command:

```powershell
Get-Content -Raw tests/integration/wallet.test.cjs | docker compose -p it-solutions-wallet-test exec -T --index 1 -e TEST_WALLET_URLS=http://it-solutions-wallet-test-app-1:3917/graphql,http://it-solutions-wallet-test-app-2:3917/graphql app node -
```

## Results on the seed data

The following responses were captured through nginx for the three exact, case-sensitive names. Each includes the requested account history; currency is included in monthly stats to keep unlike units separate.

<details><summary>Alice</summary>

~~~json
{"data":{"user":{"name":"Alice","accounts":[{"currency":"USD","balance":"5723.68","available":"5423.68","transactions":[{"amount":"2500.10","createdAt":"2025-12-15T09:00:00Z"},{"amount":"0.10","createdAt":"2026-01-02T10:00:00Z"},{"amount":"0.20","createdAt":"2026-01-02T10:05:00Z"},{"amount":"-45.67","createdAt":"2026-01-05T18:00:00Z"},{"amount":"-45.67","createdAt":"2026-01-06T03:00:00Z"},{"amount":"-1000.00","createdAt":"2026-01-10T12:00:00Z"},{"amount":"2500.10","createdAt":"2026-01-15T09:00:00Z"},{"amount":"-199.99","createdAt":"2026-01-20T14:00:00Z"},{"amount":"50.00","createdAt":"2026-01-25T11:00:00Z"},{"amount":"-20.00","createdAt":"2026-01-31T23:59:59.999Z"},{"amount":"0.30","createdAt":"2026-02-01T00:00:00Z"},{"amount":"-12.34","createdAt":"2026-02-01T04:30:00Z"},{"amount":"49.99","createdAt":"2026-02-03T11:00:00Z"},{"amount":"-33.33","createdAt":"2026-02-10T10:00:00Z"},{"amount":"-33.33","createdAt":"2026-02-11T10:00:00Z"},{"amount":"-33.33","createdAt":"2026-02-12T10:00:00Z"},{"amount":"-150.00","createdAt":"2026-02-14T10:00:00Z"},{"amount":"75.25","createdAt":"2026-02-15T10:00:00Z"},{"amount":"-1100.00","createdAt":"2026-02-20T12:00:00Z"},{"amount":"100.00","createdAt":"2026-02-28T22:00:00Z"},{"amount":"-300.00","createdAt":"2026-03-05T10:00:00Z"},{"amount":"-80.00","createdAt":"2026-03-06T10:00:00Z"},{"amount":"-64.50","createdAt":"2026-03-07T10:00:00Z"},{"amount":"-25.00","createdAt":"2026-03-08T10:00:00Z"},{"amount":"-25.00","createdAt":"2026-03-09T10:00:00Z"},{"amount":"1000.00","createdAt":"2026-03-10T10:00:00Z"},{"amount":"2500.10","createdAt":"2026-03-12T09:00:00Z"},{"amount":"500.00","createdAt":"2026-03-20T12:00:00Z"},{"amount":"200.00","createdAt":"2026-04-01T12:00:00Z"},{"amount":"-9.97","createdAt":"2026-12-01T08:00:00Z"}]},{"currency":"USD","balance":"501.23","available":"301.23","transactions":[{"amount":"1000.00","createdAt":"2026-01-10T12:00:00Z"},{"amount":"1.23","createdAt":"2026-02-01T00:00:01Z"},{"amount":"-500.00","createdAt":"2026-03-20T12:00:00Z"},{"amount":"-200.00","createdAt":"2026-04-01T12:00:00Z"}]},{"currency":"EUR","balance":"972.62","available":"972.62","transactions":[{"amount":"1012.00","createdAt":"2026-02-20T12:00:00Z"},{"amount":"-19.99","createdAt":"2026-02-22T10:00:00Z"},{"amount":"-19.99","createdAt":"2026-02-23T10:00:00Z"},{"amount":"-19.99","createdAt":"2026-02-24T10:00:00Z"},{"amount":"19.99","createdAt":"2026-03-03T10:00:00Z"},{"amount":"0.70","createdAt":"2026-03-25T10:00:00Z"},{"amount":"-0.10","createdAt":"2026-03-26T10:00:00Z"},{"amount":"-500.00","createdAt":"2026-04-02T10:00:00Z"}]},{"currency":"GBP","balance":"0.00","available":"0.00","transactions":[]}],"monthlyStats":[{"month":"2025-12","currency":"USD","income":"2500.10","expense":"0.00","count":1},{"month":"2026-01","currency":"USD","income":"2550.40","expense":"265.66","count":7},{"month":"2026-02","currency":"EUR","income":"1012.00","expense":"59.97","count":4},{"month":"2026-02","currency":"USD","income":"226.77","expense":"1212.33","count":10},{"month":"2026-03","currency":"EUR","income":"20.69","expense":"0.10","count":3},{"month":"2026-03","currency":"USD","income":"2500.10","expense":"64.50","count":2},{"month":"2026-12","currency":"USD","income":"0.00","expense":"9.97","count":1}]}}}
~~~

</details>

<details><summary>Bob</summary>

~~~json
{"data":{"user":{"name":"Bob","accounts":[{"currency":"USD","balance":"620.57","available":"560.57","transactions":[{"amount":"1800.00","createdAt":"2026-01-15T09:00:00Z"},{"amount":"-250.00","createdAt":"2026-01-20T10:00:00Z"},{"amount":"125.00","createdAt":"2026-02-02T10:00:00Z"},{"amount":"150.00","createdAt":"2026-02-14T10:00:00Z"},{"amount":"-75.25","createdAt":"2026-02-15T10:00:00Z"},{"amount":"-500.00","createdAt":"2026-02-18T12:00:00Z"},{"amount":"-88.88","createdAt":"2026-03-01T07:59:59.999Z"},{"amount":"-400.00","createdAt":"2026-03-10T10:00:00Z"},{"amount":"-0.10","createdAt":"2026-03-15T10:00:00Z"},{"amount":"-0.10","createdAt":"2026-03-16T10:00:00Z"},{"amount":"-0.10","createdAt":"2026-03-17T10:00:00Z"},{"amount":"-60.00","createdAt":"2026-03-18T10:00:00Z"},{"amount":"10.00","createdAt":"2026-03-19T10:00:00Z"},{"amount":"400.00","createdAt":"2026-04-05T10:00:00Z"},{"amount":"-400.00","createdAt":"2026-04-20T10:00:00Z"}]},{"currency":"EUR","balance":"309.40","available":"309.40","transactions":[{"amount":"460.00","createdAt":"2026-02-18T12:00:00Z"},{"amount":"-200.00","createdAt":"2026-02-19T10:00:00Z"},{"amount":"50.00","createdAt":"2026-03-01T10:00:00Z"},{"amount":"-0.70","createdAt":"2026-03-25T10:00:00Z"},{"amount":"0.10","createdAt":"2026-03-26T10:00:00Z"}]},{"currency":"EUR","balance":"150.00","available":"116.67","transactions":[{"amount":"200.00","createdAt":"2026-02-19T10:00:00Z"},{"amount":"-50.00","createdAt":"2026-03-01T10:00:00Z"},{"amount":"-33.33","createdAt":"2026-03-02T10:00:00Z"},{"amount":"100.00","createdAt":"2026-03-04T10:00:00Z"}]}],"monthlyStats":[{"month":"2026-01","currency":"USD","income":"1800.00","expense":"250.00","count":2},{"month":"2026-02","currency":"EUR","income":"460.00","expense":"0.00","count":1},{"month":"2026-02","currency":"USD","income":"125.00","expense":"575.25","count":3},{"month":"2026-03","currency":"EUR","income":"0.10","expense":"0.70","count":2},{"month":"2026-03","currency":"USD","income":"10.00","expense":"489.18","count":6},{"month":"2026-04","currency":"USD","income":"400.00","expense":"400.00","count":2}]}}}
~~~

</details>

<details><summary>Charlie</summary>

~~~json
{"data":{"user":{"name":"Charlie","accounts":[{"currency":"USD","balance":"1047.23","available":"1047.23","transactions":[{"amount":"1000.00","createdAt":"2026-01-01T01:00:00Z"},{"amount":"250.00","createdAt":"2026-01-20T10:00:00Z"},{"amount":"-77.77","createdAt":"2026-01-22T10:00:00Z"},{"amount":"-125.00","createdAt":"2026-02-02T10:00:00Z"},{"amount":"-120.00","createdAt":"2026-02-05T10:00:00Z"},{"amount":"-120.00","createdAt":"2026-02-06T10:00:00Z"},{"amount":"120.00","createdAt":"2026-03-02T10:00:00Z"},{"amount":"-5000.00","createdAt":"2026-03-03T10:00:00Z"}]},{"currency":"GBP","balance":"0.00","available":"0.00","transactions":[{"amount":"300.00","createdAt":"2026-03-04T10:00:00Z"},{"amount":"300.00","createdAt":"2026-03-05T10:00:00Z"}]}],"monthlyStats":[{"month":"2026-01","currency":"USD","income":"1250.00","expense":"77.77","count":3},{"month":"2026-02","currency":"USD","income":"0.00","expense":"245.00","count":2},{"month":"2026-03","currency":"USD","income":"120.00","expense":"0.00","count":1}]}}}
~~~

</details>

## Tool use