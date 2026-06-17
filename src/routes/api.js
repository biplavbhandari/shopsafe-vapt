const express = require('express');
const router = express.Router();
const db = require('../db');

// =======================
// LOGIN
// =======================
router.post('/login', (req, res) => {

  const { email, password } = req.body;

  const user = db.prepare(`
    SELECT * FROM users
    WHERE email = ? AND password = ?
  `).get(email, password);

  if (!user) {
    return res.status(401).json({
      error: 'Invalid credentials'
    });
  }

  req.session.userId = user.id;

  if (user.role === 'admin') {
    return res.redirect('/admin');
  }

  return res.redirect('/dashboard');
});


// =======================
// FORGOT PASSWORD
// VULNERABLE:
// reset token exposed in response
// =======================
router.post('/forgot-password', (req, res) => {

  const { email } = req.body;

  const user = db.prepare(`
    SELECT * FROM users
    WHERE email = ?
  `).get(email);

  if (!user) {
    return res.send('If account exists, reset link sent');
  }

  const token = Buffer
    .from(`reset_${user.id}`)
    .toString('base64');

  const resetLink =
    `http://localhost:3000/reset-password?token=${token}`;

  return res.json({
    message: 'Password reset link generated',
    email: user.email,
    reset_link: resetLink
  });
});


// =======================
// RESET PASSWORD
// VULNERABLE:
// predictable token
// =======================
router.post('/reset-password', (req, res) => {

  const { token, password } = req.body;

  try {

    const decoded = Buffer
      .from(token, 'base64')
      .toString();

    const userId =
      parseInt(decoded.split('_')[1]);

    db.prepare(`
      UPDATE users
      SET password = ?
      WHERE id = ?
    `).run(password, userId);

    return res.send('✅ Password reset successful');

  } catch (err) {

    return res.status(400).json({
      error: 'Invalid token'
    });
  }
});


// =======================
// ORDERS API
// INFO LEAK
// =======================
router.get('/orders/:id', (req, res) => {

  if (!req.session.userId) {
    return res.status(401).json({
      error: 'Unauthorized'
    });
  }

  const order = db.prepare(`
    SELECT * FROM orders
    WHERE order_id = ?
  `).get(req.params.id);

  if (!order) {
    return res.status(404).json({
      error: 'Order not found'
    });
  }

  const adminRef = Buffer
    .from(`user_${order.processed_by}`)
    .toString('base64');

  res.json({
    order_id: order.order_id,
    item: order.item,
    amount: order.amount,
    status: order.status,
    address: order.address,
    processed_by_ref: adminRef
  });
});


// =======================
// USER PROFILE (IDOR)
// =======================
router.get('/users/:ref/profile', (req, res) => {

  if (!req.session.userId) {
    return res.status(401).json({
      error: 'Unauthorized'
    });
  }

  try {

    const decoded = Buffer
      .from(req.params.ref, 'base64')
      .toString();

    const userId =
      parseInt(decoded.split('_')[1]);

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
});

module.exports = router;