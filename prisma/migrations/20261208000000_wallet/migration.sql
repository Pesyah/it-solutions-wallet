ALTER TABLE transactions ALTER COLUMN amount TYPE numeric(18,2) USING amount::numeric(18,2);
ALTER TABLE transactions ADD COLUMN request_id uuid UNIQUE;
ALTER TABLE transactions ADD CONSTRAINT positive_amount CHECK (amount > 0),
 ADD CONSTRAINT has_endpoint CHECK (account_from IS NOT NULL OR account_to IS NOT NULL),
 ADD CONSTRAINT distinct_endpoints CHECK (account_from IS DISTINCT FROM account_to);
CREATE UNIQUE INDEX users_exact_name ON users(name);
CREATE INDEX tx_source ON transactions(account_from);
CREATE INDEX tx_destination ON transactions(account_to);
CREATE INDEX tx_parent ON transactions(parent_id);
SELECT setval(pg_get_serial_sequence('transactions','id'),max(id)) FROM transactions;
SELECT setval(pg_get_serial_sequence('accounts','id'),max(id)) FROM accounts;
SELECT setval(pg_get_serial_sequence('users','id'),max(id)) FROM users;

CREATE VIEW ledger_entries AS
 SELECT t.*, endpoint.account_id, endpoint.direction,
        t.amount * endpoint.direction AS signed_amount
 FROM transactions t CROSS JOIN LATERAL
 (VALUES(t.account_from,-1),(t.account_to,1)) endpoint(account_id,direction)
 WHERE endpoint.account_id IS NOT NULL;

CREATE VIEW account_funds AS
 SELECT a.id, a.user_id, a.currency,
   coalesce(sum(e.signed_amount) FILTER (WHERE e.status='COMPLETED'),0) AS balance,
   coalesce(sum(e.signed_amount) FILTER (WHERE e.status='COMPLETED'),0)
   - coalesce(sum(e.amount) FILTER (WHERE e.status='HELD' AND e.direction=-1
       AND NOT EXISTS (SELECT 1 FROM transactions c WHERE c.parent_id=e.id AND c.status IN ('COMPLETED','FAILED'))),0) AS available
 FROM accounts a LEFT JOIN ledger_entries e ON e.account_id=a.id GROUP BY a.id;

CREATE VIEW user_months AS
 SELECT a.user_id, a.currency, to_char(e.created_at AT TIME ZONE 'UTC','YYYY-MM') AS month,
  coalesce(sum(e.amount) FILTER (WHERE e.direction=1),0) AS income,
  coalesce(sum(e.amount) FILTER (WHERE e.direction=-1),0) AS expense,
  count(*)::int AS count
 FROM ledger_entries e JOIN accounts a ON a.id=e.account_id
 LEFT JOIN accounts other_account ON other_account.id=CASE WHEN e.direction=1 THEN e.account_from ELSE e.account_to END
 WHERE e.status='COMPLETED' AND other_account.user_id IS DISTINCT FROM a.user_id
 GROUP BY 1,2,3;
