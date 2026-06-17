const express = require('express');
const session = require('express-session');
const path = require('path');
const bodyParser = require('body-parser');

const db = require('./db');
const apiRoutes = require('./routes/api');

const app = express();

// ======================
// VIEW ENGINE
// ======================
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ======================
// STATIC FILES
// ======================
app.use(express.static(path.join(__dirname, 'public')));

// ======================
// BODY PARSER
// ======================
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());

// ======================
// SESSION (PATCHED)
// ======================
app.use(session({
  secret: 'shopsafe-secure-key-2026',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'strict',
    secure: false,
    maxAge: 1000 * 60 * 30
  }
}));

// ======================
// SECURITY MIDDLEWARE
// ======================
function requireLogin(req, res, next) {
  if (!req.session.userId) {
    return res.redirect('/login');
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).send('Administrator access required');
  }
  next();
}

// ======================
// GLOBAL USER FOR VIEWS
// ======================
app.use((req, res, next) => {
  res.locals.currentUser = null;

  if (req.session.userId) {
    const user = db.prepare(`
      SELECT id, name, email, role
      FROM users
      WHERE id = ?
    `).get(req.session.userId);

    if (user) {
      req.user = user;
      res.locals.currentUser = user;
    }
  }

  next();
});

// ======================
// API ROUTES
// ======================
app.use('/api', apiRoutes);

// ======================
// PUBLIC ROUTES
// ======================

// Home
app.get('/', (req, res) => {
  res.render('home', {
    title: 'ShopSafe Commerce Portal'
  });
});

// Login
app.get('/login', (req, res) => {
  res.render('login', {
    title: 'Login - ShopSafe'
  });
});

// Forgot Password
app.get('/forgot-password', (req, res) => {
  res.render('forgot-password', {
    title: 'Forgot Password - ShopSafe'
  });
});

// Reset Password
app.get('/reset-password', (req, res) => {
  res.render('reset-password', {
    title: 'Reset Password - ShopSafe',
    token: req.query.token || ''
  });
});

// Logout
app.get('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/');
  });
});

// ======================
// USER ROUTES
// ======================

// Dashboard
app.get('/dashboard', requireLogin, (req, res) => {

  const orders = db.prepare(`
    SELECT *
    FROM orders
    WHERE customer_id = ?
    ORDER BY order_id DESC
    LIMIT 5
  `).all(req.user.id);

  res.render('dashboard', {
    title: 'Dashboard - ShopSafe',
    user: req.user,
    orders
  });
});

// Orders
app.get('/orders', requireLogin, (req, res) => {

  const orders = db.prepare(`
    SELECT *
    FROM orders
    WHERE customer_id = ?
    ORDER BY order_id DESC
  `).all(req.user.id);

  res.render('orders', {
    title: 'My Orders - ShopSafe',
    user: req.user,
    orders
  });
});

// Profile
app.get('/profile', requireLogin, (req, res) => {

  const user = db.prepare(`
    SELECT id, name, email, role, address
    FROM users
    WHERE id = ?
  `).get(req.user.id);

  res.render('profile', {
    title: 'My Profile - ShopSafe',
    user
  });
});

// ======================
// ADMIN ROUTES (PATCHED)
// ======================

// Dashboard
app.get('/admin', requireLogin, requireAdmin, (req, res) => {

  const totalUsers = db.prepare(`
    SELECT COUNT(*) AS count FROM users
  `).get().count;

  const totalOrders = db.prepare(`
    SELECT COUNT(*) AS count FROM orders
  `).get().count;

  const pendingOrders = db.prepare(`
    SELECT COUNT(*) AS count
    FROM orders
    WHERE status = 'Pending'
  `).get().count;

  const revenue = db.prepare(`
    SELECT ROUND(SUM(amount),2) AS total
    FROM orders
  `).get().total || 0;

  res.render('admin', {
    title: 'Admin Dashboard - ShopSafe',
    user: req.user,
    stats: {
      totalUsers,
      totalOrders,
      pendingOrders,
      revenue
    }
  });
});

// Users
app.get('/admin/users', requireLogin, requireAdmin, (req, res) => {

  const users = db.prepare(`
    SELECT id, name, email, role, address
    FROM users
    ORDER BY id ASC
  `).all();

  res.render('admin-users', {
    title: 'Manage Users - ShopSafe',
    user: req.user,
    users
  });
});

// Orders
app.get('/admin/orders', requireLogin, requireAdmin, (req, res) => {

  const orders = db.prepare(`
    SELECT *
    FROM orders
    ORDER BY order_id DESC
  `).all();

  res.render('admin-orders', {
    title: 'Manage Orders - ShopSafe',
    user: req.user,
    orders
  });
});

// ======================
// EXPORT USERS CSV
// ======================
app.get('/admin/export/users', requireLogin, requireAdmin, (req, res) => {

  const users = db.prepare(`
    SELECT id, name, email, role, address
    FROM users
  `).all();

  let csv = 'id,name,email,role,address\n';

  users.forEach(u => {
    csv += `${u.id},${u.name},${u.email},${u.role},${u.address}\n`;
  });

  res.setHeader(
    'Content-Disposition',
    'attachment; filename=users.csv'
  );

  res.setHeader('Content-Type', 'text/csv');
  res.send(csv);
});

// ======================
// EXPORT ORDERS CSV
// ======================
app.get('/admin/export/orders', requireLogin, requireAdmin, (req, res) => {

  const orders = db.prepare(`
    SELECT order_id, customer_id, item, amount, status, address
    FROM orders
  `).all();

  let csv =
    'id,customer_id,item,amount,status,address\n';

  orders.forEach(o => {
    csv += `${o.order_id},${o.customer_id},${o.item},${o.amount},${o.status},${o.address}\n`;
  });

  res.setHeader(
    'Content-Disposition',
    'attachment; filename=orders.csv'
  );

  res.setHeader('Content-Type', 'text/csv');
  res.send(csv);
});

// ======================
// START SERVER
// ======================
app.listen(3000, () => {
  console.log('🔐 Secure ShopSafe running on http://localhost:3000');
});