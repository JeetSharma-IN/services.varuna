CREATE TABLE app_users (
  id UUID PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  phone VARCHAR(32),
  country VARCHAR(100),
  city VARCHAR(100),
  date_of_birth DATE,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  profile_photo_document_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ
);
CREATE TABLE user_roles (
  user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  role VARCHAR(40) NOT NULL,
  PRIMARY KEY(user_id, role)
);
CREATE TABLE refresh_sessions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  token_hash VARCHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  user_agent VARCHAR(500),
  ip_address VARCHAR(64)
);
CREATE INDEX idx_refresh_user ON refresh_sessions(user_id);

CREATE TABLE service_requests (
  id UUID PRIMARY KEY,
  reference_no VARCHAR(32) NOT NULL UNIQUE,
  customer_id UUID REFERENCES app_users(id) ON DELETE SET NULL,
  created_by UUID REFERENCES app_users(id) ON DELETE SET NULL,
  assigned_to UUID REFERENCES app_users(id) ON DELETE SET NULL,
  contact_name VARCHAR(120) NOT NULL,
  contact_email VARCHAR(160) NOT NULL,
  contact_phone VARCHAR(32),
  contact_location VARCHAR(160),
  service_type VARCHAR(50) NOT NULL,
  subject VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  details_json TEXT,
  status VARCHAR(40) NOT NULL,
  priority VARCHAR(20) NOT NULL DEFAULT 'NORMAL',
  source_page VARCHAR(300),
  consent_granted BOOLEAN NOT NULL DEFAULT FALSE,
  consent_policy_version VARCHAR(40),
  consent_purpose VARCHAR(100),
  consented_at TIMESTAMPTZ,
  internal_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ
);
CREATE INDEX idx_request_customer ON service_requests(customer_id, created_at DESC);
CREATE INDEX idx_request_status ON service_requests(status, created_at DESC);
CREATE INDEX idx_request_email ON service_requests(contact_email);

CREATE TABLE customer_documents (
  id UUID PRIMARY KEY,
  owner_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  uploaded_by UUID REFERENCES app_users(id) ON DELETE SET NULL,
  original_filename VARCHAR(255) NOT NULL,
  content_type VARCHAR(80) NOT NULL,
  category VARCHAR(40) NOT NULL,
  storage_key VARCHAR(80) NOT NULL UNIQUE,
  sha256 VARCHAR(64) NOT NULL,
  size_bytes BIGINT NOT NULL,
  encrypted BOOLEAN NOT NULL DEFAULT TRUE,
  scan_status VARCHAR(30) NOT NULL DEFAULT 'PENDING_REVIEW',
  consent_text_version VARCHAR(40),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_docs_owner ON customer_documents(owner_id, created_at DESC);

CREATE TABLE navigation_items (
  id UUID PRIMARY KEY,
  nav_key VARCHAR(80) NOT NULL UNIQUE,
  label VARCHAR(80) NOT NULL,
  href VARCHAR(300) NOT NULL,
  visible BOOLEAN NOT NULL DEFAULT TRUE,
  external BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE content_pages (
  id UUID PRIMARY KEY,
  slug VARCHAR(120) NOT NULL UNIQUE,
  title VARCHAR(180) NOT NULL,
  excerpt VARCHAR(500),
  content_markdown TEXT NOT NULL DEFAULT '',
  seo_title VARCHAR(180),
  seo_description VARCHAR(320),
  published BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by UUID REFERENCES app_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE hospitals (
  id UUID PRIMARY KEY,
  name VARCHAR(180) NOT NULL,
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100),
  country VARCHAR(100) NOT NULL DEFAULT 'India',
  overview TEXT,
  website_url VARCHAR(500),
  public_contact_email VARCHAR(160),
  accreditation VARCHAR(300),
  international_patient_desk BOOLEAN NOT NULL DEFAULT FALSE,
  partnership_status VARCHAR(30) NOT NULL DEFAULT 'UNVERIFIED',
  permission_to_publish BOOLEAN NOT NULL DEFAULT FALSE,
  published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_hospital_public ON hospitals(published, city);
CREATE TABLE specialties (
  id UUID PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  slug VARCHAR(140) NOT NULL UNIQUE,
  description TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE doctors (
  id UUID PRIMARY KEY,
  full_name VARCHAR(180) NOT NULL,
  qualifications VARCHAR(500),
  specialty_id UUID REFERENCES specialties(id) ON DELETE SET NULL,
  hospital_id UUID REFERENCES hospitals(id) ON DELETE SET NULL,
  registration_number VARCHAR(120),
  experience_years INTEGER,
  languages VARCHAR(300),
  official_profile_url VARCHAR(500),
  image_url VARCHAR(500),
  biography TEXT,
  verification_status VARCHAR(30) NOT NULL DEFAULT 'UNVERIFIED',
  permission_to_publish BOOLEAN NOT NULL DEFAULT FALSE,
  published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_doctors_public ON doctors(published, specialty_id, hospital_id);

CREATE TABLE email_logs (
  id UUID PRIMARY KEY,
  request_id UUID REFERENCES service_requests(id) ON DELETE SET NULL,
  sent_by UUID REFERENCES app_users(id) ON DELETE SET NULL,
  recipient VARCHAR(160) NOT NULL,
  subject VARCHAR(240) NOT NULL,
  body_preview VARCHAR(500),
  status VARCHAR(30) NOT NULL,
  error_message VARCHAR(500),
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE request_notes (
  id UUID PRIMARY KEY,
  request_id UUID NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
  author_id UUID REFERENCES app_users(id) ON DELETE SET NULL,
  note TEXT NOT NULL,
  customer_visible BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_notes_request ON request_notes(request_id, created_at DESC);
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY,
  actor_id UUID REFERENCES app_users(id) ON DELETE SET NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(100) NOT NULL,
  entity_id VARCHAR(80),
  ip_address VARCHAR(64),
  details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_audit_created ON audit_logs(created_at DESC);

INSERT INTO navigation_items (id, nav_key, label, href, visible, external, sort_order) VALUES
(gen_random_uuid(),'home','Home','index.html',true,false,0),
(gen_random_uuid(),'hospitals','Hospitals','hospitals.html',true,false,1),
(gen_random_uuid(),'doctors','Doctors','doctors.html',true,false,2),
(gen_random_uuid(),'specialities','Specialities','specialities.html',true,false,3),
(gen_random_uuid(),'patient-journey','Patient Journey','patient-journey.html',true,false,4),
(gen_random_uuid(),'request-assistance','Request Assistance','request-assistance.html',true,false,5);

CREATE TABLE analytics_events (
  id UUID PRIMARY KEY,
  event_name VARCHAR(40) NOT NULL,
  page_path VARCHAR(300) NOT NULL,
  session_key_hash VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_analytics_created ON analytics_events(created_at DESC);
CREATE INDEX idx_analytics_session ON analytics_events(session_key_hash, created_at DESC);

CREATE TABLE account_tokens (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  token_hash VARCHAR(64) NOT NULL UNIQUE,
  purpose VARCHAR(30) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_account_tokens_user ON account_tokens(user_id, purpose);
