const express = require('express');
const fs = require('fs');
const path = require('path');
const db = require('../database/connection');

const router = express.Router();
const PURCHASE_UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'purchase-invoices');

function ensurePurchaseUploadDir() {
  if (!fs.existsSync(PURCHASE_UPLOAD_DIR)) {
    fs.mkdirSync(PURCHASE_UPLOAD_DIR, { recursive: true });
  }
}

function isPositiveInteger(value) {
  return Number.isInteger(Number(value)) && Number(value) > 0;
}

function isValidAmount(value, allowZero = false) {
  const amount = Number(value);
  return Number.isFinite(amount) && (allowZero ? amount >= 0 : amount > 0);
}

async function recordCashMovement(connection, {
  movementType,
  direction,
  amountIqd = 0,
  amountUsd = 0,
  saleId = null,
  purchaseId = null,
  customerId = null,
  supplierId = null,
  installmentId = null,
  expenseId = null,
  notes = null,
  createdBy = 'Admin'
}) {
  const iqd = Math.max(0, Number(amountIqd) || 0);
  const usd = Math.max(0, Number(amountUsd) || 0);
  if (iqd <= 0 && usd <= 0) return null;
  const [res] = await connection.query(
    `INSERT INTO cash_movements
      (movement_type, direction, amount_iqd, amount_usd, sale_id, purchase_id, customer_id, supplier_id, installment_id, expense_id, notes, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [movementType, direction, iqd, usd, saleId, purchaseId, customerId, supplierId, installmentId, expenseId, notes ? String(notes).slice(0, 500) : null, String(createdBy || 'Admin').slice(0, 150)]
  );
  return res.insertId;
}

function dateFilters(fromDate, toDate, column, params) {
  let filter = '';
  if (fromDate) {
    filter += ` AND DATE(${column}) >= ?`;
    params.push(fromDate);
  }
  if (toDate) {
    filter += ` AND DATE(${column}) <= ?`;
    params.push(toDate);
  }
  return filter;
}

router.get('/expiring-products', async (req, res) => {
  const requestedDays = req.query.days === undefined ? 30 : Number(req.query.days);
  if (!Number.isInteger(requestedDays) || requestedDays < 0 || requestedDays > 365) {
    return res.status(400).json({ success: false, message: 'ماوەی ئاگاداریی بەسەرچوون دروست نییە' });
  }
  try {
    const [rows] = await db.query(`
      SELECT p.id, p.name, p.barcode, p.part_number, p.location, p.quantity,
             DATE_FORMAT(p.expiry_date, '%Y-%m-%d') AS expiry_date,
             DATEDIFF(p.expiry_date, DATE(CONVERT_TZ(UTC_TIMESTAMP(), 'UTC', '+03:00'))) AS days_remaining
      FROM products p
      WHERE p.is_active = 1
        AND p.quantity > 0
        AND p.expiry_date IS NOT NULL
        AND (
          p.expiry_date < DATE(CONVERT_TZ(UTC_TIMESTAMP(), 'UTC', '+03:00'))
          OR p.expiry_date <= DATE_ADD(DATE(CONVERT_TZ(UTC_TIMESTAMP(), 'UTC', '+03:00')), INTERVAL ? DAY)
        )
      ORDER BY p.expiry_date ASC, p.name ASC
    `, [requestedDays]);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Error fetching expiring products:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە هێنانی کاڵا بەسەرچووەکان' });
  }
});

router.get('/expiring-products/history', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT id, product_id, product_name, quantity,
             DATE_FORMAT(expiry_date, '%Y-%m-%d') AS expiry_date,
             reason, removed_by,
             DATE_FORMAT(created_at, '%Y-%m-%d %H:%i') AS created_at
      FROM expiry_removals
      ORDER BY id DESC
      LIMIT 200
    `);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Error fetching expiry removal history:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە هێنانی مێژووی بەسەرچووەکان' });
  }
});

router.post('/expiring-products/:id/remove', async (req, res) => {
  const productId = Number(req.params.id);
  const qty = Number(req.body?.quantity);
  const reason = String(req.body?.reason || '').trim().slice(0, 500);
  const removedBy = String(req.body?.removed_by || 'Admin').trim().slice(0, 150) || 'Admin';

  if (!isPositiveInteger(productId) || !isPositiveInteger(qty)) {
    return res.status(400).json({ success: false, message: 'کاڵا و بڕی دەرهێنان دروست بنووسە' });
  }
  if (!reason) {
    return res.status(400).json({ success: false, message: 'تکایە هۆکاری دەرهێنان بنووسە' });
  }

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [rows] = await connection.query(
      'SELECT id, name, quantity, DATE_FORMAT(expiry_date, "%Y-%m-%d") AS expiry_date FROM products WHERE id = ? AND is_active = 1 FOR UPDATE',
      [productId]
    );
    if (!rows.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'بەرهەم نەدۆزرایەوە' });
    }
    const prod = rows[0];
    if (qty > Number(prod.quantity)) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: `بڕی داواکراو لە ستۆکی ئێستا (${prod.quantity}) زیاترە` });
    }

    await connection.query('UPDATE products SET quantity = quantity - ? WHERE id = ?', [qty, productId]);
    await connection.query(
      'INSERT INTO expiry_removals (product_id, product_name, quantity, expiry_date, reason, removed_by) VALUES (?, ?, ?, ?, ?, ?)',
      [productId, prod.name, qty, prod.expiry_date || null, reason, removedBy]
    );

    await connection.commit();
    res.json({ success: true, message: 'کاڵای بەسەرچوو لە ستۆک دەرهێنرا و مێژوو تۆمارکرا' });
  } catch (err) {
    if (connection) {
      try { await connection.rollback(); } catch (e) {}
    }
    console.error('Error removing expired product:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە دەرهێنانی کاڵای بەسەرچوو' });
  } finally {
    if (connection) connection.release();
  }
});

router.get('/customers', async (req, res) => {
  try {
    const search = String(req.query.search || '').trim();
    const params = [];
    let where = '';
    if (search) {
      where = 'WHERE c.name LIKE ? OR c.phone LIKE ?';
      params.push(`%${search}%`, `%${search}%`);
    }

    const [rows] = await db.query(`
      SELECT c.*,
        COALESCE((
          SELECT SUM(s.total_price - s.paid_amount - COALESCE((
            SELECT SUM(sr.refund_amount) FROM sales_returns sr WHERE sr.sale_id = s.id
          ), 0))
          FROM sales s WHERE s.customer_id = c.id
        ), 0) - COALESCE((
          SELECT SUM(cp.amount) FROM customer_payments cp WHERE cp.customer_id = c.id
        ), 0) AS balance
      FROM customers c ${where}
      ORDER BY c.name
    `, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Error fetching POS customers:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە هێنانی کڕیارەکان' });
  }
});

router.post('/customers', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    if (!name) return res.status(400).json({ success: false, message: 'ناوی کڕیار پێویستە' });

    const [result] = await db.query(
      'INSERT INTO customers (name, phone, address, notes) VALUES (?, ?, ?, ?)',
      [name, req.body.phone || null, req.body.address || null, req.body.notes || null]
    );
    const [rows] = await db.query('SELECT * FROM customers WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    console.error('Error creating POS customer:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە زیادکردنی کڕیار' });
  }
});

router.post('/customers/:id/payments', async (req, res) => {
  const customerId = Number(req.params.id);
  const amount = Number(req.body.amount);
  const notes = req.body.notes ? String(req.body.notes).trim().slice(0, 500) : null;
  if (!isPositiveInteger(customerId) || !isValidAmount(amount)) {
    return res.status(400).json({ success: false, message: 'کڕیار و بڕی پارە دروست بنووسە' });
  }

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [customers] = await connection.query('SELECT id, name FROM customers WHERE id = ? FOR UPDATE', [customerId]);
    if (!customers.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'کڕیار نەدۆزرایەوە' });
    }

    const [dups] = await connection.query(
      `SELECT id FROM customer_payments
       WHERE customer_id = ? AND amount = ? AND paid_at >= (NOW() - INTERVAL 5 SECOND)
       LIMIT 1`,
      [customerId, amount]
    );
    if (dups.length) {
      await connection.rollback();
      return res.status(409).json({ success: false, message: 'ئەم پارەدانە تازە تۆمارکراوە (دووبارە نەبێتەوە)' });
    }

    const [result] = await connection.query(
      'INSERT INTO customer_payments (customer_id, amount, notes) VALUES (?, ?, ?)',
      [customerId, amount, notes]
    );
    await recordCashMovement(connection, {
      movementType: 'customer_payment',
      direction: 'in',
      amountIqd: amount,
      customerId,
      notes: notes || `وەرگرتنەوەی قەرز - ${customers[0].name}`,
      createdBy: req.user?.username || 'Admin'
    });
    await connection.commit();
    res.status(201).json({ success: true, data: { id: result.insertId } });
  } catch (err) {
    if (connection) { try { await connection.rollback(); } catch (e) {} }
    console.error('Error recording customer payment:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە تۆمارکردنی پارەدانی کڕیار' });
  } finally {
    if (connection) connection.release();
  }
});

router.get('/suppliers', async (req, res) => {
  try {
    const includeInactive = req.query.include_inactive === '1';
    const whereClause = includeInactive ? '' : 'WHERE COALESCE(s.is_active, 1) = 1';
    const [rows] = await db.query(`
      SELECT s.id, s.name, s.phone,
        COALESCE(s.is_active, 1) AS is_active,
        COALESCE(s.opening_balance_iqd, 0) AS opening_balance_iqd,
        COALESCE(s.opening_balance_usd, 0) AS opening_balance_usd,
        DATE_FORMAT(s.opening_balance_date, '%Y-%m-%d') AS opening_balance_date,
        s.opening_balance_note,
        COALESCE(s.opening_balance_rate, 150000) AS opening_balance_rate,
        COALESCE((
          SELECT SUM(p.total_amount) FROM pos_purchases p
          WHERE p.supplier_id = s.id AND COALESCE(p.status, 'active') != 'cancelled'
        ), 0) AS purchases_total,
        COALESCE(s.opening_balance_iqd, 0) + COALESCE((
          SELECT SUM(p.total_amount) FROM pos_purchases p
          WHERE p.supplier_id = s.id AND COALESCE(p.status, 'active') != 'cancelled'
        ), 0) AS total_purchased,
        COALESCE((
          SELECT SUM(p.paid_amount) FROM pos_purchases p
          WHERE p.supplier_id = s.id AND COALESCE(p.status, 'active') != 'cancelled'
        ), 0) + COALESCE((
          SELECT SUM(sp.amount) FROM supplier_payments sp WHERE sp.supplier_id = s.id AND sp.purchase_id IS NULL
        ), 0) AS total_paid,
        COALESCE(s.opening_balance_iqd, 0) + COALESCE((
          SELECT SUM(p.total_amount - p.paid_amount)
          FROM pos_purchases p
          WHERE p.supplier_id = s.id AND COALESCE(p.status, 'active') != 'cancelled'
        ), 0) - COALESCE((
          SELECT SUM(sp.amount) FROM supplier_payments sp WHERE sp.supplier_id = s.id AND sp.purchase_id IS NULL
        ), 0) AS balance,
        GREATEST(
          COALESCE((SELECT MAX(p.purchased_at) FROM pos_purchases p WHERE p.supplier_id = s.id AND COALESCE(p.status, 'active') != 'cancelled'), '1970-01-01 00:00:00'),
          COALESCE((SELECT MAX(sp.paid_at) FROM supplier_payments sp WHERE sp.supplier_id = s.id), '1970-01-01 00:00:00')
        ) AS last_activity
      FROM suppliers s
      ${whereClause}
      ORDER BY s.name
    `);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Error fetching supplier balances:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە هێنانی قەرزی کۆمپانیاکان' });
  }
});

router.post('/suppliers/:id/payments', async (req, res) => {
  const supplierId = Number(req.params.id);
  const amount = Number(req.body.amount);
  if (!isPositiveInteger(supplierId) || !isValidAmount(amount)) {
    return res.status(400).json({ success: false, message: 'کۆمپانیا و بڕی پارە دروست بنووسە' });
  }
  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [suppliers] = await connection.query(
      'SELECT id, COALESCE(opening_balance_iqd, 0) AS opening_balance_iqd FROM suppliers WHERE id = ? FOR UPDATE',
      [supplierId]
    );
    if (!suppliers.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'کۆمپانیا نەدۆزرایەوە' });
    }
    const [[purchDue], [genPaid]] = await Promise.all([
      connection.query(
        `SELECT COALESCE(SUM(total_amount - paid_amount), 0) AS due
         FROM pos_purchases WHERE supplier_id = ? AND COALESCE(status, 'active') != 'cancelled'`,
        [supplierId]
      ),
      connection.query(
        'SELECT COALESCE(SUM(amount), 0) AS paid FROM supplier_payments WHERE supplier_id = ? AND purchase_id IS NULL',
        [supplierId]
      )
    ]);
    const currentBalance = Math.max(
      0,
      Number(suppliers[0].opening_balance_iqd || 0) + Number(purchDue[0]?.due || 0) - Number(genPaid[0]?.paid || 0)
    );
    if (currentBalance <= 0) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'ئەم کۆمپانیایە هیچ قەرزێکی لەسەر نییە' });
    }
    if (amount > currentBalance) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: `بڕی پارەدان (${amount.toLocaleString()}) لە قەرزی ماوە (${currentBalance.toLocaleString()}) زیاترە`
      });
    }

    const [result] = await connection.query(
      'INSERT INTO supplier_payments (supplier_id, amount, notes) VALUES (?, ?, ?)',
      [supplierId, amount, req.body.notes || null]
    );
    await recordCashMovement(connection, {
      movementType: 'supplier_payment',
      direction: 'out',
      amountIqd: amount,
      supplierId,
      notes: req.body.notes || 'دانەوەی قەرز بە کۆمپانیا',
      createdBy: req.user?.username || 'Admin'
    });
    await connection.commit();
    res.status(201).json({
      success: true,
      data: { id: result.insertId, remaining: Math.max(0, currentBalance - amount) }
    });
  } catch (err) {
    if (connection) {
      try { await connection.rollback(); } catch (e) {}
    }
    console.error('Error recording supplier payment:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە تۆمارکردنی پارەدانی کۆمپانیا' });
  } finally {
    if (connection) connection.release();
  }
});

router.post('/purchases/upload-photo', async (req, res) => {
  try {
    const dataUrl = String(req.body?.dataUrl || '');
    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i);
    if (!match) {
      return res.status(400).json({ success: false, message: 'فۆرماتی وێنە دروست نییە' });
    }
    const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
    const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
    if (buffer.length > 8 * 1024 * 1024) {
      return res.status(400).json({ success: false, message: 'قەبارەی وێنە نابێت لە 8MB زیاتر بێت' });
    }
    ensurePurchaseUploadDir();
    const fileName = `pur_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
    fs.writeFileSync(path.join(PURCHASE_UPLOAD_DIR, fileName), buffer);
    res.json({ success: true, data: { path: `/uploads/purchase-invoices/${fileName}` } });
  } catch (err) {
    console.error('Error uploading purchase photo:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە هەڵگرتنی وێنەی وەسڵ' });
  }
});

router.get('/purchase-items', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT pi.id, pi.purchase_id, pi.product_id, pi.quantity, pi.unit_cost, pi.total_cost,
             p.supplier_id, COALESCE(p.status, 'active') AS status,
             p.purchased_at, DATE_FORMAT(p.purchased_at, '%Y-%m-%d') AS purchase_date,
             COALESCE(p.exchange_rate, 150000) AS exchange_rate,
             s.name AS supplier_name,
             pr.name AS product_name, pr.part_number, pr.barcode
      FROM pos_purchase_items pi
      INNER JOIN pos_purchases p ON p.id = pi.purchase_id
      LEFT JOIN suppliers s ON s.id = p.supplier_id
      LEFT JOIN products pr ON pr.id = pi.product_id
      ORDER BY p.purchased_at DESC, pi.id DESC
    `);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Error fetching purchase items:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە هێنانی وردەکاری کڕینەکان' });
  }
});

router.get('/purchases', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT p.id, p.supplier_id, p.total_amount, p.paid_amount,
             COALESCE(p.discount, 0) AS discount,
             COALESCE(p.extra_fee, 0) AS extra_fee,
             COALESCE(p.exchange_rate, 150000) AS exchange_rate,
             p.photo_path,
             COALESCE(p.status, 'active') AS status,
             p.cancelled_at,
             p.notes,
             DATE_FORMAT(p.purchased_at, '%Y-%m-%d') AS purchase_date,
             p.purchased_at,
             s.name AS supplier_name, COUNT(pi.id) AS item_count
      FROM pos_purchases p
      LEFT JOIN suppliers s ON s.id = p.supplier_id
      LEFT JOIN pos_purchase_items pi ON pi.purchase_id = p.id
      GROUP BY p.id
      ORDER BY p.purchased_at DESC, p.id DESC
      LIMIT 300
    `);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Error fetching purchases:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە هێنانی کڕینەکان' });
  }
});

router.get('/purchases/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!isPositiveInteger(id)) {
      return res.status(400).json({ success: false, message: 'ژمارەی پسوڵە دروست نییە' });
    }
    const [rows] = await db.query(`
      SELECT p.id, p.supplier_id, p.total_amount, p.paid_amount,
             COALESCE(p.discount, 0) AS discount,
             COALESCE(p.extra_fee, 0) AS extra_fee,
             COALESCE(p.exchange_rate, 150000) AS exchange_rate,
             p.photo_path,
             COALESCE(p.status, 'active') AS status,
             p.cancelled_at,
             p.notes,
             DATE_FORMAT(p.purchased_at, '%Y-%m-%d') AS purchase_date,
             p.purchased_at,
             s.name AS supplier_name, s.phone AS supplier_phone
      FROM pos_purchases p
      LEFT JOIN suppliers s ON s.id = p.supplier_id
      WHERE p.id = ?
      LIMIT 1
    `, [id]);
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'پسوڵەی کڕین نەدۆزرایەوە' });
    }
    const [items] = await db.query(`
      SELECT pi.id, pi.product_id, pi.quantity, pi.unit_cost, pi.total_cost,
             pr.name AS product_name, pr.part_number, pr.barcode
      FROM pos_purchase_items pi
      LEFT JOIN products pr ON pr.id = pi.product_id
      WHERE pi.purchase_id = ?
      ORDER BY pi.id ASC
    `, [id]);
    const [payments] = await db.query(`
      SELECT id, supplier_id, purchase_id, amount, notes,
             DATE_FORMAT(paid_at, '%Y-%m-%d') AS paid_date, paid_at
      FROM supplier_payments
      WHERE purchase_id = ?
      ORDER BY paid_at DESC, id DESC
    `, [id]);
    res.json({ success: true, data: { ...rows[0], items, payments } });
  } catch (err) {
    console.error('Error fetching purchase details:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە هێنانی وردەکاری کڕین' });
  }
});

router.post('/purchases', async (req, res) => {
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  const supplierId = req.body.supplier_id ? Number(req.body.supplier_id) : null;
  const paidAmount = Number(req.body.paid_amount || 0);
  const discount = Number(req.body.discount || 0);
  const extraFee = Number(req.body.extra_fee || 0);
  const exchangeRate = Number(req.body.exchange_rate) > 0 ? Number(req.body.exchange_rate) : 150000;
  const photoPath = req.body.photo_path ? String(req.body.photo_path).trim().slice(0, 500) : null;

  if (!items.length || items.some(item =>
    !isPositiveInteger(item.product_id) ||
    !isPositiveInteger(item.quantity) ||
    !isValidAmount(item.unit_cost, true)
  )) {
    return res.status(400).json({ success: false, message: 'کاڵا، بڕ و نرخی کڕین دروست بنووسە' });
  }
  if ((supplierId !== null && !isPositiveInteger(supplierId)) || !isValidAmount(paidAmount, true) || !isValidAmount(discount, true) || !isValidAmount(extraFee, true)) {
    return res.status(400).json({ success: false, message: 'کۆمپانیا و بڕی پارەدانی دروست هەڵبژێرە' });
  }

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();
    if (supplierId !== null) {
      const [suppliers] = await connection.query('SELECT id FROM suppliers WHERE id = ?', [supplierId]);
      if (!suppliers.length) {
        await connection.rollback();
        return res.status(404).json({ success: false, message: 'کۆمپانیا نەدۆزرایەوە' });
      }
    }

    let itemsTotal = 0;
    const lockedProducts = [];
    for (const item of items) {
      const [products] = await connection.query(
        'SELECT id, quantity FROM products WHERE id = ? AND is_active = 1 FOR UPDATE',
        [Number(item.product_id)]
      );
      if (!products.length) {
        await connection.rollback();
        return res.status(404).json({ success: false, message: 'یەکێک لە کاڵاکان نەدۆزرایەوە' });
      }
      const quantity = Number(item.quantity);
      const unitCost = Number(item.unit_cost);
      const expiryDate = item.expiry_date ? String(item.expiry_date).slice(0, 10) : null;
      const lineTotal = quantity * unitCost;
      itemsTotal += lineTotal;
      lockedProducts.push({ id: products[0].id, quantity, unitCost, lineTotal, expiryDate });
    }
    const totalAmount = Math.max(0, itemsTotal - discount + extraFee);
    if (totalAmount <= 0 || paidAmount > totalAmount) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'کۆی کڕین دروست نییە یان پارەدان لە کۆی کڕین زیاترە' });
    }
    if (paidAmount < totalAmount && supplierId === null) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'بۆ کڕینی قەرز هەڵبژاردنی کۆمپانیا پێویستە' });
    }

    const [purchase] = await connection.query(
      `INSERT INTO pos_purchases (supplier_id, total_amount, paid_amount, discount, extra_fee, exchange_rate, photo_path, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
      [supplierId, totalAmount, paidAmount, discount, extraFee, exchangeRate, photoPath, req.body.notes || null]
    );
    for (const item of lockedProducts) {
      await connection.query(`
        INSERT INTO pos_purchase_items (purchase_id, product_id, quantity, unit_cost, total_cost, expiry_date)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [purchase.insertId, item.id, item.quantity, item.unitCost, item.lineTotal, item.expiryDate]);
      await connection.query(`
        UPDATE products
        SET quantity = quantity + ?, buy_price_iqd = ?,
            expiry_date = COALESCE(?, expiry_date)
        WHERE id = ?
      `, [item.quantity, item.unitCost, item.expiryDate, item.id]);
    }

    await connection.commit();
    res.status(201).json({ success: true, data: { id: purchase.insertId, total_amount: totalAmount } });
  } catch (err) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Error rolling back purchase:', rollbackError);
      }
    }
    console.error('Error recording purchase:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە تۆمارکردنی کڕین' });
  } finally {
    if (connection) connection.release();
  }
});

router.put('/purchases/:id', async (req, res) => {
  const purchaseId = Number(req.params.id);
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  const supplierId = req.body.supplier_id ? Number(req.body.supplier_id) : null;
  const paidAmount = Number(req.body.paid_amount || 0);
  const discount = Number(req.body.discount || 0);
  const extraFee = Number(req.body.extra_fee || 0);
  const exchangeRate = Number(req.body.exchange_rate) > 0 ? Number(req.body.exchange_rate) : 150000;
  const photoPath = req.body.photo_path !== undefined
    ? (req.body.photo_path ? String(req.body.photo_path).trim().slice(0, 500) : null)
    : undefined;

  if (!isPositiveInteger(purchaseId)) {
    return res.status(400).json({ success: false, message: 'ژمارەی پسوڵە دروست نییە' });
  }
  if (!items.length || items.some(item =>
    !isPositiveInteger(item.product_id) ||
    !isPositiveInteger(item.quantity) ||
    !isValidAmount(item.unit_cost, true)
  )) {
    return res.status(400).json({ success: false, message: 'کاڵا، بڕ و نرخی کڕین دروست بنووسە' });
  }
  if ((supplierId !== null && !isPositiveInteger(supplierId)) || !isValidAmount(paidAmount, true) || !isValidAmount(discount, true) || !isValidAmount(extraFee, true)) {
    return res.status(400).json({ success: false, message: 'کۆمپانیا و بڕی پارەدانی دروست هەڵبژێرە' });
  }

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [existingRows] = await connection.query(
      'SELECT * FROM pos_purchases WHERE id = ? FOR UPDATE',
      [purchaseId]
    );
    if (!existingRows.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'پسوڵەی کڕین نەدۆزرایەوە' });
    }
    const existing = existingRows[0];
    if (existing.status === 'cancelled') {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'ناتوانرێت وەسڵی هەڵوەشاوە دەستکاری بکرێت' });
    }

    if (supplierId !== null) {
      const [suppliers] = await connection.query('SELECT id FROM suppliers WHERE id = ?', [supplierId]);
      if (!suppliers.length) {
        await connection.rollback();
        return res.status(404).json({ success: false, message: 'کۆمپانیا نەدۆزرایەوە' });
      }
    }

    const [oldItems] = await connection.query(
      'SELECT product_id, quantity FROM pos_purchase_items WHERE purchase_id = ?',
      [purchaseId]
    );

    const deltaByProduct = {};
    oldItems.forEach(oi => {
      deltaByProduct[oi.product_id] = (deltaByProduct[oi.product_id] || 0) - Number(oi.quantity || 0);
    });

    let itemsTotal = 0;
    const newItems = [];
    for (const item of items) {
      const pid = Number(item.product_id);
      const qty = Number(item.quantity);
      const unitCost = Number(item.unit_cost);
      const lineTotal = qty * unitCost;
      itemsTotal += lineTotal;
      deltaByProduct[pid] = (deltaByProduct[pid] || 0) + qty;
      newItems.push({ product_id: pid, quantity: qty, unit_cost: unitCost, total_cost: lineTotal });
    }

    const totalAmount = Math.max(0, itemsTotal - discount + extraFee);
    if (totalAmount <= 0 || paidAmount > totalAmount) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'کۆی کڕین دروست نییە یان پارەدان لە کۆی کڕین زیاترە' });
    }
    if (paidAmount < totalAmount && supplierId === null) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'بۆ کڕینی قەرز هەڵبژاردنی کۆمپانیا پێویستە' });
    }

    const allPids = Object.keys(deltaByProduct).map(Number).filter(Boolean);
    for (const pid of allPids) {
      const [prods] = await connection.query('SELECT id, name, quantity FROM products WHERE id = ? FOR UPDATE', [pid]);
      if (!prods.length) {
        await connection.rollback();
        return res.status(404).json({ success: false, message: 'یەکێک لە کاڵاکان نەدۆزرایەوە' });
      }
      const nextQty = Number(prods[0].quantity) + Number(deltaByProduct[pid]);
      if (nextQty < 0) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: `ناتوانرێت دەستکاری بکرێت چونکە ستۆکی "${prods[0].name}" دەچێتە ژێر سفر`
        });
      }
    }

    for (const pid of allPids) {
      const delta = Number(deltaByProduct[pid]);
      if (delta !== 0) {
        await connection.query('UPDATE products SET quantity = quantity + ? WHERE id = ?', [delta, pid]);
      }
    }
    for (const ni of newItems) {
      await connection.query('UPDATE products SET buy_price_iqd = ? WHERE id = ?', [ni.unit_cost, ni.product_id]);
    }

    await connection.query('DELETE FROM pos_purchase_items WHERE purchase_id = ?', [purchaseId]);
    for (const ni of newItems) {
      await connection.query(
        'INSERT INTO pos_purchase_items (purchase_id, product_id, quantity, unit_cost, total_cost) VALUES (?, ?, ?, ?, ?)',
        [purchaseId, ni.product_id, ni.quantity, ni.unit_cost, ni.total_cost]
      );
    }

    const nextPhoto = photoPath !== undefined ? photoPath : existing.photo_path;
    await connection.query(
      `UPDATE pos_purchases
       SET supplier_id = ?, total_amount = ?, paid_amount = ?, discount = ?, extra_fee = ?, exchange_rate = ?, photo_path = ?, notes = ?
       WHERE id = ?`,
      [supplierId, totalAmount, paidAmount, discount, extraFee, exchangeRate, nextPhoto, req.body.notes ?? existing.notes, purchaseId]
    );

    await connection.commit();
    res.json({ success: true, message: 'وەسڵی کڕین نوێکرایەوە', data: { id: purchaseId, total_amount: totalAmount } });
  } catch (err) {
    if (connection) {
      try { await connection.rollback(); } catch (e) {}
    }
    console.error('Error updating purchase:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە نوێکردنەوەی وەسڵی کڕین' });
  } finally {
    if (connection) connection.release();
  }
});

router.patch('/purchases/:id/supplier', async (req, res) => {
  const purchaseId = Number(req.params.id);
  const supplierId = Number(req.body?.supplier_id);
  if (!isPositiveInteger(purchaseId) || !isPositiveInteger(supplierId)) {
    return res.status(400).json({ success: false, message: 'ژمارەی وەسڵ و کۆمپانیا دروست بنووسە' });
  }
  try {
    const [suppliers] = await db.query('SELECT id, name FROM suppliers WHERE id = ?', [supplierId]);
    if (!suppliers.length) {
      return res.status(404).json({ success: false, message: 'کۆمپانیا نەدۆزرایەوە' });
    }
    const [rows] = await db.query('SELECT id, status FROM pos_purchases WHERE id = ?', [purchaseId]);
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'پسوڵەی کڕین نەدۆزرایەوە' });
    }
    await db.query('UPDATE pos_purchases SET supplier_id = ? WHERE id = ?', [supplierId, purchaseId]);
    res.json({ success: true, message: 'کۆمپانیا بۆ وەسڵ دیاریکرا', data: { id: purchaseId, supplier_id: supplierId, supplier_name: suppliers[0].name } });
  } catch (err) {
    console.error('Error assigning supplier to purchase:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە دیاریکردنی کۆمپانیا' });
  }
});

router.post('/purchases/:id/pay', async (req, res) => {
  const purchaseId = Number(req.params.id);
  const amount = Number(req.body?.amount);
  const notes = req.body?.notes ? String(req.body.notes).trim().slice(0, 500) : null;
  if (!isPositiveInteger(purchaseId) || !isValidAmount(amount)) {
    return res.status(400).json({ success: false, message: 'بڕی پارەدان دروست نییە' });
  }

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [rows] = await connection.query('SELECT * FROM pos_purchases WHERE id = ? FOR UPDATE', [purchaseId]);
    if (!rows.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'پسوڵەی کڕین نەدۆزرایەوە' });
    }
    const purchase = rows[0];
    if (purchase.status === 'cancelled') {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'ناتوانرێت پارە بدرێت بە وەسڵی هەڵوەشاوە' });
    }
    if (!purchase.supplier_id) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'سەرەتا کۆمپانیا بۆ ئەم وەسڵە دیاری بکە' });
    }

    const remaining = Math.max(0, Number(purchase.total_amount) - Number(purchase.paid_amount));
    if (remaining <= 0) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'ئەم وەسڵە بە تەواوی پارەی دراوە' });
    }
    if (amount > remaining) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: `بڕی پارەدان (${amount.toLocaleString()}) لە قەرزی ماوە (${remaining.toLocaleString()}) زیاترە`
      });
    }

    const [payRes] = await connection.query(
      'INSERT INTO supplier_payments (supplier_id, purchase_id, amount, notes) VALUES (?, ?, ?, ?)',
      [purchase.supplier_id, purchaseId, amount, notes || `پارەدانی وەسڵی #PUR-${purchaseId}`]
    );
    const newPaid = Number(purchase.paid_amount) + amount;
    await connection.query('UPDATE pos_purchases SET paid_amount = ? WHERE id = ?', [newPaid, purchaseId]);

    await connection.commit();
    res.status(201).json({
      success: true,
      message: 'پارەدان بە سەرکەوتوویی تۆمارکرا',
      data: { payment_id: payRes.insertId, paid_amount: newPaid, remaining: Math.max(0, Number(purchase.total_amount) - newPaid) }
    });
  } catch (err) {
    if (connection) {
      try { await connection.rollback(); } catch (e) {}
    }
    console.error('Error paying purchase invoice:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە تۆمارکردنی پارەدان' });
  } finally {
    if (connection) connection.release();
  }
});

router.delete('/purchases/:id', async (req, res) => {
  const purchaseId = Number(req.params.id);
  if (!isPositiveInteger(purchaseId)) {
    return res.status(400).json({ success: false, message: 'ژمارەی پسوڵە دروست نییە' });
  }

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [rows] = await connection.query('SELECT * FROM pos_purchases WHERE id = ? FOR UPDATE', [purchaseId]);
    if (!rows.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'پسوڵەی کڕین نەدۆزرایەوە' });
    }
    const purchase = rows[0];
    if (purchase.status === 'cancelled') {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'ئەم وەسڵە پێشتر هەڵوەشاوەتەوە' });
    }

    const [items] = await connection.query(
      'SELECT product_id, quantity FROM pos_purchase_items WHERE purchase_id = ?',
      [purchaseId]
    );
    for (const item of items) {
      const [prods] = await connection.query('SELECT id, name, quantity FROM products WHERE id = ? FOR UPDATE', [item.product_id]);
      if (prods.length) {
        const nextQty = Number(prods[0].quantity) - Number(item.quantity);
        if (nextQty < 0) {
          await connection.rollback();
          return res.status(400).json({
            success: false,
            message: `ناتوانرێت هەڵبوەشێنرێتەوە چونکە ستۆکی "${prods[0].name}" دەچێتە ژێر سفر`
          });
        }
      }
    }

    for (const item of items) {
      await connection.query('UPDATE products SET quantity = quantity - ? WHERE id = ?', [item.quantity, item.product_id]);
    }
    await connection.query(
      "UPDATE pos_purchases SET status = 'cancelled', cancelled_at = NOW() WHERE id = ?",
      [purchaseId]
    );

    await connection.commit();
    res.json({ success: true, message: 'وەسڵی کڕین هەڵوەشایەوە و مێژووەکەی پارێزرا' });
  } catch (err) {
    if (connection) {
      try { await connection.rollback(); } catch (e) {}
    }
    console.error('Error cancelling purchase:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە هەڵوەشاندنەوەی وەسڵی کڕین' });
  } finally {
    if (connection) connection.release();
  }
});

router.get('/expenses', async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM pos_expenses ORDER BY spent_at DESC LIMIT 200'
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Error fetching expenses:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە هێنانی خەرجییەکان' });
  }
});

router.post('/expenses', async (req, res) => {
  const category = String(req.body.category || '').trim();
  const description = String(req.body.description || '').trim();
  const amount = Number(req.body.amount);
  const notes = req.body.notes ? String(req.body.notes).trim().slice(0, 500) : null;
  if (!category || !description || !isValidAmount(amount)) {
    return res.status(400).json({ success: false, message: 'جۆر، وەسف و بڕی خەرجی پێویستن و دەبێت لە سفر زیاتر بن' });
  }

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [dups] = await connection.query(
      `SELECT id FROM pos_expenses
       WHERE category = ? AND description = ? AND amount = ? AND spent_at >= (NOW() - INTERVAL 5 SECOND)
       LIMIT 1`,
      [category, description, amount]
    );
    if (dups.length) {
      await connection.rollback();
      return res.status(409).json({ success: false, message: 'ئەم خەرجیە تازە تۆمارکراوە (دووبارە نەبێتەوە)' });
    }

    const [result] = await connection.query(
      'INSERT INTO pos_expenses (category, description, amount, notes) VALUES (?, ?, ?, ?)',
      [category, description, amount, notes]
    );
    await recordCashMovement(connection, {
      movementType: 'expense',
      direction: 'out',
      amountIqd: amount,
      expenseId: result.insertId,
      notes: `${category} — ${description}`,
      createdBy: req.user?.username || 'Admin'
    });
    await connection.commit();
    res.status(201).json({ success: true, data: { id: result.insertId } });
  } catch (err) {
    if (connection) { try { await connection.rollback(); } catch (e) {} }
    console.error('Error recording expense:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە تۆمارکردنی خەرجی' });
  } finally {
    if (connection) connection.release();
  }
});

router.get('/returns', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT r.id, r.sale_id, r.quantity, r.refund_amount, r.notes, r.returned_at,
             p.name AS product_name, s.customer_name
      FROM sales_returns r
      JOIN sales s ON s.id = r.sale_id
      JOIN products p ON p.id = s.product_id
      ORDER BY r.returned_at DESC
      LIMIT 200
    `);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Error fetching returns:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە هێنانی گەڕاندنەوەکان' });
  }
});

router.post('/returns', async (req, res) => {
  const saleId = Number(req.body.sale_id);
  const quantity = Number(req.body.quantity);
  if (!isPositiveInteger(saleId) || !isPositiveInteger(quantity)) {
    return res.status(400).json({ success: false, message: 'فرۆشتن و بڕی گەڕاندنەوە دروست بنووسە' });
  }

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();
    const [sales] = await connection.query(
      'SELECT id, product_id, quantity, unit_price FROM sales WHERE id = ? FOR UPDATE',
      [saleId]
    );
    if (!sales.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'فرۆشتن نەدۆزرایەوە' });
    }
    const [returned] = await connection.query(
      'SELECT COALESCE(SUM(quantity), 0) AS quantity FROM sales_returns WHERE sale_id = ?',
      [saleId]
    );
    const remaining = Number(sales[0].quantity) - Number(returned[0].quantity);
    if (quantity > remaining) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: `تەنها ${remaining} دانە دەتوانرێت بگەڕێندرێتەوە` });
    }

    const refundAmount = quantity * Number(sales[0].unit_price);
    const [result] = await connection.query(`
      INSERT INTO sales_returns (sale_id, product_id, quantity, refund_amount, notes)
      VALUES (?, ?, ?, ?, ?)
    `, [saleId, sales[0].product_id, quantity, refundAmount, req.body.notes || null]);
    await connection.query(
      'UPDATE products SET quantity = quantity + ? WHERE id = ?',
      [quantity, sales[0].product_id]
    );
    await recordCashMovement(connection, {
      movementType: 'refund',
      direction: 'out',
      amountIqd: refundAmount,
      saleId,
      notes: req.body.notes || `گەڕانەوەی فرۆشتن #${saleId}`,
      createdBy: req.user?.username || 'Admin'
    });
    await connection.commit();
    res.status(201).json({ success: true, data: { id: result.insertId, refund_amount: refundAmount } });
  } catch (err) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Error rolling back sale return:', rollbackError);
      }
    }
    console.error('Error recording sale return:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە تۆمارکردنی گەڕاندنەوە' });
  } finally {
    if (connection) connection.release();
  }
});

router.get('/cash-summary', async (req, res) => {
  try {
    const { from_date: fromDate = '', to_date: toDate = '' } = req.query;
    const salesParams = [];
    const paymentParams = [];
    const supplierPaymentParams = [];
    const purchaseParams = [];
    const expenseParams = [];
    const returnParams = [];
    const salesFilter = dateFilters(fromDate, toDate, 's.sale_date', salesParams);
    const paymentFilter = dateFilters(fromDate, toDate, 'cp.paid_at', paymentParams);
    const supplierPaymentFilter = dateFilters(fromDate, toDate, 'sp.paid_at', supplierPaymentParams);
    const purchaseFilter = dateFilters(fromDate, toDate, 'p.purchased_at', purchaseParams);
    const expenseFilter = dateFilters(fromDate, toDate, 'e.spent_at', expenseParams);
    const returnFilter = dateFilters(fromDate, toDate, 'r.returned_at', returnParams);
    const [[sales], [payments], [supplierPayments], [purchases], [expenses], [returns]] = await Promise.all([
      db.query(`SELECT COALESCE(SUM(s.total_price),0) AS total, COALESCE(SUM(s.paid_amount),0) AS received FROM sales s WHERE 1=1 ${salesFilter}`, salesParams),
      db.query(`SELECT COALESCE(SUM(cp.amount),0) AS total FROM customer_payments cp WHERE 1=1 ${paymentFilter}`, paymentParams),
      db.query(`SELECT COALESCE(SUM(sp.amount),0) AS total FROM supplier_payments sp WHERE 1=1 ${supplierPaymentFilter}`, supplierPaymentParams),
      db.query(`SELECT COALESCE(SUM(p.paid_amount),0) AS total FROM pos_purchases p WHERE COALESCE(p.status,'active') != 'cancelled' ${purchaseFilter}`, purchaseParams),
      db.query(`SELECT COALESCE(SUM(e.amount),0) AS total FROM pos_expenses e WHERE 1=1 ${expenseFilter}`, expenseParams),
      db.query(`SELECT COALESCE(SUM(r.refund_amount),0) AS total FROM sales_returns r WHERE 1=1 ${returnFilter}`, returnParams)
    ]);

    const salesReceived = Number(sales[0].received);
    const customerPayments = Number(payments[0].total);
    const supplierPaymentsTotal = Number(supplierPayments[0].total);
    const purchasePaid = Number(purchases[0].total);
    const expenseTotal = Number(expenses[0].total);
    const refundTotal = Number(returns[0].total);
    res.json({
      success: true,
      data: {
        sales_total: Number(sales[0].total),
        sales_received: salesReceived,
        customer_payments: customerPayments,
        supplier_payments: supplierPaymentsTotal,
        purchases_paid: purchasePaid,
        expenses: expenseTotal,
        refunds: refundTotal,
        cash_balance: salesReceived + customerPayments - supplierPaymentsTotal - purchasePaid - expenseTotal - refundTotal
      }
    });
  } catch (err) {
    console.error('Error generating cash summary:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە دروستکردنی ڕاپۆرتی کاش' });
  }
});

// Daily Closing Report (Z-Report) for a single date (defaults to today)
router.get('/daily-closing', async (req, res) => {
  try {
    const targetDate = (req.query.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const [
      [salesRows],
      [paymentRows],
      [supplierPaymentRows],
      [purchaseRows],
      [expenseRows],
      [returnRows]
    ] = await Promise.all([
      db.query(
        `SELECT
           COUNT(*) AS sales_count,
           COALESCE(SUM(s.quantity), 0) AS items_sold,
           COALESCE(SUM(s.total_price), 0) AS sales_total,
           COALESCE(SUM(COALESCE(s.paid_amount, s.total_price)), 0) AS sales_cash_received,
           COALESCE(SUM(GREATEST(s.total_price - COALESCE(s.paid_amount, s.total_price), 0)), 0) AS new_debts,
           COALESCE(SUM(COALESCE(p.buy_price_iqd, 0) * COALESCE(s.quantity, 1)), 0) AS cogs
         FROM sales s
         LEFT JOIN products p ON s.product_id = p.id
         WHERE DATE(s.sale_date) = ?`,
        [targetDate]
      ),
      db.query(
        `SELECT COALESCE(SUM(cp.amount), 0) AS total FROM customer_payments cp WHERE DATE(cp.paid_at) = ?`,
        [targetDate]
      ),
      db.query(
        `SELECT COALESCE(SUM(sp.amount), 0) AS total FROM supplier_payments sp WHERE DATE(sp.paid_at) = ?`,
        [targetDate]
      ),
      db.query(
        `SELECT COALESCE(SUM(p.paid_amount), 0) AS total FROM pos_purchases p WHERE COALESCE(p.status,'active') != 'cancelled' AND DATE(p.purchased_at) = ?`,
        [targetDate]
      ),
      db.query(
        `SELECT COUNT(*) AS expenses_count, COALESCE(SUM(e.amount), 0) AS total FROM pos_expenses e WHERE DATE(e.spent_at) = ?`,
        [targetDate]
      ),
      db.query(
        `SELECT COALESCE(SUM(r.refund_amount), 0) AS total FROM sales_returns r WHERE DATE(r.returned_at) = ?`,
        [targetDate]
      )
    ]);

    const s = salesRows[0] || {};
    const salesTotal = Number(s.sales_total) || 0;
    const salesCash = Number(s.sales_cash_received) || 0;
    const newDebts = Number(s.new_debts) || 0;
    const cogs = Number(s.cogs) || 0;
    const grossProfit = salesTotal - cogs;
    const expensesTotal = Number(expenseRows[0]?.total) || 0;
    const expensesCount = Number(expenseRows[0]?.expenses_count) || 0;
    const debtCollections = Number(paymentRows[0]?.total) || 0;
    const supplierPayments = Number(supplierPaymentRows[0]?.total) || 0;
    const purchasesPaid = Number(purchaseRows[0]?.total) || 0;
    const refunds = Number(returnRows[0]?.total) || 0;
    const netProfit = grossProfit - expensesTotal;
    const expectedCashDrawer = salesCash + debtCollections - expensesTotal - supplierPayments - purchasesPaid - refunds;

    res.json({
      success: true,
      data: {
        date: targetDate,
        sales_count: Number(s.sales_count) || 0,
        items_sold: Number(s.items_sold) || 0,
        sales_total: salesTotal,
        sales_cash_received: salesCash,
        new_debts: newDebts,
        cogs,
        gross_profit: grossProfit,
        expenses_total: expensesTotal,
        expenses_count: expensesCount,
        net_profit: netProfit,
        debt_collections: debtCollections,
        supplier_payments: supplierPayments,
        purchases_paid: purchasesPaid,
        refunds,
        expected_cash_drawer: expectedCashDrawer
      }
    });
  } catch (err) {
    console.error('Error generating daily closing report:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە دروستکردنی ڕاپۆرتی داخستنی ڕۆژانە' });
  }
});

router.get('/settings', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT setting_key, setting_value FROM pos_settings ORDER BY setting_key');
    res.json({ success: true, data: Object.fromEntries(rows.map(row => [row.setting_key, row.setting_value])) });
  } catch (err) {
    console.error('Error fetching POS settings:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە هێنانی ڕێکخستنەکان' });
  }
});

router.put('/settings', async (req, res) => {
  const settings = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
  const entries = Object.entries(settings).filter(([key, value]) =>
    /^[a-z][a-z0-9_]{0,99}$/i.test(key) &&
    (typeof value === 'string' || typeof value === 'boolean' || typeof value === 'number') &&
    String(value).length <= 1000
  );
  if (!entries.length) return res.status(400).json({ success: false, message: 'هیچ ڕێکخستنێکی دروست نەنێردراوە' });

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();
    for (const [key, value] of entries) {
      await connection.query(`
        INSERT INTO pos_settings (setting_key, setting_value) VALUES (?, ?)
        ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)
      `, [key, String(value)]);
    }
    await connection.commit();
    res.json({ success: true, data: Object.fromEntries(entries.map(([key, value]) => [key, String(value)])) });
  } catch (err) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Error rolling back POS settings:', rollbackError);
      }
    }
    console.error('Error saving POS settings:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە پاشەکەوتکردنی ڕێکخستنەکان' });
  } finally {
    if (connection) connection.release();
  }
});

router.get('/stocktaking/history', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT id, session_id, product_id, product_name, old_qty, new_qty, counted_qty, delta_qty,
             reason, counted_by, DATE_FORMAT(created_at, '%Y-%m-%d %H:%i') AS created_at
      FROM stocktaking_history
      ORDER BY id DESC
      LIMIT 200
    `);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Error fetching stocktaking history:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە هێنانی مێژووی جەردکردن' });
  }
});

router.post('/stocktaking/approve', async (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  const countedBy = String(req.body?.counted_by || 'Admin').trim().slice(0, 150) || 'Admin';
  const notes = req.body?.notes ? String(req.body.notes).trim().slice(0, 500) : null;

  if (!items.length || items.some(it =>
    !isPositiveInteger(it.product_id) ||
    !Number.isInteger(Number(it.counted_qty)) || Number(it.counted_qty) < 0 ||
    !Number.isInteger(Number(it.baseline_sys_qty)) || Number(it.baseline_sys_qty) < 0
  )) {
    return res.status(400).json({ success: false, message: 'داتای کاڵا ژمێردراوەکان دروست نییە' });
  }

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [sessionRes] = await connection.query(
      'INSERT INTO stocktaking_sessions (counted_by, items_counted, notes) VALUES (?, ?, ?)',
      [countedBy, items.length, notes]
    );
    const sessionId = sessionRes.insertId;
    const updatedProducts = [];

    for (const item of items) {
      const pid = Number(item.product_id);
      const countedQty = Number(item.counted_qty);
      const baselineSysQty = Number(item.baseline_sys_qty);
      const deltaQty = countedQty - baselineSysQty;
      const reason = item.reason ? String(item.reason).trim().slice(0, 500) : null;

      const [prodRows] = await connection.query(
        'SELECT id, name, quantity FROM products WHERE id = ? AND is_active = 1 FOR UPDATE',
        [pid]
      );
      if (!prodRows.length) {
        await connection.rollback();
        return res.status(404).json({ success: false, message: `کاڵا ژمارە ${pid} نەدۆزرایەوە` });
      }
      const oldQty = Number(prodRows[0].quantity) || 0;
      const newQty = oldQty + deltaQty;
      if (newQty < 0) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: `ناتوانرێت جەرد پەسەند بکرێت چونکە ستۆکی "${prodRows[0].name}" دەچێتە ژێر سفر (${newQty})`
        });
      }

      if (deltaQty !== 0) {
        await connection.query('UPDATE products SET quantity = ? WHERE id = ?', [newQty, pid]);
      }

      await connection.query(
        `INSERT INTO stocktaking_history
          (session_id, product_id, product_name, old_qty, new_qty, counted_qty, delta_qty, reason, counted_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [sessionId, pid, prodRows[0].name, oldQty, newQty, countedQty, deltaQty, reason, countedBy]
      );
      updatedProducts.push({ product_id: pid, old_qty: oldQty, new_qty: newQty, delta_qty: deltaQty });
    }

    await connection.commit();
    res.status(201).json({
      success: true,
      message: `جەردی ${items.length} کاڵا بە سەرکەوتوویی پەسەند کرا`,
      data: { session_id: sessionId, updated: updatedProducts }
    });
  } catch (err) {
    if (connection) {
      try { await connection.rollback(); } catch (e) {}
    }
    console.error('Error approving stocktaking:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە پەسەندکردنی جەردکردن' });
  } finally {
    if (connection) connection.release();
  }
});

router.get('/installments', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT id, customer_name, item_name, total_price, down_payment, paid_amount, months, monthly_amount,
             DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date, notes, created_at
      FROM installment_contracts
      ORDER BY id DESC
      LIMIT 300
    `);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Error fetching installments:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە هێنانی گرێبەستەکانی قیست' });
  }
});

router.post('/installments', async (req, res) => {
  const customerName = String(req.body?.customer_name || '').trim();
  const itemName = String(req.body?.item_name || '').trim();
  const totalPrice = Number(req.body?.total_price);
  const downPayment = Number(req.body?.down_payment || 0);
  const paidAmount = Number(req.body?.paid_amount || 0);
  const months = Number(req.body?.months || 6);
  const startDate = req.body?.start_date ? String(req.body.start_date).slice(0, 10) : null;
  const notes = req.body?.notes ? String(req.body.notes).trim().slice(0, 500) : null;

  if (!customerName || !itemName) {
    return res.status(400).json({ success: false, message: 'ناوی کڕیار و کاڵا پێویستە' });
  }
  if (!Number.isFinite(totalPrice) || totalPrice <= 0) {
    return res.status(400).json({ success: false, message: 'کۆی نرخ دەبێت لە سفر زیاتر بێت' });
  }
  if (!Number.isFinite(downPayment) || downPayment < 0 || !Number.isFinite(paidAmount) || paidAmount < 0) {
    return res.status(400).json({ success: false, message: 'پێشەکی و پارەدان نابێت سالب (نێگەتیڤ) بن' });
  }
  if (downPayment > totalPrice) {
    return res.status(400).json({ success: false, message: 'پێشەکی نابێت لە کۆی نرخ زیاتر بێت' });
  }
  if (downPayment + paidAmount > totalPrice) {
    return res.status(400).json({ success: false, message: 'کۆی پێشەکی و پارەدان نابێت لە کۆی نرخ زیاتر بێت' });
  }
  if (!Number.isInteger(months) || months < 1) {
    return res.status(400).json({ success: false, message: 'ژمارەی مانگەکان دروست نییە' });
  }

  const monthlyAmount = Math.round((totalPrice - downPayment) / months);
  const customerId = isPositiveInteger(Number(req.body?.customer_id)) ? Number(req.body.customer_id) : null;
  const productId = isPositiveInteger(Number(req.body?.product_id)) ? Number(req.body.product_id) : null;
  const saleId = isPositiveInteger(Number(req.body?.sale_id)) ? Number(req.body.sale_id) : null;

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [dups] = await connection.query(
      `SELECT id FROM installment_contracts
       WHERE customer_name = ? AND item_name = ? AND total_price = ? AND created_at >= (NOW() - INTERVAL 5 SECOND)
       LIMIT 1`,
      [customerName, itemName, totalPrice]
    );
    if (dups.length) {
      await connection.rollback();
      return res.status(409).json({ success: false, message: 'ئەم گرێبەستە تازە تۆمارکراوە (دووبارە نەبێتەوە)' });
    }

    const [result] = await connection.query(
      `INSERT INTO installment_contracts
        (customer_id, product_id, sale_id, customer_name, item_name, total_price, down_payment, paid_amount, months, monthly_amount, start_date, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [customerId, productId, saleId, customerName, itemName, totalPrice, downPayment, paidAmount, months, monthlyAmount, startDate, notes]
    );
    if (downPayment + paidAmount > 0) {
      await recordCashMovement(connection, {
        movementType: 'installment',
        direction: 'in',
        amountIqd: downPayment + paidAmount,
        customerId,
        saleId,
        installmentId: result.insertId,
        notes: `${customerName} — ${itemName}`,
        createdBy: req.user?.username || 'Admin'
      });
    }
    const [rows] = await connection.query('SELECT * FROM installment_contracts WHERE id = ?', [result.insertId]);
    await connection.commit();
    res.status(201).json({ success: true, message: 'گرێبەستی قیست تۆمارکرا', data: rows[0] });
  } catch (err) {
    if (connection) { try { await connection.rollback(); } catch (e) {} }
    console.error('Error creating installment:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە تۆمارکردنی گرێبەستی قیست' });
  } finally {
    if (connection) connection.release();
  }
});

router.get('/cash-movements', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT id, movement_type, direction, amount_iqd, amount_usd, sale_id, purchase_id, customer_id, supplier_id, installment_id, expense_id, notes, created_by, created_at
       FROM cash_movements
       ORDER BY created_at DESC, id DESC
       LIMIT 1000`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Error fetching cash movements:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە هێنانی جوڵەکانی قاسە' });
  }
});

router.post('/cash-movements', async (req, res) => {
  const direction = req.body?.direction === 'out' ? 'out' : 'in';
  const movementType = direction === 'in' ? 'deposit' : 'withdrawal';
  const amountIqd = Number(req.body?.amount_iqd || 0);
  const amountUsd = Number(req.body?.amount_usd || 0);
  const notes = req.body?.notes ? String(req.body.notes).trim().slice(0, 500) : null;

  if (!Number.isFinite(amountIqd) || amountIqd < 0 || !Number.isFinite(amountUsd) || amountUsd < 0 || (amountIqd <= 0 && amountUsd <= 0)) {
    return res.status(400).json({ success: false, message: 'بڕی پارەی دروست بنووسە (نابێت سالب یان سفر بێت)' });
  }

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    if (direction === 'out') {
      const [balRows] = await connection.query(
        `SELECT
          COALESCE(SUM(CASE WHEN direction='in' THEN amount_iqd ELSE -amount_iqd END), 0) AS bal_iqd,
          COALESCE(SUM(CASE WHEN direction='in' THEN amount_usd ELSE -amount_usd END), 0) AS bal_usd
         FROM cash_movements FOR UPDATE`
      );
      const balIqd = Number(balRows[0]?.bal_iqd || 0);
      const balUsd = Number(balRows[0]?.bal_usd || 0);
      if (amountIqd > balIqd) {
        await connection.rollback();
        return res.status(400).json({ success: false, message: `ڕاکێشانی دینار (${amountIqd.toLocaleString()}) لە باڵانسی قاسە (${balIqd.toLocaleString()}) زیاترە` });
      }
      if (amountUsd > balUsd) {
        await connection.rollback();
        return res.status(400).json({ success: false, message: `ڕاکێشانی دۆلار ($${amountUsd.toFixed(2)}) لە باڵانسی قاسە ($${balUsd.toFixed(2)}) زیاترە` });
      }
    }

    const id = await recordCashMovement(connection, {
      movementType,
      direction,
      amountIqd,
      amountUsd,
      notes: notes || (direction === 'in' ? 'داخڵکردنی کاش' : 'ڕاکێشانی کاش'),
      createdBy: req.user?.username || 'Admin'
    });
    const [rows] = await connection.query('SELECT * FROM cash_movements WHERE id = ?', [id]);
    await connection.commit();
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    if (connection) { try { await connection.rollback(); } catch (e) {} }
    console.error('Error recording cash movement:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە تۆمارکردنی جوڵەی قاسە' });
  } finally {
    if (connection) connection.release();
  }
});

router.put('/installments/:id', async (req, res) => {
  const id = Number(req.params.id);
  const customerName = String(req.body?.customer_name || '').trim();
  const itemName = String(req.body?.item_name || '').trim();
  const totalPrice = Number(req.body?.total_price);
  const downPayment = Number(req.body?.down_payment || 0);
  const paidAmount = Number(req.body?.paid_amount || 0);
  const months = Number(req.body?.months || 6);
  const startDate = req.body?.start_date ? String(req.body.start_date).slice(0, 10) : null;
  const notes = req.body?.notes ? String(req.body.notes).trim().slice(0, 500) : null;

  if (!isPositiveInteger(id) || !customerName || !itemName) {
    return res.status(400).json({ success: false, message: 'زانیاری گرێبەست دروست نییە' });
  }
  if (!Number.isFinite(totalPrice) || totalPrice <= 0) {
    return res.status(400).json({ success: false, message: 'کۆی نرخ دەبێت لە سفر زیاتر بێت' });
  }
  if (!Number.isFinite(downPayment) || downPayment < 0 || !Number.isFinite(paidAmount) || paidAmount < 0) {
    return res.status(400).json({ success: false, message: 'پێشەکی و پارەدان نابێت سالب (نێگەتیڤ) بن' });
  }
  if (downPayment > totalPrice) {
    return res.status(400).json({ success: false, message: 'پێشەکی نابێت لە کۆی نرخ زیاتر بێت' });
  }
  if (downPayment + paidAmount > totalPrice) {
    return res.status(400).json({ success: false, message: 'کۆی پێشەکی و پارەدان نابێت لە کۆی نرخ زیاتر بێت' });
  }
  if (!Number.isInteger(months) || months < 1) {
    return res.status(400).json({ success: false, message: 'ژمارەی مانگەکان دروست نییە' });
  }

  const monthlyAmount = Math.round((totalPrice - downPayment) / months);
  try {
    await db.query(
      `UPDATE installment_contracts
       SET customer_name = ?, item_name = ?, total_price = ?, down_payment = ?, paid_amount = ?,
           months = ?, monthly_amount = ?, start_date = ?, notes = ?
       WHERE id = ?`,
      [customerName, itemName, totalPrice, downPayment, paidAmount, months, monthlyAmount, startDate, notes, id]
    );
    const [rows] = await db.query('SELECT * FROM installment_contracts WHERE id = ?', [id]);
    res.json({ success: true, message: 'گرێبەستی قیست نوێکرایەوە', data: rows[0] });
  } catch (err) {
    console.error('Error updating installment:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە نوێکردنەوەی گرێبەستی قیست' });
  }
});

module.exports = router;
