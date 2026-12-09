const express = require('express');
const router = express.Router();
const db = require('../database/connection');

// Get all suppliers
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM suppliers ORDER BY name');
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا' });
  }
});

// Add supplier
router.post('/', async (req, res) => {
  try {
    const { name, phone, address, notes } = req.body;
    const openingBalanceIqd = req.body.opening_balance_iqd === undefined ? 0 : Number(req.body.opening_balance_iqd);
    if (!name) return res.status(400).json({ success: false, message: 'ناوی کۆمپانیا پێویستە' });
    if (!Number.isFinite(openingBalanceIqd) || openingBalanceIqd < 0) {
      return res.status(400).json({ success: false, message: 'بڕی قەرز دروست بنووسە' });
    }

    const [result] = await db.query(
      'INSERT INTO suppliers (name, phone, address, notes, opening_balance_iqd) VALUES (?, ?, ?, ?, ?)',
      [name, phone, address, notes, openingBalanceIqd]
    );
    const [newSup] = await db.query('SELECT * FROM suppliers WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, message: 'کۆمپانیا زیادکرا', data: newSup[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا' });
  }
});

// Update supplier
router.put('/:id', async (req, res) => {
  try {
    const { name, phone, address, notes } = req.body;
    const openingBalanceIqd = req.body.opening_balance_iqd === undefined
      ? null
      : Number(req.body.opening_balance_iqd);
    if (openingBalanceIqd !== null && (!Number.isFinite(openingBalanceIqd) || openingBalanceIqd < 0)) {
      return res.status(400).json({ success: false, message: 'بڕی قەرز دروست بنووسە' });
    }
    await db.query(
      `UPDATE suppliers
       SET name = ?, phone = ?, address = ?, notes = ?,
           opening_balance_iqd = COALESCE(?, opening_balance_iqd)
       WHERE id = ?`,
      [name, phone, address, notes, openingBalanceIqd, req.params.id]
    );
    res.json({ success: true, message: 'کۆمپانیا نوێکرایەوە' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا' });
  }
});

// Delete supplier
router.delete('/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM suppliers WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'کۆمپانیا سڕایەوە' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا' });
  }
});

module.exports = router;
