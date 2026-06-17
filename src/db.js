const Database = require('better-sqlite3');

// creates database file (or opens if exists)
const db = new Database('database.db');

// enable foreign keys (good practice even if we don't fully enforce)
db.pragma('foreign_keys = ON');

// =======================
// USERS TABLE
// =======================
db.prepare(`
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    address TEXT
)
`).run();

// =======================
// ORDERS TABLE (v2 UPDATED)
// =======================
db.prepare(`
CREATE TABLE IF NOT EXISTS orders (
    order_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    item TEXT NOT NULL,
    amount REAL NOT NULL,
    address TEXT NOT NULL,
    card_last4 TEXT NOT NULL,
    status TEXT NOT NULL,
    processed_by INTEGER NOT NULL DEFAULT 1, -- ADMIN (Alice)
    created_at INTEGER NOT NULL,
    
    FOREIGN KEY (user_id) REFERENCES users(id)
)
`).run();

module.exports = db;