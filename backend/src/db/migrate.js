require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { pool } = require('./pool');

const migrations = [
  // ── 1. Departments ──────────────────────────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS departments (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    created_at  TIMESTAMPTZ DEFAULT NOW()
  )`,

  // ── 2. Users (HR admins + employees) ───────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS users (
    id             SERIAL PRIMARY KEY,
    employee_id    VARCHAR(20)  UNIQUE,
    name           VARCHAR(120) NOT NULL,
    email          VARCHAR(255) NOT NULL UNIQUE,
    password_hash  VARCHAR(255) NOT NULL,
    role           VARCHAR(20)  NOT NULL DEFAULT 'employee' CHECK (role IN ('employee','admin')),
    department_id  INTEGER REFERENCES departments(id) ON DELETE SET NULL,
    position       VARCHAR(100),
    phone          VARCHAR(30),
    address        TEXT,
    next_of_kin    VARCHAR(120),
    avatar_url     VARCHAR(500),
    join_date      DATE         DEFAULT CURRENT_DATE,
    status         VARCHAR(20)  DEFAULT 'active' CHECK (status IN ('active','resigned','expelled','suspended')),
    created_at     TIMESTAMPTZ  DEFAULT NOW(),
    updated_at     TIMESTAMPTZ  DEFAULT NOW()
  )`,

  // ── 3. Refresh tokens ───────────────────────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS refresh_tokens (
    id         SERIAL PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token      VARCHAR(512) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`,

  // ── 4. Leave types ──────────────────────────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS leave_types (
    id             SERIAL PRIMARY KEY,
    name           VARCHAR(60)  NOT NULL UNIQUE,
    days_per_year  INTEGER      NOT NULL DEFAULT 0,
    is_paid        BOOLEAN      DEFAULT TRUE,
    description    TEXT,
    created_at     TIMESTAMPTZ  DEFAULT NOW()
  )`,

  // ── 5. Leave requests ───────────────────────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS leave_requests (
    id              SERIAL PRIMARY KEY,
    employee_id     INTEGER      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    leave_type_id   INTEGER      NOT NULL REFERENCES leave_types(id),
    start_date      DATE         NOT NULL,
    end_date        DATE         NOT NULL,
    days_requested  INTEGER      NOT NULL,
    reason          TEXT         NOT NULL,
    status          VARCHAR(20)  NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending','approved','rejected','cancelled')),
    reviewed_by     INTEGER      REFERENCES users(id) ON DELETE SET NULL,
    review_note     TEXT,
    reviewed_at     TIMESTAMPTZ,
    applied_on      TIMESTAMPTZ  DEFAULT NOW(),
    created_at      TIMESTAMPTZ  DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  DEFAULT NOW()
  )`,

  // ── 6. Salary records ───────────────────────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS salary_records (
    id            SERIAL PRIMARY KEY,
    employee_id   INTEGER        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    gross_salary  NUMERIC(14, 2) NOT NULL,
    effective_from DATE          NOT NULL,
    effective_to   DATE,
    created_at    TIMESTAMPTZ    DEFAULT NOW()
  )`,

  // ── 7. Payslips ─────────────────────────────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS payslips (
    id             SERIAL PRIMARY KEY,
    employee_id    INTEGER        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    pay_period     VARCHAR(30)    NOT NULL,
    pay_year       INTEGER        NOT NULL,
    pay_month      INTEGER        NOT NULL CHECK (pay_month BETWEEN 1 AND 12),
    gross_salary   NUMERIC(14, 2) NOT NULL,
    basic_salary   NUMERIC(14, 2) NOT NULL,
    house_allowance NUMERIC(14,2) DEFAULT 0,
    transport_allowance NUMERIC(14,2) DEFAULT 0,
    paye_tax       NUMERIC(14, 2) NOT NULL DEFAULT 0,
    nhif           NUMERIC(14, 2) NOT NULL DEFAULT 0,
    nssf           NUMERIC(14, 2) NOT NULL DEFAULT 0,
    other_deductions NUMERIC(14, 2) DEFAULT 0,
    net_salary     NUMERIC(14, 2) NOT NULL,
    issue_date     DATE           NOT NULL,
    pdf_path       VARCHAR(500),
    generated_by   INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at     TIMESTAMPTZ    DEFAULT NOW(),
    UNIQUE (employee_id, pay_year, pay_month)
  )`,

  // Add other_earnings column if not present
  `ALTER TABLE payslips
   ADD COLUMN IF NOT EXISTS other_earnings NUMERIC(14,2) DEFAULT 0`,

  // Ensure the column comment is set
  `COMMENT ON COLUMN payslips.other_earnings IS 'Bonuses, overtime, or any extra earnings for the period'`,

  // Index to speed up "get all payslips for a period" (admin bulk view)
  `CREATE INDEX IF NOT EXISTS idx_payslips_year_month ON payslips(pay_year, pay_month)`,

  // Ensure salary_records has an index on effective dates
  `CREATE INDEX IF NOT EXISTS idx_salary_records_employee_effective
   ON salary_records(employee_id, effective_from DESC)`,


  // ── 8. Audit log ────────────────────────────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id          SERIAL PRIMARY KEY,
    user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action      VARCHAR(100) NOT NULL,
    entity      VARCHAR(60),
    entity_id   INTEGER,
    details     JSONB,
    ip_address  INET,
    created_at  TIMESTAMPTZ DEFAULT NOW()
  )`,

  // ── 8b. Tickets ─────────────────────────────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS tickets (
    id          SERIAL PRIMARY KEY,
    employee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type        VARCHAR(30) NOT NULL CHECK (type IN ('resignation', 'complaint')),
    subject     VARCHAR(200) NOT NULL,
    message     TEXT NOT NULL,
    status      VARCHAR(20) DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'closed')),
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ DEFAULT NOW()
  )`,

  // ── 9. Indexes ───────────────────────────────────────────────────────────────
  `CREATE INDEX IF NOT EXISTS idx_leave_requests_employee   ON leave_requests(employee_id)`,
  `CREATE INDEX IF NOT EXISTS idx_leave_requests_status     ON leave_requests(status)`,
  `CREATE INDEX IF NOT EXISTS idx_payslips_employee         ON payslips(employee_id)`,
  `CREATE INDEX IF NOT EXISTS idx_payslips_period           ON payslips(pay_year, pay_month)`,
  `CREATE INDEX IF NOT EXISTS idx_users_email               ON users(email)`,
  `CREATE INDEX IF NOT EXISTS idx_audit_logs_user           ON audit_logs(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_tickets_employee          ON tickets(employee_id)`,

  // ── 10. Bank information columns ─────────────────────────────────────────────
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS bank_name       VARCHAR(120)`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS bank_branch     VARCHAR(120)`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS account_name    VARCHAR(120)`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS account_number  VARCHAR(60)`,

  // ── 11. Auto-update updated_at trigger ──────────────────────────────────────
  `CREATE OR REPLACE FUNCTION update_updated_at_column()
   RETURNS TRIGGER AS $$
   BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
   $$ LANGUAGE plpgsql`,

  `DO $$ BEGIN
     IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_users_updated_at') THEN
       CREATE TRIGGER trg_users_updated_at
         BEFORE UPDATE ON users FOR EACH ROW
         EXECUTE FUNCTION update_updated_at_column();
     END IF;
   END $$`,

  `DO $$ BEGIN
     IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_leave_updated_at') THEN
       CREATE TRIGGER trg_leave_updated_at
         BEFORE UPDATE ON leave_requests FOR EACH ROW
         EXECUTE FUNCTION update_updated_at_column();
     END IF;
   END $$`,

  `DO $$ BEGIN
     IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_tickets_updated_at') THEN
       CREATE TRIGGER trg_tickets_updated_at
         BEFORE UPDATE ON tickets FOR EACH ROW
         EXECUTE FUNCTION update_updated_at_column();
     END IF;
   END $$`,
];

async function migrate() {
  const client = await pool.connect();
  try {
    console.log('🗄️  Running migrations...\n');
    for (const sql of migrations) {
      const preview = sql.trim().split('\n')[0].substring(0, 70);
      process.stdout.write(`  ▸ ${preview}… `);
      await client.query(sql);
      console.log('✓');
    }
    console.log('\n✅ All migrations completed successfully.');
  } catch (err) {
    console.error('\n❌ Migration failed:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
