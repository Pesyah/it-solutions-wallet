# Decisions

Why this project is built the way it is, in the owner's own words. Each
`<!-- OWNER: ... -->` block is for you to replace with your answer.


## Money type

Chosen: NUMERIC(18,2) in PostgreSQL; fixed-point strings on the wire (migration and src/ledger.ts).

<!-- OWNER: which type you store and return amounts as, and why; what the
README output would look like with the other option -->


## Primary keys and seed data

Chosen: The additional migration advances all three SERIAL sequences to their seed maxima.

<!-- OWNER: what happens on the first insert after the seed, and how you
handled it -->


## Balance and available

Chosen: Completed signed entries determine balance; outstanding outgoing holds reduce available until a completed or failed child closes them, including partial capture. See account_funds in the wallet migration.

<!-- OWNER: which transactions count towards balance and towards available
(statuses, holds, parent_id), with an example from the data -->


## Monthly stats

Chosen: UTC calendar months, one group per currency, gross settled external inflows and outflows; own transfers excluded. Refunds appear in the actual month and direction of settlement (user_months).

<!-- OWNER: how months are cut (time zone), what counts as income and
expense (own-account transfers, refunds, chargebacks), and what you do about
accounts in different currencies -->


## Mutations and concurrency

Chosen: Row locks in ascending account ID order cover all writers in PostgreSQL; READ COMMITTED checks availability after locking. A transactional advisory lock and unique UUID protect replay (Ledger.post).

<!-- OWNER: what stops two concurrent withdrawals or transfers from
overdrawing an account when the app runs in two replicas -->


## Nested data in GraphQL

Chosen: One repeatable-read snapshot; user, accounts and monthly aggregates take three data queries. A fourth set-based query loads history only when requested, including aliases and fragments.

<!-- OWNER: how user -> accounts -> transactions / monthlyStats are loaded,
and what queries hit the database for the README query (without
transactions) -->


## Database initialization

Chosen: One Compose migrate job completes before either app starts. Previously applied migration files are unchanged.

<!-- OWNER: how and where migrations run, what happens when two replicas
start at the same time, and how you would make them run exactly once -->


## Dockerfile

Chosen: A multistage image contains Node, compiled output, generated client, its engine and production dependencies; the CLI runs in the migration image. The verified application image measured 529338091 bytes on Docker Desktop.

<!-- OWNER: what ends up in the final image and why; its size and start
time -->


## Template conventions

Chosen: The two stateless replicas share PostgreSQL locks, with no process-local balance cache. The existing NestJS/GraphQL application bootstrap is reused; neither sticky routing nor CQRS services are needed here. Tests run with node:test.

<!-- OWNER: which conventions from .claude/skills you kept, changed or
removed, and why -->


## What I delegated

Chosen: Codex implemented the wallet, adapted the existing NestJS bootstrap, authored tests and documentation, and executed verification. Owner explanations below remain for the applicant.

<!-- OWNER: what you wrote or decided yourself, what you delegated to a
tool, and how you checked the result -->

