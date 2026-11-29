CREATE INDEX sms_jobs_account_history_idx
    ON sms_jobs (account_id, created_at DESC, id DESC)
    WHERE status <> 'cancelled';
