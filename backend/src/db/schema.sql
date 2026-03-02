-- GrowNova OS — Full Database Schema Bootstrap
-- Run this file to create all tables at once
-- Or use individual migration files in ./migrations/

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─────────────────────────────────────────────
-- 1. BUSINESSES
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS businesses (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name            VARCHAR(255) NOT NULL,
  gstin           VARCHAR(15),
  pan             VARCHAR(10),
  address         TEXT,
  city            VARCHAR(100),
  state           VARCHAR(100),
  pincode         VARCHAR(10),
  phone           VARCHAR(15),
  email           VARCHAR(255),
  subscription_plan VARCHAR(50) DEFAULT 'free',  -- free | starter | pro
  whatsapp_number VARCHAR(15),
  is_verified     BOOLEAN DEFAULT FALSE,
  logo_url        TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────────
-- 2. USERS
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id     UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name            VARCHAR(255) NOT NULL,
  phone           VARCHAR(15) UNIQUE NOT NULL,
  email           VARCHAR(255) UNIQUE,
  password_hash   VARCHAR(255) NOT NULL,
  role            VARCHAR(20) NOT NULL DEFAULT 'staff' CHECK (role IN ('admin', 'staff', 'sales_agent')),
  is_phone_verified BOOLEAN DEFAULT FALSE,
  is_email_verified BOOLEAN DEFAULT FALSE,
  is_active       BOOLEAN DEFAULT TRUE,
  last_login      TIMESTAMPTZ,
  preferred_language VARCHAR(10) DEFAULT 'en',
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_business ON users(business_id);
CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);

-- ─────────────────────────────────────────────
-- 3. OTP VERIFICATIONS
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS otp_verifications (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  identifier  VARCHAR(255) NOT NULL,  -- phone or email
  otp_hash    VARCHAR(255) NOT NULL,
  purpose     VARCHAR(50) NOT NULL,   -- signup | login | password_reset
  expires_at  TIMESTAMPTZ NOT NULL,
  is_used     BOOLEAN DEFAULT FALSE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_otp_identifier ON otp_verifications(identifier);

-- ─────────────────────────────────────────────
-- 4. REFRESH TOKENS
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  VARCHAR(255) NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  is_revoked  BOOLEAN DEFAULT FALSE,
  ip_address  VARCHAR(50),
  user_agent  TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON refresh_tokens(user_id);

-- ─────────────────────────────────────────────
-- 5. INVENTORY
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS inventory (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id         UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  product_name        VARCHAR(255) NOT NULL,
  sku                 VARCHAR(100),
  description         TEXT,
  category            VARCHAR(100),
  unit                VARCHAR(50) DEFAULT 'piece',  -- kg, piece, litre, etc.
  price               DECIMAL(12, 2) NOT NULL DEFAULT 0,
  cost_price          DECIMAL(12, 2) DEFAULT 0,
  stock_quantity      DECIMAL(12, 3) NOT NULL DEFAULT 0,
  low_stock_threshold DECIMAL(12, 3) DEFAULT 10,
  warehouse_location  VARCHAR(255),
  gst_rate            DECIMAL(5, 2) DEFAULT 18,  -- GST percentage
  hsn_code            VARCHAR(20),
  image_url           TEXT,
  is_active           BOOLEAN DEFAULT TRUE,
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inventory_business ON inventory(business_id);
CREATE INDEX IF NOT EXISTS idx_inventory_sku ON inventory(business_id, sku);

-- ─────────────────────────────────────────────
-- 6. CUSTOMERS
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS customers (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id   UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name          VARCHAR(255) NOT NULL,
  phone         VARCHAR(15),
  email         VARCHAR(255),
  gstin         VARCHAR(15),
  address       TEXT,
  state         VARCHAR(100),
  credit_limit  DECIMAL(12, 2) DEFAULT 0,
  outstanding   DECIMAL(12, 2) DEFAULT 0,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customers_business ON customers(business_id);

-- ─────────────────────────────────────────────
-- 7. INVOICES
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS invoices (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id     UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  customer_id     UUID REFERENCES customers(id),
  invoice_number  VARCHAR(50) NOT NULL,
  customer_name   VARCHAR(255) NOT NULL,
  customer_gstin  VARCHAR(15),
  subtotal        DECIMAL(12, 2) NOT NULL DEFAULT 0,
  gst_amount      DECIMAL(12, 2) NOT NULL DEFAULT 0,
  discount        DECIMAL(12, 2) DEFAULT 0,
  total_amount    DECIMAL(12, 2) NOT NULL DEFAULT 0,
  status          VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'paid', 'overdue', 'cancelled')),
  due_date        DATE,
  payment_date    DATE,
  notes           TEXT,
  pdf_url         TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS invoice_items (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_id    UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  inventory_id  UUID REFERENCES inventory(id),
  product_name  VARCHAR(255) NOT NULL,
  quantity      DECIMAL(12, 3) NOT NULL,
  unit          VARCHAR(50) DEFAULT 'piece',
  unit_price    DECIMAL(12, 2) NOT NULL,
  gst_rate      DECIMAL(5, 2) DEFAULT 18,
  gst_amount    DECIMAL(12, 2) DEFAULT 0,
  total         DECIMAL(12, 2) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_invoices_business ON invoices(business_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);

-- ─────────────────────────────────────────────
-- 8. EXPENSES
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS expenses (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id   UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  user_id       UUID REFERENCES users(id),
  amount        DECIMAL(12, 2) NOT NULL,
  category      VARCHAR(100) NOT NULL,  -- petrol, raw_material, electricity, etc.
  description   TEXT,
  vendor_name   VARCHAR(255),
  receipt_url   TEXT,
  ocr_raw_text  TEXT,
  expense_date  DATE DEFAULT CURRENT_DATE,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_expenses_business ON expenses(business_id);

-- ─────────────────────────────────────────────
-- 9. ALERTS
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS alerts (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id   UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  type          VARCHAR(50) NOT NULL CHECK (type IN ('low_stock', 'payment_due', 'gst_reminder', 'daily_summary', 'custom')),
  title         VARCHAR(255) NOT NULL,
  message       TEXT NOT NULL,
  reference_id  UUID,  -- e.g. inventory_id or invoice_id
  is_resolved   BOOLEAN DEFAULT FALSE,
  is_sent       BOOLEAN DEFAULT FALSE,
  sent_via      VARCHAR(20),  -- whatsapp | email | push
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  resolved_at   TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_alerts_business ON alerts(business_id);
CREATE INDEX IF NOT EXISTS idx_alerts_resolved ON alerts(is_resolved);

-- ─────────────────────────────────────────────
-- 10. AUDIT LOGS
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS audit_logs (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID REFERENCES users(id),
  business_id UUID REFERENCES businesses(id),
  action      VARCHAR(100) NOT NULL,
  resource    VARCHAR(100),
  resource_id VARCHAR(255),
  ip_address  VARCHAR(50),
  user_agent  TEXT,
  request_body JSONB,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_business ON audit_logs(business_id);

-- ─────────────────────────────────────────────
-- 11. WHATSAPP SESSIONS
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS whatsapp_sessions (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  phone       VARCHAR(15) NOT NULL,
  state       VARCHAR(50) DEFAULT 'idle',  -- idle | awaiting_product | awaiting_amount | etc.
  context     JSONB DEFAULT '{}',
  last_message_at TIMESTAMPTZ DEFAULT NOW(),
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_wa_sessions_phone ON whatsapp_sessions(business_id, phone);

-- Update trigger for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['businesses', 'users', 'inventory', 'invoices', 'expenses', 'customers']
  LOOP
    EXECUTE format('
      DROP TRIGGER IF EXISTS set_updated_at ON %I;
      CREATE TRIGGER set_updated_at BEFORE UPDATE ON %I
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    ', t, t);
  END LOOP;
END;
$$;
