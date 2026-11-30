CREATE INDEX sms_jobs_account_send_at_idx
    ON sms_jobs (account_id, send_at);

-- The composite index also supports account-only lookups.
DROP INDEX sms_jobs_account_id_idx;
