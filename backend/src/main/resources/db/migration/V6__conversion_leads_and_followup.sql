-- High-conversion phone-first enquiries (email optional) + staff follow-up scheduling
ALTER TABLE service_requests ALTER COLUMN contact_email DROP NOT NULL;
ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS follow_up_date DATE;

CREATE INDEX IF NOT EXISTS idx_service_requests_status_created
    ON service_requests (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_service_requests_follow_up
    ON service_requests (follow_up_date);
