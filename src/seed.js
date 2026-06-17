const db = require('./db');

// ======================
// RESET TABLES
// ======================
db.exec(`
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT,
  email TEXT UNIQUE,
  password TEXT,
  role TEXT,
  address TEXT
);

CREATE TABLE orders (
  order_id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER,
  item TEXT,
  amount REAL,
  status TEXT,
  address TEXT,
  processed_by INTEGER,
  FOREIGN KEY(customer_id) REFERENCES users(id)
);
`);

// ======================
// ADMIN USER
// ======================
db.prepare(`
INSERT INTO users (name,email,password,role,address)
VALUES (?,?,?,?,?)
`).run(
  'Alice Johnson',
  'alice.johnson@gmail.com',
  'password123',
  'admin',
  '12 Admin Street, New York'
);

// ======================
// CUSTOMER BASE DATA
// ======================
const firstNames = [
  'Bob','John','David','Emily','Sophia','Liam','Noah','Mason','Olivia','Emma',
  'Lucas','Ava','James','Ethan','Daniel','Grace','Mia','Charlotte','Harper','Logan'
];

const lastNames = [
  'Smith','Brown','Wilson','Taylor','Anderson','Thomas','Jackson','White',
  'Harris','Martin','Walker','Hall','Allen','Young','King','Wright'
];

const streets = [
  'Main Street','Lake Road','Hill Avenue','Sunset Drive',
  'Oak Lane','River Street','Maple Road','Park Avenue'
];

const items = [
  'Wireless Mouse',
  'Mechanical Keyboard',
  'Gaming Headset',
  'Laptop Stand',
  'USB-C Hub',
  'Bluetooth Speaker',
  'Office Chair',
  'Webcam HD',
  'Smart Watch',
  'Portable SSD'
];

const statuses = [
  'Pending',
  'Shipped',
  'Delivered',
  'Cancelled'
];

// ======================
// INSERT 99 CUSTOMERS
// ======================
let userId = 2;

for (let i = 0; i < 99; i++) {
  const first = firstNames[Math.floor(Math.random() * firstNames.length)];
  const last = lastNames[Math.floor(Math.random() * lastNames.length)];

  const name = `${first} ${last}`;
  const email =
    `${first.toLowerCase()}.${last.toLowerCase()}${i}@gmail.com`;

  const address =
    `${Math.floor(Math.random() * 999)} ${
      streets[Math.floor(Math.random() * streets.length)]
    }, California`;

  db.prepare(`
    INSERT INTO users (name,email,password,role,address)
    VALUES (?,?,?,?,?)
  `).run(
    name,
    email,
    'user123',
    'customer',
    address
  );

  userId++;
}

// ======================
// INSERT 250 ORDERS
// ======================
for (let i = 0; i < 250; i++) {

  const customerId = Math.floor(Math.random() * 99) + 2;

  const item =
    items[Math.floor(Math.random() * items.length)];

  const amount =
    (Math.random() * 450 + 20).toFixed(2);

  const status =
    statuses[Math.floor(Math.random() * statuses.length)];

  const address =
    `${Math.floor(Math.random() * 999)} ${
      streets[Math.floor(Math.random() * streets.length)]
    }, California`;

  db.prepare(`
    INSERT INTO orders
    (customer_id,item,amount,status,address,processed_by)
    VALUES (?,?,?,?,?,?)
  `).run(
    customerId,
    item,
    amount,
    status,
    address,
    1
  );
}

console.log('✅ Database seeded successfully');
console.log('👤 Users: 100');
console.log('📦 Orders: 250');
console.log('🔐 Admin Login: alice.johnson@gmail.com / password123');