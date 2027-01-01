import Database from 'better-sqlite3';

const db = new Database('inventory.db');

db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    name     TEXT    UNIQUE NOT NULL,
    stock    INTEGER NOT NULL DEFAULT 0,
    unit     TEXT    NOT NULL DEFAULT 'packets',
    capacity INTEGER NOT NULL DEFAULT 50
  );
  CREATE TABLE IF NOT EXISTS transactions (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    action     TEXT    NOT NULL,
    quantity   INTEGER NOT NULL,
    transcript TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id)
  );
`);

// Add capacity column if upgrading from old schema
try {
  db.exec(`ALTER TABLE products ADD COLUMN capacity INTEGER NOT NULL DEFAULT 50`);
} catch (_) { /* column already exists — fine */ }

// Seed demo items once
const count = db.prepare('SELECT COUNT(*) as c FROM products').get().c;
if (count === 0) {
  const insert = db.prepare(
    'INSERT INTO products (name, stock, unit, capacity) VALUES (?, ?, ?, ?)'
  );
  insert.run('rice',  50, 'packets', 100);
  insert.run('sugar', 30, 'kg',       60);
  insert.run('milk',  20, 'packets',  40);
  insert.run('oil',   15, 'bottles',  30);
} else {
  // Update capacities on existing rows if still at default 0
  db.prepare(`UPDATE products SET capacity = 100 WHERE name = 'rice'  AND capacity = 50`).run();
  db.prepare(`UPDATE products SET capacity =  60 WHERE name = 'sugar' AND capacity = 50`).run();
  db.prepare(`UPDATE products SET capacity =  40 WHERE name = 'milk'  AND capacity = 50`).run();
  db.prepare(`UPDATE products SET capacity =  30 WHERE name = 'oil'   AND capacity = 50`).run();
}

export default db;
