const express = require('express');
const router = express.Router();
const db = require('../db');
const crypto = require('crypto');

// =======================
// SIMPLE MEMORY RATE LIMIT
// =======================
const loginAttempts = {};

// =======================
// HELPERS
// =======================
function requireLogin(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({
      error: 'Unauthorized'
    });
  }
  next();
}

function tooManyAttempts(ip) {
  const now = Date.now();

  if (!loginAttempts[ip]) {
    loginAttempts[ip] = {
      count: 0,
      firstTry: now
    };
  }

  const windowMs = 15 * 60 * 1000;

  if (now - loginAttempts[ip].firstTry > windowMs) {
    loginAttempts[ip] = {
      count: 0,
      firstTry: now
    };
  }

  return loginAttempts[ip].count >= 5;
}

// =======================
// LOGIN (PATCHED)
// =======================
router.post('/login', (req, res) => {

  const ip = req.ip;
  const { email, password } = req.body;

  if (tooManyAttempts(ip)) {
    return res.status(429).json({
      error: 'Too many login attempts. Try later.'
    });
  }

  const user = db.prepare(`
    SELECT id, name, email, role
    FROM users
    WHERE email = ? AND password = ?
  `).get(email, password);

  if (!user) {
    loginAttempts[ip].count++;

    return res.status(401).json({
      error: 'Invalid credentials'
    });
  }

  loginAttempts[ip].count = 0;

  req.session.userId = user.id;

  return res.json({
    message: 'Login successful',
    redirect:
      user.role === 'admin'
        ? '/admin'
        : '/dashboard'
  });
});

// =======================
// FORGOT PASSWORD
// PATCHED:
// secure token + no leak
// =======================
router.post('/forgot-password', (req, res) => {

  const { email } = req.body;

  const user = db.prepare(`
    SELECT id,email
    FROM users
    WHERE email = ?
  `).get(email);

  if (!user) {
    return res.send(
      'If account exists, reset instructions sent.'
    );
  }

  const token = crypto
    .randomBytes(32)
    .toString('hex');

  const expires =
    Date.now() + (15 * 60 * 1000);

  db.prepare(`
    UPDATE users
    SET reset_token = ?,
        reset_expires = ?
    WHERE id = ?
  `).run(token, expires, user.id);

  return res.send(
    'If account exists, reset instructions sent.'
  );
});

// =======================
// RESET PASSWORD
// PATCHED:
// validates token + expiry
// =======================
router.post('/reset-password', (req, res) => {

  const { token, password } = req.body;

  const user = db.prepare(`
    SELECT id, reset_expires
    FROM users
    WHERE reset_token = ?
  `).get(token);

  if (!user) {
    return res.status(400).json({
      error: 'Invalid token'
    });
  }

  if (Date.now() > user.reset_expires) {
    return res.status(400).json({
      error: 'Token expired'
    });
  }

  db.prepare(`
    UPDATE users
    SET password = ?,
        reset_token = NULL,
        reset_expires = NULL
    WHERE id = ?
  `).run(password, user.id);

  return res.send(
    'Password reset successful'
  );
});

// =======================
// ORDERS API
// PATCHED:
// ownership check
// removed leak field
// =======================
router.get('/orders/:id', requireLogin, (req, res) => {

  const order = db.prepare(`
    SELECT order_id,
           customer_id,
           item,
           amount,
           status,
           address
    FROM orders
    WHERE order_id = ?
  `).get(req.params.id);

  if (!order) {
    return res.status(404).json({
      error: 'Order not found'
    });
  }

  if (
    order.customer_id !== req.session.userId
  ) {
    return res.status(403).json({
      error: 'Forbidden'
    });
  }

  return res.json({
    order_id: order.order_id,
    item: order.item,
    amount: order.amount,
    status: order.status,
    address: order.address
  });
});

// =======================
// USER PROFILE
// PATCHED:
// only own profile
// =======================
router.get(
  '/users/:ref/profile',
  requireLogin,
  (req, res) => {

    try {

      const decoded = Buffer
        .from(req.params.ref, 'base64')
        .toString();

      const userId =
        parseInt(decoded.split('_')[1]);

      if (
        userId !== req.session.userId
      ) {
        return res.status(403).json({
          error: 'Forbidden'
        });
      }

      const user = db.prepare(`
        SELECT id,name,email,role,address
        FROM users
        WHERE id = ?
      `).get(userId);

      if (!user) {
        return res.status(404).json({
          error: 'User not found'
        });
      }

      return res.json(user);

    } catch (err) {

      return res.status(400).json({
        error: 'Invalid reference'
      });
    }
  }
);

module.exports = router;