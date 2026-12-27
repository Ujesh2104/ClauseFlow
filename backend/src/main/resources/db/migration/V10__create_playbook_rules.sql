CREATE TABLE IF NOT EXISTS playbook_rules (
    id BIGINT PRIMARY KEY,
    payment_days_max INT NOT NULL DEFAULT 45,
    liability_cap_required BOOLEAN NOT NULL DEFAULT TRUE,
    notice_days_min INT NOT NULL DEFAULT 30,
    updated_by_email VARCHAR(255),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO playbook_rules (id, payment_days_max, liability_cap_required, notice_days_min, updated_by_email)
VALUES (1, 45, TRUE, 30, 'system@clauseflow.com')
ON CONFLICT (id) DO NOTHING;
