const express = require('express');
const db = require('../src/db');
const { requireAuth, requireAdmin } = require('../src/middleware');
const router = express.Router();
const groups = ['A+','A-','B+','B-','AB+','AB-','O+','O-'];

router.post('/', requireAuth, async (req, res, next) => {
  const { patient_name, blood_group, units, hospital, city, contact_phone, needed_by, notes } = req.body;
  if (!patient_name || !groups.includes(blood_group) || !Number.isInteger(Number(units)) || Number(units) < 1 || Number(units) > 10 || !hospital || !city || !contact_phone || !needed_by) {
    return res.status(400).json({ message: 'Please enter valid details in all required fields.' });
  }
  if (!/^\+?[0-9\s-]{10,15}$/.test(contact_phone) || !/^\d{4}-\d{2}-\d{2}$/.test(needed_by)) {
    return res.status(400).json({ message: 'Enter a valid phone number and required date.' });
  }
  try {
    await db.execute(
      `INSERT INTO blood_requests (requester_id,patient_name,blood_group,units,hospital,city,contact_phone,needed_by,notes)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [req.session.user.id, patient_name.trim(), blood_group, Number(units), hospital.trim(), city.trim(), contact_phone.trim(), needed_by, notes ? notes.trim().slice(0,500) : null]
    );
    res.status(201).json({ message: 'Blood request submitted successfully.' });
  } catch (err) { next(err); }
});

router.get('/mine', requireAuth, async (req, res, next) => {
  try {
    const [rows] = await db.execute(
      'SELECT id,patient_name,blood_group,units,hospital,city,needed_by,status,created_at FROM blood_requests WHERE requester_id=? ORDER BY created_at DESC',
      [req.session.user.id]
    );
    res.json({ requests: rows });
  } catch (err) { next(err); }
});

router.get('/admin/all', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const [rows] = await db.execute(
      `SELECT r.*,u.name AS requester_name,u.email AS requester_email
       FROM blood_requests r JOIN users u ON u.id=r.requester_id ORDER BY r.created_at DESC LIMIT 200`
    );
    res.json({ requests: rows });
  } catch (err) { next(err); }
});

router.patch('/admin/:id/status', requireAuth, requireAdmin, async (req, res, next) => {
  const allowed = ['Pending','In Progress','Fulfilled','Cancelled'];
  if (!allowed.includes(req.body.status)) return res.status(400).json({ message: 'Invalid status.' });
  try {
    const [result] = await db.execute('UPDATE blood_requests SET status=? WHERE id=?', [req.body.status, req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ message: 'Request not found.' });
    res.json({ message: 'Request status updated.' });
  } catch (err) { next(err); }
});

module.exports = router;
