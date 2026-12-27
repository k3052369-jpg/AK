const express = require('express');
const fs = require('fs');
const path = require('path');
const router = express.Router();
const pool = require('../database/connection');

const BACKUP_DIR = path.join(__dirname, '..', 'backups');
const BACKUP_TABLES = [
  'categories',
  'suppliers',
  'products',
  'product_cars',
  'sales',
  'pos_expenses',
  'customers',
  'customer_payments',
  'supplier_payments',
  'pos_purchases',
  'pos_purchase_items',
  'sales_returns',
  'pos_settings',
  'stocktaking_sessions',
  'stocktaking_history',
  'installment_contracts',
  'expiry_removals',
  'users'
];

// Tables restored in dependency-safe order (with FOREIGN_KEY_CHECKS = 0)
const RESTORABLE_TABLES = [
  'categories',
  'suppliers',
  'products',
  'product_cars',
  'customers',
  'sales',
  'pos_expenses',
  'customer_payments',
  'supplier_payments',
  'pos_purchases',
  'pos_purchase_items',
  'sales_returns',
  'pos_settings',
  'stocktaking_sessions',
  'stocktaking_history',
  'installment_contracts',
  'expiry_removals'
];

function ensureBackupDir() {
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }
}

async function buildFullBackupPayload(label = 'Manual Backup') {
  const backup = {
    system: 'Auto Part POS',
    version: '6.0.1',
    label,
    exportedAt: new Date().toISOString(),
    data: {}
  };

  for (const table of BACKUP_TABLES) {
    try {
      const [rows] = await pool.query(`SELECT * FROM ${table}`);
      backup.data[table] = rows;
    } catch (e) {
      backup.data[table] = [];
    }
  }
  return backup;
}

function summarizeBackup(backup) {
  const data = backup.data || {};
  return {
    products: Array.isArray(data.products) ? data.products.length : 0,
    product_cars: Array.isArray(data.product_cars) ? data.product_cars.length : 0,
    sales: Array.isArray(data.sales) ? data.sales.length : 0,
    categories: Array.isArray(data.categories) ? data.categories.length : 0,
    suppliers: Array.isArray(data.suppliers) ? data.suppliers.length : 0,
    customers: Array.isArray(data.customers) ? data.customers.length : 0
  };
}

function sanitizeSnapshotId(id) {
  return String(id || '').replace(/[^a-zA-Z0-9._-]/g, '');
}

async function saveServerSnapshot(label = 'Auto Snapshot') {
  ensureBackupDir();
  const backup = await buildFullBackupPayload(label);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const id = `recovery_${stamp}.json`;
  const filePath = path.join(BACKUP_DIR, id);
  fs.writeFileSync(filePath, JSON.stringify(backup, null, 2), 'utf8');

  // Keep at most 20 snapshots on disk
  const files = fs.readdirSync(BACKUP_DIR)
    .filter(f => f.endsWith('.json'))
    .sort()
    .reverse();
  for (const oldFile of files.slice(20)) {
    try {
      fs.unlinkSync(path.join(BACKUP_DIR, oldFile));
    } catch (e) {
      // Ignore cleanup error
    }
  }

  return {
    id,
    label,
    exportedAt: backup.exportedAt,
    counts: summarizeBackup(backup),
    size: fs.statSync(filePath).size
  };
}

// Export complete system backup as JSON
router.get('/export', async (req, res) => {
  try {
    const backup = await buildFullBackupPayload('Manual Export');
    const filename = `autopart_backup_${new Date().toISOString().slice(0, 10)}.json`;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(JSON.stringify(backup, null, 2));
  } catch (err) {
    console.error('Backup error:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە دروستکردنی باکئەپ: ' + err.message });
  }
});

// List available server-side recovery snapshots
router.get('/snapshots', async (req, res) => {
  try {
    ensureBackupDir();
    const files = fs.readdirSync(BACKUP_DIR)
      .filter(f => f.endsWith('.json'))
      .sort()
      .reverse();

    const snapshots = files.map(file => {
      const fullPath = path.join(BACKUP_DIR, file);
      const stat = fs.statSync(fullPath);
      try {
        const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
        return {
          id: file,
          label: parsed.label || 'Recovery Point',
          exportedAt: parsed.exportedAt || stat.mtime.toISOString(),
          counts: summarizeBackup(parsed),
          size: stat.size
        };
      } catch (e) {
        return {
          id: file,
          label: 'Recovery Point',
          exportedAt: stat.mtime.toISOString(),
          counts: {},
          size: stat.size
        };
      }
    });

    res.json({ success: true, data: snapshots });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Create a server-side recovery snapshot
router.post('/snapshots', async (req, res) => {
  try {
    const label = (req.body && req.body.label) ? String(req.body.label).slice(0, 80) : 'Manual Recovery Point';
    const snapshot = await saveServerSnapshot(label);
    res.json({ success: true, data: snapshot, message: 'خاڵی گەڕاندنەوە دروستکرا' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'هەڵە لە دروستکردنی خاڵی گەڕاندنەوە: ' + err.message });
  }
});

// Download a specific server-side recovery snapshot
router.get('/snapshots/:id', (req, res) => {
  try {
    const safeId = sanitizeSnapshotId(req.params.id);
    const fullPath = path.join(BACKUP_DIR, safeId);
    if (!safeId || !fs.existsSync(fullPath)) {
      return res.status(404).json({ success: false, message: 'فایلی گەڕاندنەوە نەدۆزرایەوە' });
    }
    res.download(fullPath, safeId);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Delete a server-side recovery snapshot
router.delete('/snapshots/:id', (req, res) => {
  try {
    const safeId = sanitizeSnapshotId(req.params.id);
    const fullPath = path.join(BACKUP_DIR, safeId);
    if (!safeId || !fs.existsSync(fullPath)) {
      return res.status(404).json({ success: false, message: 'فایلی گەڕاندنەوە نەدۆزرایەوە' });
    }
    fs.unlinkSync(fullPath);
    res.json({ success: true, message: 'خاڵی گەڕاندنەوە سڕایەوە' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Restore database from uploaded JSON payload or server snapshotId
router.post('/restore', async (req, res) => {
  let conn;
  try {
    let payload = req.body && req.body.backup ? req.body.backup : req.body;

    if (req.body && req.body.snapshotId) {
      const safeId = sanitizeSnapshotId(req.body.snapshotId);
      const fullPath = path.join(BACKUP_DIR, safeId);
      if (!safeId || !fs.existsSync(fullPath)) {
        return res.status(404).json({ success: false, message: 'خاڵی گەڕاندنەوە نەدۆزرایەوە' });
      }
      payload = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    }

    if (!payload || !payload.data || typeof payload.data !== 'object') {
      return res.status(400).json({ success: false, message: 'فایلی باکئەپ شێوازی دروست نییە' });
    }

    // Create a pre-restore safety snapshot before overwriting anything
    let safetySnapshot = null;
    try {
      safetySnapshot = await saveServerSnapshot('Pre-Restore Safety Point');
    } catch (e) {
      // Continue even if DB wasn't populated yet
    }

    const data = payload.data;
    // Normalize frontend key 'companies' -> 'suppliers' if needed
    if (!data.suppliers && Array.isArray(data.companies)) {
      data.suppliers = data.companies;
    }

    conn = await pool.getConnection();
    await conn.beginTransaction();
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');

    const restoredCounts = {};
    const warnings = [];

    const formatSqlValue = (val, colType = '') => {
      if (val === undefined || val === null || val === '') return null;
      if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(val)) {
        const d = new Date(val);
        if (!Number.isNaN(d.getTime())) {
          const pad = n => String(n).padStart(2, '0');
          const datePart = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
          if (colType.toLowerCase() === 'date') return datePart;
          return `${datePart} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
        }
      }
      return val;
    };

    for (const table of RESTORABLE_TABLES) {
      const rows = data[table];
      if (!Array.isArray(rows)) continue;

      try {
        await conn.query(`DELETE FROM ${table}`);
        if (rows.length > 0) {
          const [colsInfo] = await conn.query(`SHOW COLUMNS FROM ${table}`);
          const colTypeMap = {};
          const validCols = colsInfo.map(c => {
            colTypeMap[c.Field] = c.Type || '';
            return c.Field;
          });

          for (const row of rows) {
            const keys = Object.keys(row).filter(k => {
              if (!validCols.includes(k)) return false;
              if (k === 'id') {
                const numId = Number(row.id);
                if (!Number.isInteger(numId) || numId <= 0 || numId > 2147483647) return false;
              }
              return true;
            });
            if (keys.length === 0) continue;
            const placeholders = keys.map(() => '?').join(', ');
            const sql = `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${placeholders})`;
            const values = keys.map(k => formatSqlValue(row[k], colTypeMap[k]));
            await conn.query(sql, values);
          }
        }
        restoredCounts[table] = rows.length;
      } catch (tableErr) {
        console.warn(`Skipping table ${table} during restore:`, tableErr.message);
        warnings.push(`${table}: ${tableErr.message}`);
      }
    }

    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    await conn.commit();

    res.json({
      success: true,
      message: 'سیستەم بە سەرکەوتوویی گەڕێندرایەوە',
      restoredCounts,
      warnings,
      safetySnapshot
    });
  } catch (err) {
    if (conn) {
      try {
        await conn.query('SET FOREIGN_KEY_CHECKS = 1');
        await conn.rollback();
      } catch (e) {
        // Ignore rollback error
      }
    }
    console.error('Restore error:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە گەڕاندنەوەی داتاکان: ' + err.message });
  } finally {
    if (conn) conn.release();
  }
});

module.exports = router;
