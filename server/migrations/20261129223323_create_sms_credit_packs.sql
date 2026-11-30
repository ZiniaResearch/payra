-- Add migration script here
CREATE TABLE sms_credit_packs (
    code TEXT PRIMARY KEY,
    credits INTEGER NOT NULL CHECK (credits > 0),
    price_poisha INTEGER NOT NULL CHECK (price_poisha > 0),
    validity_days INTEGER NOT NULL CHECK (validity_days > 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

INSERT INTO sms_credit_packs (code, credits, price_poisha, validity_days)
VALUES
    ('small', 20, 1000, 365),
    ('large', 40, 2000, 365);
