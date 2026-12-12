const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../src/db');
const { requireAuth } = require('../src/middleware');
const router = express.Router();
const validGroups = ['A+','A-','B+','B-','AB+','AB-','O+','O-'];

router.post('/register', async (req, res, next) => {

const { name, email, phone, password } = req.body;

if (!name || !email || !phone || !password) {
  return res.status(400).json({
    message: 'Please complete all required fields.'
  });
}

if (
  !/^\S+@\S+\.\S+$/.test(email) ||
  String(password).length < 8 ||
  !/^\+?[0-9\s-]{10,15}$/.test(phone)
) {
  return res.status(400).json({
    message: 'Enter a valid email and phone number. Password must be at least 8 characters.'
  });
}

try {
  const passwordHash = await bcrypt.hash(password, 12);

  const [result] = await db.execute(
    'INSERT INTO users (name,email,phone,password_hash,role) VALUES (?,?,?,?,?)',
    [name.trim(), email.trim().toLowerCase(), phone.trim(), passwordHash, 'user']
  );

  res.status(201).json({
    message: 'Registration successful. Please log in.',
    user: {
      id: result.insertId,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role: 'user'
    }
  });

} catch (err) {
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      message: 'This email is already registered.'
    });
  }
  next(err);
}
});
router.post('/login', async (req, res, next) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ message: 'Enter email and password.' });
  try {
    const [rows] = await db.execute('SELECT id,name,email,password_hash,role FROM users WHERE email=?', [email.trim().toLowerCase()]);
    if (!rows.length || !(await bcrypt.compare(password, rows[0].password_hash))) {
      return res.status(401).json({ message: 'Incorrect email or password.' });
    }
    const user = rows[0];
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.user = { id: user.id, name: user.name, email: user.email, role: user.role };
      res.json({ message: 'Login successful.', user: req.session.user });
    });
  } catch (err) { next(err); }
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => res.json({ message: 'Logged out.' }));
});

router.get('/me', (req, res) => res.json({ user: req.session.user || null }));

router.put('/profile/availability', requireAuth, async (req, res, next) => {
  if (req.session.user.role !== 'donor') return res.status(403).json({ message: 'Donor account required.' });
  const available = req.body.available;
  if (typeof available !== 'boolean') return res.status(400).json({ message: 'Availability must be true or false.' });
  try {
    await db.execute('UPDATE donors SET available=? WHERE user_id=?', [available, req.session.user.id]);
    res.json({ message: 'Availability updated.' });
  } catch (err) { next(err); }
});

module.exports = router;
