const express = require('express');
const db = require('../src/db');
const { requireAuth, requireAdmin } = require('../src/middleware');
const router = express.Router();
router.use(requireAuth, requireAdmin);

router.get('/summary', async (req, res, next) => {
  try {
    const [[donorCount]] = await db.execute('SELECT COUNT(*) AS total FROM donors');
    const [[availableCount]] = await db.execute('SELECT COUNT(*) AS total FROM donors WHERE available=1');
    const [[requestCount]] = await db.execute('SELECT COUNT(*) AS total FROM blood_requests');
    const [[pendingCount]] = await db.execute("SELECT COUNT(*) AS total FROM blood_requests WHERE status='Pending'");
    res.json({ donors: donorCount.total, availableDonors: availableCount.total, requests: requestCount.total, pendingRequests: pendingCount.total });
  } catch (err) { next(err); }
});

router.get('/donors', async (req, res, next) => {
  try {
    const [rows] = await db.execute(
      `SELECT d.id,u.name,u.email,u.phone,d.age,d.blood_group,d.city,d.available,d.created_at
       FROM donors d JOIN users u ON u.id=d.user_id ORDER BY d.created_at DESC LIMIT 300`
    );
    res.json({ donors: rows });
  } catch (err) { next(err); }
});

router.patch('/donors/:id/availability', async (req, res, next) => {
  if (typeof req.body.available !== 'boolean') return res.status(400).json({ message: 'Availability must be true or false.' });
  try {
    const [result] = await db.execute('UPDATE donors SET available=? WHERE id=?', [req.body.available, req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ message: 'Donor not found.' });
    res.json({ message: 'Donor availability updated.' });
  } catch (err) { next(err); }
});
module.exports = router;
