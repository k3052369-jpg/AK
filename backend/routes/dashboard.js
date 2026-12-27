const express = require('express');
const router = express.Router();
const db = require('../database/connection');

// Dashboard stats
router.get('/stats', async (req, res) => {
  try {
    const [totalProducts] = await db.query('SELECT COUNT(*) as count FROM products WHERE is_active = 1');
    const [totalCategories] = await db.query('SELECT COUNT(*) as count FROM categories');
    const [totalQuantity] = await db.query('SELECT SUM(quantity) as total FROM products WHERE is_active = 1');
    const [lowStock] = await db.query('SELECT COUNT(*) as count FROM products WHERE quantity <= min_stock AND quantity > 0 AND is_active = 1');
    const [outOfStock] = await db.query('SELECT COUNT(*) as count FROM products WHERE quantity = 0 AND is_active = 1');
    const [totalValueIQD] = await db.query('SELECT SUM(quantity * sell_price_iqd) as total FROM products WHERE is_active = 1');
    const [totalValueUSD] = await db.query('SELECT SUM(quantity * sell_price_usd) as total FROM products WHERE is_active = 1');

    const lowStockCount = lowStock[0].count;
    const outOfStockCount = outOfStock[0].count;

    res.json({
      success: true,
      data: {
        totalProducts: totalProducts[0].count,
        totalCategories: totalCategories[0].count,
        totalQuantity: totalQuantity[0].total || 0,
        lowStock: lowStockCount,
        outOfStock: outOfStockCount,
        totalAlerts: lowStockCount + outOfStockCount,
        totalValueIQD: totalValueIQD[0].total || 0,
        totalValueUSD: totalValueUSD[0].total || 0
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا' });
  }
});

// Get products that are low in stock or out of stock for report
router.get('/stock-alerts', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT p.*, c.name AS category_name,
        COALESCE(lp.supplier_id, p.supplier_id) AS last_supplier_id,
        COALESCE(ls.name, ps.name, '') AS last_supplier_name,
        COALESCE(ls.phone, ps.phone, '') AS last_supplier_phone,
        COALESCE(lp.unit_cost, p.buy_price_iqd, 0) AS last_buy_price
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN suppliers ps ON ps.id = p.supplier_id
      LEFT JOIN (
        SELECT pi.product_id, pi.unit_cost, pp.supplier_id
        FROM pos_purchase_items pi
        JOIN pos_purchases pp ON pp.id = pi.purchase_id
        WHERE COALESCE(pp.status, 'active') != 'cancelled'
          AND pi.id = (
            SELECT pi2.id
            FROM pos_purchase_items pi2
            JOIN pos_purchases pp2 ON pp2.id = pi2.purchase_id
            WHERE pi2.product_id = pi.product_id
              AND COALESCE(pp2.status, 'active') != 'cancelled'
            ORDER BY pp2.purchased_at DESC, pi2.id DESC
            LIMIT 1
          )
      ) lp ON lp.product_id = p.id
      LEFT JOIN suppliers ls ON ls.id = lp.supplier_id
      WHERE p.is_active = 1 AND p.quantity <= p.min_stock
      ORDER BY p.quantity ASC, p.name ASC
    `);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Error fetching stock alerts:', err);
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا لە هێنانی ڕاپۆرتی ئاگادارییەکان' });
  }
});

module.exports = router;
