WITH due AS (
    SELECT id, credit_balance_id, credits_reserved
    FROM sms_jobs
    WHERE status = 'queued' AND send_by <= statement_timestamp()
    ORDER BY send_by, id
    LIMIT 250
    FOR UPDATE
), expired AS (
    UPDATE sms_jobs AS job
    SET status = 'expired', credits_reserved = 0
    FROM due
    WHERE job.id = due.id
    RETURNING due.credit_balance_id, due.credits_reserved
), refunds AS (
    SELECT credit_balance_id, sum(credits_reserved)::integer AS credits
    FROM expired
    WHERE credits_reserved > 0
    GROUP BY credit_balance_id
), locked_balances AS MATERIALIZED (
    -- Take balance locks in the same order when multiple schedulers run.
    SELECT balance.id, refunds.credits
    FROM sms_credit_balances AS balance
    JOIN refunds ON refunds.credit_balance_id = balance.id
    ORDER BY balance.id
    FOR NO KEY UPDATE OF balance
)
UPDATE sms_credit_balances AS balance
SET reserved_credits = balance.reserved_credits - locked_balances.credits,
    available_credits = balance.available_credits + CASE
        WHEN balance.expires_at > clock_timestamp() THEN locked_balances.credits
        ELSE 0
    END
FROM locked_balances
WHERE balance.id = locked_balances.id;
