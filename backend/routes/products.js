const express = require('express');
const router = express.Router();
const db = require('../database/connection');

async function attachCarsToProducts(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return rows;
  const ids = rows.map(r => r.id).filter(Boolean);
  if (ids.length === 0) return rows;
  try {
    const placeholders = ids.map(() => '?').join(',');
    const [carRows] = await db.query(
      `SELECT id, product_id, make, model, year_from, year_to
       FROM product_cars
       WHERE product_id IN (${placeholders})
       ORDER BY make ASC, model ASC, year_from ASC`,
      ids
    );
    const byProduct = {};
    carRows.forEach(c => {
      if (!byProduct[c.product_id]) byProduct[c.product_id] = [];
      byProduct[c.product_id].push({
        id: c.id,
        make: c.make,
        model: c.model || '',
        year_from: c.year_from !== null ? Number(c.year_from) : null,
        year_to: c.year_to !== null ? Number(c.year_to) : null
      });
    });
    rows.forEach(r => { r.cars = byProduct[r.id] || []; });
  } catch (err) {
    rows.forEach(r => { if (!Array.isArray(r.cars)) r.cars = []; });
  }
  return rows;
}

async function syncProductCars(productId, cars) {
  if (!Array.isArray(cars)) return;
  const cleanCars = cars
    .map(c => {
      const make = String(c?.make || '').trim();
      const model = String(c?.model || '').trim();
      const yf = c?.year_from !== undefined && c?.year_from !== null && String(c.year_from).trim() !== ''
        ? parseInt(c.year_from, 10) : null;
      const yt = c?.year_to !== undefined && c?.year_to !== null && String(c.year_to).trim() !== ''
        ? parseInt(c.year_to, 10) : null;
      return {
        make,
        model,
        year_from: Number.isInteger(yf) ? yf : null,
        year_to: Number.isInteger(yt) ? yt : null
      };
    })
    .filter(c => c.make.length > 0 || c.model.length > 0);

  await db.query('DELETE FROM product_cars WHERE product_id = ?', [productId]);
  if (cleanCars.length === 0) return;

  const placeholders = cleanCars.map(() => '(?, ?, ?, ?, ?)').join(', ');
  const values = [];
  cleanCars.forEach(c => {
    values.push(productId, c.make || c.model, c.model, c.year_from, c.year_to);
  });
  await db.query(
    `INSERT INTO product_cars (product_id, make, model, year_from, year_to) VALUES ${placeholders}`,
    values
  );
}

// Get all products with filtering, searching, and pagination
router.get('/', async (req, res) => {
  try {
    const {
      search = '',
      category_id = '',
      brand = '',
      car_make = '',
      car_model = '',
      car_year = '',
      min_price = '',
      max_price = '',
      stock_status = '',
      sort_by = 'created_at',
      sort_order = 'DESC',
      page = 1,
      limit = 20
    } = req.query;

    let query = `
      SELECT p.*, c.name as category_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.is_active = 1
    `;
    let countQuery = `
      SELECT COUNT(*) as total
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.is_active = 1
    `;
    const params = [];
    const countParams = [];

    // Search filter
    if (search) {
      const searchClause = ` AND (p.name LIKE ? OR p.part_number LIKE ? OR p.barcode LIKE ? OR p.brand LIKE ? OR p.model LIKE ? OR EXISTS (SELECT 1 FROM product_cars pc WHERE pc.product_id = p.id AND (pc.make LIKE ? OR pc.model LIKE ?)))`;
      query += searchClause;
      countQuery += searchClause;
      const searchParam = `%${search}%`;
      params.push(searchParam, searchParam, searchParam, searchParam, searchParam, searchParam, searchParam);
      countParams.push(searchParam, searchParam, searchParam, searchParam, searchParam, searchParam, searchParam);
    }

    // Car-fit filter (make / model / year)
    const cleanMake = String(car_make || '').trim();
    const cleanModel = String(car_model || '').trim();
    const parsedYear = parseInt(car_year, 10);
    const hasYear = Number.isInteger(parsedYear) && parsedYear >= 1950 && parsedYear <= 2100;

    if (cleanMake || cleanModel || hasYear) {
      const carConds = ['pc.product_id = p.id'];
      const carParams = [];
      if (cleanMake) {
        carConds.push('pc.make LIKE ?');
        carParams.push(`%${cleanMake}%`);
      }
      if (cleanModel) {
        carConds.push('pc.model LIKE ?');
        carParams.push(`%${cleanModel}%`);
      }
      if (hasYear) {
        carConds.push('(pc.year_from IS NULL OR pc.year_from <= ?)');
        carConds.push('(pc.year_to IS NULL OR pc.year_to >= ?)');
        carParams.push(parsedYear, parsedYear);
      }
      const carClause = ` AND EXISTS (SELECT 1 FROM product_cars pc WHERE ${carConds.join(' AND ')})`;
      query += carClause;
      countQuery += carClause;
      params.push(...carParams);
      countParams.push(...carParams);
    }

    // Category filter
    if (category_id) {
      query += ` AND p.category_id = ?`;
      countQuery += ` AND p.category_id = ?`;
      params.push(category_id);
      countParams.push(category_id);
    }

    // Brand filter
    if (brand) {
      query += ` AND p.brand = ?`;
      countQuery += ` AND p.brand = ?`;
      params.push(brand);
      countParams.push(brand);
    }

    // Price range filter (IQD)
    if (min_price) {
      query += ` AND p.sell_price_iqd >= ?`;
      countQuery += ` AND p.sell_price_iqd >= ?`;
      params.push(min_price);
      countParams.push(min_price);
    }
    if (max_price) {
      query += ` AND p.sell_price_iqd <= ?`;
      countQuery += ` AND p.sell_price_iqd <= ?`;
      params.push(max_price);
      countParams.push(max_price);
    }

    // Stock status filter
    if (stock_status === 'in_stock') {
      query += ` AND p.quantity > p.min_stock`;
      countQuery += ` AND p.quantity > p.min_stock`;
    } else if (stock_status === 'low_stock') {
      query += ` AND p.quantity > 0 AND p.quantity <= p.min_stock`;
      countQuery += ` AND p.quantity > 0 AND p.quantity <= p.min_stock`;
    } else if (stock_status === 'out_of_stock') {
      query += ` AND p.quantity = 0`;
      countQuery += ` AND p.quantity = 0`;
    }

    // Sorting
    const allowedSorts = ['name', 'sell_price_iqd', 'sell_price_usd', 'quantity', 'created_at', 'brand', 'part_number'];
    const sortField = allowedSorts.includes(sort_by) ? `p.${sort_by}` : 'p.created_at';
    const sortDir = sort_order.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    query += ` ORDER BY ${sortField} ${sortDir}`;

    // Pagination
    const offset = (parseInt(page) - 1) * parseInt(limit);
    query += ` LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), offset);

    const [rows] = await db.query(query, params);
    await attachCarsToProducts(rows);
    const [countResult] = await db.query(countQuery, countParams);
    const total = countResult[0].total;

    res.json({
      success: true,
      data: rows,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (err) {
    console.error('Error fetching products:', err);
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا لە هێنانی بەرهەمەکان' });
  }
});

// Get single product
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT p.*, c.name as category_name
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE p.id = ?`,
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'بەرهەم نەدۆزرایەوە' });
    }
    await attachCarsToProducts(rows);
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا' });
  }
});

// Add new product
router.post('/', async (req, res) => {
  try {
    const {
      name, category_id, brand, model, part_number, barcode,
      quantity, buy_price_iqd, sell_price_iqd, buy_price_usd, sell_price_usd,
      sell_price_wholesale_iqd, sell_price_wholesale_usd,
      sell_price_special_iqd, sell_price_special_usd,
      min_stock, location, expiry_date, description, photo, cars
    } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: 'ناوی بەرهەم پێویستە' });
    }

    const [result] = await db.query(
      `INSERT INTO products (name, category_id, brand, model, part_number, barcode,
        quantity, buy_price_iqd, sell_price_iqd, buy_price_usd, sell_price_usd,
        sell_price_wholesale_iqd, sell_price_wholesale_usd,
        sell_price_special_iqd, sell_price_special_usd,
        min_stock, location, expiry_date, description, photo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, category_id || null, brand, model, part_number, barcode,
       quantity || 0, buy_price_iqd || 0, sell_price_iqd || 0,
       buy_price_usd || 0, sell_price_usd || 0,
       sell_price_wholesale_iqd || 0, sell_price_wholesale_usd || 0,
       sell_price_special_iqd || 0, sell_price_special_usd || 0,
       min_stock || 5, location, expiry_date || null, description, photo || null]
    );

    if (Array.isArray(cars)) {
      await syncProductCars(result.insertId, cars);
    }

    const [newProduct] = await db.query(
      `SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.id = ?`,
      [result.insertId]
    );
    await attachCarsToProducts(newProduct);

    res.status(201).json({ success: true, message: 'بەرهەم زیادکرا بە سەرکەوتوویی', data: newProduct[0] });
  } catch (err) {
    console.error('Error adding product:', err);
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا لە زیادکردنی بەرهەم' });
  }
});

// Update product
router.put('/:id', async (req, res) => {
  try {
    const {
      name, category_id, brand, model, part_number, barcode,
      quantity, buy_price_iqd, sell_price_iqd, buy_price_usd, sell_price_usd,
      sell_price_wholesale_iqd, sell_price_wholesale_usd,
      sell_price_special_iqd, sell_price_special_usd,
      min_stock, location, expiry_date, description, photo, cars
    } = req.body;

    await db.query(
      `UPDATE products SET
        name = ?, category_id = ?, brand = ?, model = ?, part_number = ?, barcode = ?,
        quantity = ?, buy_price_iqd = ?, sell_price_iqd = ?, buy_price_usd = ?, sell_price_usd = ?,
        sell_price_wholesale_iqd = ?, sell_price_wholesale_usd = ?,
        sell_price_special_iqd = ?, sell_price_special_usd = ?,
        min_stock = ?, location = ?, expiry_date = ?, description = ?, photo = ?
       WHERE id = ?`,
      [name, category_id || null, brand, model, part_number, barcode,
       quantity || 0, buy_price_iqd || 0, sell_price_iqd || 0,
       buy_price_usd || 0, sell_price_usd || 0,
       sell_price_wholesale_iqd || 0, sell_price_wholesale_usd || 0,
       sell_price_special_iqd || 0, sell_price_special_usd || 0,
       min_stock || 5, location, expiry_date || null, description, photo || null, req.params.id]
    );

    if (Array.isArray(cars)) {
      await syncProductCars(req.params.id, cars);
    }

    const [updated] = await db.query(
      `SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.id = ?`,
      [req.params.id]
    );
    await attachCarsToProducts(updated);

    res.json({ success: true, message: 'بەرهەم نوێکرایەوە', data: updated[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا لە نوێکردنەوەی بەرهەم' });
  }
});

// Delete product (soft delete)
router.delete('/:id', async (req, res) => {
  try {
    await db.query('UPDATE products SET is_active = 0 WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'بەرهەم سڕایەوە' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا لە سڕینەوەی بەرهەم' });
  }
});

// Get all brands (for filter dropdown)
router.get('/meta/brands', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT DISTINCT brand FROM products WHERE brand IS NOT NULL AND brand != "" AND is_active = 1 ORDER BY brand');
    res.json({ success: true, data: rows.map(r => r.brand) });
  } catch (err) {
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا' });
  }
});

// Get distinct car makes and models (for autocomplete)
router.get('/meta/cars', async (req, res) => {
  try {
    const [makeRows] = await db.query('SELECT DISTINCT make FROM product_cars WHERE make IS NOT NULL AND make != "" ORDER BY make');
    const [modelRows] = await db.query('SELECT DISTINCT model FROM product_cars WHERE model IS NOT NULL AND model != "" ORDER BY model');
    res.json({
      success: true,
      data: {
        makes: makeRows.map(r => r.make),
        models: modelRows.map(r => r.model)
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'هەڵەیەک ڕوویدا' });
  }
});

module.exports = router;
