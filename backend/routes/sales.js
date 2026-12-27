// routes/sales.js
const express = require('express');
const router = express.Router();
const db = require('../database/connection');

// ─────────────────────────────────────────────────────────────
// GET /api/sales  – list all sales with optional filters
// ─────────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const {
      search = '',
      from_date = '',
      to_date = '',
      page = 1,
      limit = 20
    } = req.query;

    let query = `
      SELECT s.id, s.product_id, s.quantity, s.unit_price, s.discount, s.total_price, s.paid_amount,
             s.customer_id,
             s.buy_price_iqd AS saved_buy_price_iqd,
             COALESCE(s.buy_price_iqd, p.buy_price_iqd, 0) AS buy_price_iqd,
             s.stock_name, s.qr_code, s.photo,
             s.sale_date, s.customer_name, s.notes,
             p.name  AS product_name,
             p.part_number,
             p.brand
      FROM sales s
      JOIN products p ON s.product_id = p.id
      WHERE 1=1
    `;
    let countQuery = `
      SELECT COUNT(*) AS total
      FROM sales s
      JOIN products p ON s.product_id = p.id
      WHERE 1=1
    `;
    const params = [];
    const countParams = [];

    if (search) {
      const clause = ` AND (p.name LIKE ? OR s.stock_name LIKE ? OR s.qr_code LIKE ? OR s.customer_name LIKE ? OR p.part_number LIKE ?)`;
      query += clause;
      countQuery += clause;
      const v = `%${search}%`;
      params.push(v, v, v, v, v);
      countParams.push(v, v, v, v, v);
    }

    if (from_date) {
      query += ` AND DATE(s.sale_date) >= ?`;
      countQuery += ` AND DATE(s.sale_date) >= ?`;
      params.push(from_date);
      countParams.push(from_date);
    }

    if (to_date) {
      query += ` AND DATE(s.sale_date) <= ?`;
      countQuery += ` AND DATE(s.sale_date) <= ?`;
      params.push(to_date);
      countParams.push(to_date);
    }

    query += ` ORDER BY s.sale_date DESC`;

    const offset = (parseInt(page) - 1) * parseInt(limit);
    query += ` LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), offset);

    const [rows]        = await db.query(query, params);
    const [countResult] = await db.query(countQuery, countParams);

    res.json({
      success: true,
      data: rows,
      pagination: {
        total:      countResult[0].total,
        page:       parseInt(page),
        limit:      parseInt(limit),
        totalPages: Math.ceil(countResult[0].total / parseInt(limit))
      }
    });
  } catch (err) {
    console.error('Error fetching sales:', err);
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا لە هێنانی فرۆشتنەکان' });
  }
});

// ─────────────────────────────────────────────────────────────
// GET /api/sales/summary  – revenue & item totals
// ─────────────────────────────────────────────────────────────
router.get('/summary', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        COUNT(*)                   AS total_orders,
        SUM(quantity)              AS total_items_sold,
        SUM(total_price)           AS total_revenue,
        SUM(paid_amount)           AS total_received,
        SUM(CASE WHEN DATE(sale_date) = CURDATE() THEN total_price ELSE 0 END) AS today_revenue,
        SUM(CASE WHEN YEARWEEK(sale_date, 1) = YEARWEEK(CURDATE(), 1) THEN total_price ELSE 0 END) AS week_revenue,
        SUM(CASE WHEN MONTH(sale_date) = MONTH(CURDATE()) AND YEAR(sale_date) = YEAR(CURDATE()) THEN total_price ELSE 0 END) AS month_revenue
      FROM sales
    `);
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    console.error('Error fetching sales summary:', err);
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا' });
  }
});

// ─────────────────────────────────────────────────────────────
// GET /api/sales/:id  – single sale record
// ─────────────────────────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT s.*, p.name AS product_name, p.part_number, p.brand
      FROM sales s
      JOIN products p ON s.product_id = p.id
      WHERE s.id = ?
    `, [req.params.id]);

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'فرۆشتن نەدۆزرایەوە' });
    }
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا' });
  }
});

// ─────────────────────────────────────────────────────────────
// POST /api/sales  – record a new sale (also deducts stock)
// ─────────────────────────────────────────────────────────────
router.post('/', async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const { product_id, stock_name, qr_code, photo, quantity, unit_price, discount, customer_id, customer_name, notes } = req.body;
    const productId = Number(product_id);
    const saleQuantity = Number(quantity);
    const saleUnitPrice = Number(unit_price);
    const saleDiscount = discount === undefined || discount === '' ? 0 : Number(discount);
    const grossTotal = saleQuantity * saleUnitPrice;
    const saleTotal = Math.max(0, grossTotal - saleDiscount);
    const salePaid = req.body.paid_amount === undefined ? saleTotal : Number(req.body.paid_amount);
    const customerId = customer_id ? Number(customer_id) : null;
    const cleanStockName = typeof stock_name === 'string' && stock_name.trim() ? stock_name.trim().slice(0, 255) : null;
    const cleanQrCode = typeof qr_code === 'string' && qr_code.trim() ? qr_code.trim().slice(0, 255) : null;
    const cleanPhoto = typeof photo === 'string' && photo.startsWith('data:image/') ? photo : null;

    if (!Number.isInteger(productId) || productId <= 0 ||
        !Number.isInteger(saleQuantity) || saleQuantity <= 0 ||
        !Number.isFinite(saleUnitPrice) || saleUnitPrice <= 0 ||
        !Number.isFinite(saleDiscount) || saleDiscount < 0 || saleDiscount > grossTotal ||
        !Number.isFinite(salePaid) || salePaid < 0 || salePaid > saleTotal ||
        (customerId !== null && (!Number.isInteger(customerId) || customerId <= 0))) {
      await conn.rollback();
      conn.release();
      return res.status(400).json({ success: false, message: 'بەرهەم، بڕ و نرخ پێویستن' });
    }

    if (customerId !== null) {
      const [customerRows] = await conn.query('SELECT id, name FROM customers WHERE id = ? FOR UPDATE', [customerId]);
      if (!customerRows.length) {
        await conn.rollback();
        conn.release();
        return res.status(404).json({ success: false, message: 'کڕیار نەدۆزرایەوە' });
      }
    }

    // Check stock
    const [productRows] = await conn.query(
      'SELECT id, name, quantity, COALESCE(buy_price_iqd, 0) AS buy_price_iqd FROM products WHERE id = ? AND is_active = 1 FOR UPDATE',
      [productId]
    );

    if (productRows.length === 0) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ success: false, message: 'بەرهەم نەدۆزرایەوە' });
    }

    const product = productRows[0];
    if (Number(product.quantity) < saleQuantity) {
      await conn.rollback();
      conn.release();
      return res.status(400).json({
        success: false,
        message: `کەمی کاڵا: تەنها ${product.quantity} دانە هەیە`
      });
    }

    const snapshotBuyPrice = Number(product.buy_price_iqd) || 0;

    // Insert sale record with buy_price_iqd snapshot
    const [result] = await conn.query(`
      INSERT INTO sales (product_id, stock_name, qr_code, photo, quantity, unit_price, buy_price_iqd, discount, customer_id, paid_amount, customer_name, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      productId,
      cleanStockName || product.name,
      cleanQrCode,
      cleanPhoto,
      saleQuantity,
      saleUnitPrice,
      snapshotBuyPrice,
      saleDiscount,
      customerId,
      salePaid,
      customer_name || null,
      notes || null
    ]);

    // Deduct stock
    await conn.query(
      'UPDATE products SET quantity = quantity - ? WHERE id = ?',
      [saleQuantity, productId]
    );

    await conn.commit();
    conn.release();

    // Return full sale record
    const [newSale] = await db.query(`
      SELECT s.*, p.name AS product_name, p.part_number, p.brand
      FROM sales s
      JOIN products p ON s.product_id = p.id
      WHERE s.id = ?
    `, [result.insertId]);

    res.status(201).json({ success: true, message: 'فرۆشتن تۆمارکرا', data: newSale[0] });
  } catch (err) {
    await conn.rollback();
    conn.release();
    console.error('Error recording sale:', err);
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا لە تۆمارکردنی فرۆشتن' });
  }
});

// ─────────────────────────────────────────────────────────────
// PUT /api/sales/:id  – update notes / customer name only
// ─────────────────────────────────────────────────────────────
router.put('/:id', async (req, res) => {
  try {
    const { customer_name, notes } = req.body;
    await db.query(
      'UPDATE sales SET customer_name = ?, notes = ? WHERE id = ?',
      [customer_name || null, notes || null, req.params.id]
    );
    const [updated] = await db.query(`
      SELECT s.*, p.name AS product_name FROM sales s JOIN products p ON s.product_id = p.id WHERE s.id = ?
    `, [req.params.id]);
    res.json({ success: true, message: 'فرۆشتن نوێکرایەوە', data: updated[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا' });
  }
});

// ─────────────────────────────────────────────────────────────
// DELETE /api/sales/:id  – delete a sale & restore stock
// ─────────────────────────────────────────────────────────────
router.delete('/:id', async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [saleRows] = await conn.query('SELECT * FROM sales WHERE id = ? FOR UPDATE', [req.params.id]);
    if (saleRows.length === 0) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ success: false, message: 'فرۆشتن نەدۆزرایەوە' });
    }

    const sale = saleRows[0];

    const [returns] = await conn.query(
      'SELECT COALESCE(SUM(quantity), 0) AS quantity FROM sales_returns WHERE sale_id = ?',
      [sale.id]
    );
    const remainingQuantity = Math.max(0, Number(sale.quantity) - Number(returns[0].quantity));

    // Restore only the quantity that has not already been returned.
    await conn.query(
      'UPDATE products SET quantity = quantity + ? WHERE id = ?',
      [remainingQuantity, sale.product_id]
    );

    await conn.query('DELETE FROM sales WHERE id = ?', [req.params.id]);
    await conn.commit();
    conn.release();

    res.json({ success: true, message: 'فرۆشتن سڕایەوە و کەمی کاڵا گەڕایەوە' });
  } catch (err) {
    await conn.rollback();
    conn.release();
    console.error('Error deleting sale:', err);
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا لە سڕینەوەی فرۆشتن' });
  }
});

module.exports = router;
