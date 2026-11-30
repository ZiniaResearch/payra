-- Add migration script here
ALTER TABLE sms_jobs
    ADD COLUMN credit_balance_id UUID REFERENCES sms_credit_balances (id),
    ADD COLUMN credits_reserved INTEGER NOT NULL DEFAULT 0,
    ADD CONSTRAINT sms_jobs_valid_credit_reservation
        CHECK (
            credits_reserved >= 0
            AND (credits_reserved = 0 OR credit_balance_id IS NOT NULL)
        );
