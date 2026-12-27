CREATE TABLE IF NOT EXISTS renewal_reminders (
    id BIGSERIAL PRIMARY KEY,
    contract_id BIGINT NOT NULL REFERENCES contracts(id) ON DELETE CASCADE,
    user_email VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (contract_id, user_email)
);

CREATE TABLE IF NOT EXISTS deallink_systems (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    category VARCHAR(30) NOT NULL,
    connected BOOLEAN NOT NULL DEFAULT FALSE,
    last_sync TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO deallink_systems (id, name, category, connected, last_sync)
VALUES
    ('salesforce', 'Salesforce CRM', 'CRM', TRUE, NOW() - INTERVAL '2 days'),
    ('hubspot', 'HubSpot Deals', 'CRM', FALSE, NULL),
    ('netsuite', 'NetSuite ERP', 'ERP', TRUE, NOW() - INTERVAL '3 days'),
    ('sap', 'SAP S/4HANA', 'ERP', FALSE, NULL)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS deallink_logs (
    id BIGSERIAL PRIMARY KEY,
    system_name VARCHAR(100) NOT NULL,
    message TEXT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Success',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO deallink_logs (system_name, message, status, created_at)
SELECT 'Salesforce CRM', 'Synced initial contract summaries and renewal dates.', 'Success', NOW() - INTERVAL '2 days'
WHERE NOT EXISTS (SELECT 1 FROM deallink_logs);

CREATE TABLE IF NOT EXISTS hookpoint_settings (
    id BIGINT PRIMARY KEY,
    enabled_events_json TEXT NOT NULL,
    target_url VARCHAR(500) NOT NULL DEFAULT '',
    updated_by_email VARCHAR(255),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO hookpoint_settings (id, enabled_events_json, target_url, updated_by_email)
VALUES (
    1,
    '{"contract.created":true,"contract.approved":true,"contract.executed":true,"renewal.upcoming":true,"role.updated":false}',
    '',
    'system@clauseflow.com'
)
ON CONFLICT (id) DO NOTHING;
