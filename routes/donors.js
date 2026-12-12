const express = require('express');
const db = require('../src/db');
const router = express.Router();

router.get('/', async (req, res, next) => {
  const { blood_group, city } = req.query;
  const allowed = ['A+','A-','B+','B-','AB+','AB-','O+','O-'];
  if (blood_group && !allowed.includes(blood_group)) return res.status(400).json({ message: 'Invalid blood group.' });
  try {
    let sql = `SELECT u.name, d.blood_group, d.city, u.phone
               FROM donors d JOIN users u ON u.id=d.user_id
               WHERE d.available=1 AND u.role='donor'`;
    const params = [];
    if (blood_group) { sql += ' AND d.blood_group=?'; params.push(blood_group); }
    if (city) { sql += ' AND d.city LIKE ?'; params.push(`%${city.trim()}%`); }
    sql += ' ORDER BY d.city, u.name LIMIT 100';
    const [rows] = await db.execute(sql, params);
    res.json({ donors: rows });
  } catch (err) { next(err); }
});

module.exports = router;
