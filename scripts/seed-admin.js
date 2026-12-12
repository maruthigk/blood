require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('../src/db');
(async () => {
  const name = process.env.ADMIN_NAME || 'System Admin';
  const email = (process.env.ADMIN_EMAIL || 'admin@example.com').toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  try {
    if (!password) throw new Error('Set ADMIN_PASSWORD in .env before running npm run seed-admin.');
    const hash = await bcrypt.hash(password, 12);
    await db.execute(
      `INSERT INTO users (name,email,phone,password_hash,role) VALUES (?,?, '0000000000', ?, 'admin')
       ON DUPLICATE KEY UPDATE name=VALUES(name), password_hash=VALUES(password_hash), role='admin'`,
      [name, email, hash]
    );
    console.log(`Admin account ready: ${email}`);
  } catch (err) { console.error(err); process.exitCode = 1; }
  finally { await db.end(); }
})();
