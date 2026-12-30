ALTER TABLE app_users ADD COLUMN privacy_consent_at TIMESTAMPTZ;
ALTER TABLE app_users ADD COLUMN privacy_policy_version VARCHAR(40);
