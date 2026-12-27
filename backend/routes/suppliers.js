const express = require('express');
const router = express.Router();
const db = require('../database/connection');

// Get all suppliers
router.get('/', async (req, res) => {
  try {
    const includeInactive = req.query.include_inactive === '1';
    const whereClause = includeInactive ? '' : 'WHERE COALESCE(is_active, 1) = 1';
    const [rows] = await db.query(
      `SELECT *, DATE_FORMAT(opening_balance_date, '%Y-%m-%d') AS opening_balance_date_str
       FROM suppliers ${whereClause} ORDER BY name`
    );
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
    const openingBalanceUsd = req.body.opening_balance_usd === undefined ? 0 : Number(req.body.opening_balance_usd);
    const openingBalanceRate = Number(req.body.opening_balance_rate) > 0 ? Number(req.body.opening_balance_rate) : 150000;
    const openingBalanceDate = req.body.opening_balance_date ? String(req.body.opening_balance_date).slice(0, 10) : null;
    const openingBalanceNote = req.body.opening_balance_note ? String(req.body.opening_balance_note).trim().slice(0, 500) : null;

    if (!name) return res.status(400).json({ success: false, message: 'ناوی کۆمپانیا پێویستە' });
    if (!Number.isFinite(openingBalanceIqd) || openingBalanceIqd < 0 || !Number.isFinite(openingBalanceUsd) || openingBalanceUsd < 0) {
      return res.status(400).json({ success: false, message: 'بڕی قەرز دروست بنووسە' });
    }

    const [result] = await db.query(
      `INSERT INTO suppliers
        (name, phone, address, notes, opening_balance_iqd, opening_balance_usd, opening_balance_date, opening_balance_note, opening_balance_rate, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [name, phone || null, address || null, notes || null, openingBalanceIqd, openingBalanceUsd, openingBalanceDate, openingBalanceNote, openingBalanceRate]
    );
    const [newSup] = await db.query('SELECT * FROM suppliers WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, message: 'کۆمپانیا زیادکرا', data: newSup[0] });
  } catch (err) {
    console.error('Error adding supplier:', err);
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا' });
  }
});

// Update supplier
router.put('/:id', async (req, res) => {
  try {
    const { name, phone, address, notes } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: 'ناوی کۆمپانیا پێویستە' });
    }
    const openingBalanceIqd = req.body.opening_balance_iqd === undefined
      ? null
      : Number(req.body.opening_balance_iqd);
    const openingBalanceUsd = req.body.opening_balance_usd === undefined
      ? null
      : Number(req.body.opening_balance_usd);
    const openingBalanceRate = req.body.opening_balance_rate === undefined
      ? null
      : (Number(req.body.opening_balance_rate) > 0 ? Number(req.body.opening_balance_rate) : 150000);
    const openingBalanceDate = req.body.opening_balance_date !== undefined
      ? (req.body.opening_balance_date ? String(req.body.opening_balance_date).slice(0, 10) : null)
      : undefined;
    const openingBalanceNote = req.body.opening_balance_note !== undefined
      ? (req.body.opening_balance_note ? String(req.body.opening_balance_note).trim().slice(0, 500) : null)
      : undefined;

    if (openingBalanceIqd !== null && (!Number.isFinite(openingBalanceIqd) || openingBalanceIqd < 0)) {
      return res.status(400).json({ success: false, message: 'بڕی قەرز دروست بنووسە' });
    }
    if (openingBalanceUsd !== null && (!Number.isFinite(openingBalanceUsd) || openingBalanceUsd < 0)) {
      return res.status(400).json({ success: false, message: 'بڕی قەرزی دۆلار دروست بنووسە' });
    }

    const [existing] = await db.query('SELECT * FROM suppliers WHERE id = ?', [req.params.id]);
    if (!existing.length) {
      return res.status(404).json({ success: false, message: 'کۆمپانیا نەدۆزرایەوە' });
    }
    const cur = existing[0];

    await db.query(
      `UPDATE suppliers
       SET name = ?, phone = ?, address = ?, notes = ?,
           opening_balance_iqd = COALESCE(?, opening_balance_iqd),
           opening_balance_usd = COALESCE(?, opening_balance_usd),
           opening_balance_rate = COALESCE(?, opening_balance_rate),
           opening_balance_date = ?,
           opening_balance_note = ?
       WHERE id = ?`,
      [
        String(name).trim(),
        phone !== undefined ? phone : cur.phone,
        address !== undefined ? address : cur.address,
        notes !== undefined ? notes : cur.notes,
        openingBalanceIqd,
        openingBalanceUsd,
        openingBalanceRate,
        openingBalanceDate !== undefined ? openingBalanceDate : cur.opening_balance_date,
        openingBalanceNote !== undefined ? openingBalanceNote : cur.opening_balance_note,
        req.params.id
      ]
    );
    const [updated] = await db.query('SELECT * FROM suppliers WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'کۆمپانیا نوێکرایەوە', data: updated[0] });
  } catch (err) {
    console.error('Error updating supplier:', err);
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا' });
  }
});

// Deactivate / Activate supplier
router.patch('/:id/status', async (req, res) => {
  try {
    const isActive = req.body.is_active === false || req.body.is_active === 0 ? 0 : 1;
    await db.query('UPDATE suppliers SET is_active = ? WHERE id = ?', [isActive, req.params.id]);
    res.json({
      success: true,
      message: isActive ? 'کۆمپانیا چالاککرایەوە' : 'کۆمپانیا ناچالاککرا',
      data: { id: Number(req.params.id), is_active: isActive }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا' });
  }
});

// Delete supplier (blocked if it has purchases, payments, or opening balance)
router.delete('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [[supRows], [purchRows], [payRows]] = await Promise.all([
      db.query('SELECT id, opening_balance_iqd, opening_balance_usd FROM suppliers WHERE id = ?', [id]),
      db.query('SELECT COUNT(*) AS cnt FROM pos_purchases WHERE supplier_id = ?', [id]),
      db.query('SELECT COUNT(*) AS cnt FROM supplier_payments WHERE supplier_id = ?', [id])
    ]);
    if (!supRows.length) {
      return res.status(404).json({ success: false, message: 'کۆمپانیا نەدۆزرایەوە' });
    }
    const hasPurchases = Number(purchRows[0]?.cnt || 0) > 0;
    const hasPayments = Number(payRows[0]?.cnt || 0) > 0;
    const hasOpening = Number(supRows[0].opening_balance_iqd || 0) > 0 || Number(supRows[0].opening_balance_usd || 0) > 0;

    if (hasPurchases || hasPayments || hasOpening) {
      return res.status(409).json({
        success: false,
        has_activity: true,
        message: 'ناتوانرێت ئەم کۆمپانیایە بسڕدرێتەوە چونکە وەسڵی کڕین، پارەدان یان قەرزی سەرەتایی هەیە. دەتوانیت ناچالاکی بکەیت.'
      });
    }

    await db.query('DELETE FROM suppliers WHERE id = ?', [id]);
    res.json({ success: true, message: 'کۆمپانیا سڕایەوە' });
  } catch (err) {
    console.error('Error deleting supplier:', err);
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا' });
  }
});

module.exports = router;
