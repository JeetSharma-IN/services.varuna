-- Prevent duplicate accounts that differ only by email casing.
CREATE UNIQUE INDEX ux_app_users_email_lower ON app_users (LOWER(email));

-- Useful for staff request queues and assignment filters.
CREATE INDEX idx_requests_assignee_status ON service_requests (assigned_to, status, created_at DESC);
