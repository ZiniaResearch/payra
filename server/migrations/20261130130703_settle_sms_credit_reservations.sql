CREATE INDEX sms_jobs_queued_send_by_idx
    ON sms_jobs (send_by, id)
    WHERE status = 'queued';

-- Settle terminal jobs from before result handling cleared their reservations.
WITH settled_jobs AS (
    UPDATE sms_jobs
    SET credits_reserved = 0
    WHERE credits_reserved > 0 AND status NOT IN ('queued', 'sending')
    RETURNING credit_balance_id, status, OLD.credits_reserved
), totals AS (
    SELECT credit_balance_id,
           sum(credits_reserved)::integer AS released,
           coalesce(sum(credits_reserved) FILTER (WHERE status <> 'sent'), 0)::integer AS refunded
    FROM settled_jobs
    GROUP BY credit_balance_id
)
UPDATE sms_credit_balances AS balance
SET reserved_credits = balance.reserved_credits - totals.released,
    available_credits = balance.available_credits + CASE
        WHEN balance.expires_at > statement_timestamp() THEN totals.refunded
        ELSE 0
    END
FROM totals
WHERE balance.id = totals.credit_balance_id;
