-- Add migration script here
CREATE TABLE sms_credit_balances (
    id UUID PRIMARY KEY DEFAULT uuidv7(),
    account_id UUID NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    available_credits INTEGER NOT NULL DEFAULT 0,
    reserved_credits INTEGER NOT NULL DEFAULT 0,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT sms_credit_balances_nonnegative_credits
        CHECK (available_credits >= 0 AND reserved_credits >= 0),

    CONSTRAINT sms_credit_balances_valid_expiry
        CHECK (expires_at > created_at)
);

CREATE INDEX sms_credit_balances_account_latest_idx
    ON sms_credit_balances (account_id, created_at DESC, id DESC);
