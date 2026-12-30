-- One statement per paragraph: test/worker.test.js splits this file on blank lines.
-- Money is whole cents. STRICT makes the database refuse decimals. Times are UTC.

CREATE TABLE items (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL CHECK (kind IN ('multiple', 'one_off')),
  price INTEGER NOT NULL CHECK (price >= 0),
  low_stock_level INTEGER,
  location TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1))
) STRICT;

CREATE TABLE customers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1))
) STRICT;

CREATE TABLE invoices (
  id INTEGER PRIMARY KEY,
  number TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'issued', 'void')),
  customer_id INTEGER REFERENCES customers (id),
  customer_snapshot TEXT,
  business_snapshot TEXT,
  subtotal INTEGER NOT NULL DEFAULT 0,
  discount INTEGER NOT NULL DEFAULT 0 CHECK (discount >= 0),
  delivery INTEGER NOT NULL DEFAULT 0 CHECK (delivery >= 0),
  total INTEGER NOT NULL DEFAULT 0 CHECK (total = subtotal - discount + delivery),
  issue_date TEXT,
  due_date TEXT,
  notes TEXT NOT NULL DEFAULT '',
  void_reason TEXT,
  request_key TEXT UNIQUE,
  CHECK ((status = 'draft') = (number IS NULL))
) STRICT;

CREATE TABLE invoice_lines (
  id INTEGER PRIMARY KEY,
  invoice_id INTEGER NOT NULL REFERENCES invoices (id),
  item_id INTEGER REFERENCES items (id),
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0),
  unit_price INTEGER NOT NULL CHECK (unit_price >= 0),
  unit_cost INTEGER,
  line_total INTEGER NOT NULL CHECK (line_total = qty * unit_price)
) STRICT;

CREATE TABLE movements (
  id INTEGER PRIMARY KEY,
  item_id INTEGER NOT NULL REFERENCES items (id),
  qty INTEGER NOT NULL CHECK (qty <> 0),
  type TEXT NOT NULL CHECK (type IN ('opening', 'purchase', 'sale', 'return', 'damaged', 'lost', 'personal_use', 'count_correction', 'reversal')),
  unit_cost INTEGER CHECK (unit_cost >= 0),
  reason TEXT NOT NULL DEFAULT '',
  invoice_id INTEGER REFERENCES invoices (id),
  reverses_id INTEGER UNIQUE REFERENCES movements (id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
) STRICT;

CREATE INDEX movements_item ON movements (item_id);

CREATE TABLE payments (
  id INTEGER PRIMARY KEY,
  invoice_id INTEGER NOT NULL REFERENCES invoices (id),
  amount INTEGER NOT NULL CHECK (amount <> 0),
  method TEXT NOT NULL,
  date TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT ''
) STRICT;

CREATE TABLE label_jobs (
  id INTEGER PRIMARY KEY,
  date TEXT NOT NULL,
  template TEXT NOT NULL,
  items TEXT NOT NULL,
  start_position INTEGER NOT NULL DEFAULT 1
) STRICT;

CREATE TABLE audit_log (
  id INTEGER PRIMARY KEY,
  time TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  action TEXT NOT NULL,
  record_type TEXT NOT NULL,
  record_id INTEGER,
  before TEXT,
  after TEXT
) STRICT;

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
) STRICT;

CREATE TRIGGER movements_no_update BEFORE UPDATE ON movements
BEGIN SELECT RAISE(ABORT, 'movements cannot be edited'); END;

CREATE TRIGGER movements_no_delete BEFORE DELETE ON movements
BEGIN SELECT RAISE(ABORT, 'movements cannot be deleted'); END;

CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit_log
BEGIN SELECT RAISE(ABORT, 'history cannot be edited'); END;

CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit_log
BEGIN SELECT RAISE(ABORT, 'history cannot be deleted'); END;
