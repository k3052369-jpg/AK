const db = require('./connection');

async function ensureColumn(connection, table, column, definition) {
  const [rows] = await connection.query(
    `SELECT COUNT(*) AS count FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column]
  );
  if (!Number(rows[0].count)) {
    await connection.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    return true;
  }
  return false;
}

async function initPosTables() {
  let connection;
  try {
    connection = await db.getConnection();
    await connection.query(`
      CREATE TABLE IF NOT EXISTS customers (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(150) NOT NULL,
        phone VARCHAR(50),
        address TEXT,
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB
    `);
    await connection.query(`
      CREATE TABLE IF NOT EXISTS pos_purchases (
        id INT AUTO_INCREMENT PRIMARY KEY,
        supplier_id INT NULL,
        total_amount DECIMAL(15,2) NOT NULL,
        paid_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
        notes TEXT,
        purchased_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_pos_purchases_supplier (supplier_id),
        INDEX idx_pos_purchases_date (purchased_at)
      ) ENGINE=InnoDB
    `);
    await connection.query(`
      CREATE TABLE IF NOT EXISTS pos_purchase_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        purchase_id INT NOT NULL,
        product_id INT NOT NULL,
        quantity INT NOT NULL,
        unit_cost DECIMAL(15,2) NOT NULL,
        total_cost DECIMAL(15,2) NOT NULL,
        FOREIGN KEY (purchase_id) REFERENCES pos_purchases(id) ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT,
        INDEX idx_pos_purchase_items_product (product_id)
      ) ENGINE=InnoDB
    `);
    await connection.query(`
      CREATE TABLE IF NOT EXISTS pos_expenses (
        id INT AUTO_INCREMENT PRIMARY KEY,
        category VARCHAR(100) NOT NULL,
        description VARCHAR(255) NOT NULL,
        amount DECIMAL(15,2) NOT NULL,
        notes TEXT,
        spent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_pos_expenses_date (spent_at)
      ) ENGINE=InnoDB
    `);
    await connection.query(`
      CREATE TABLE IF NOT EXISTS customer_payments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        customer_id INT NOT NULL,
        amount DECIMAL(15,2) NOT NULL,
        notes TEXT,
        paid_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT,
        INDEX idx_customer_payments_date (paid_at)
      ) ENGINE=InnoDB
    `);
    await connection.query(`
      CREATE TABLE IF NOT EXISTS supplier_payments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        supplier_id INT NOT NULL,
        amount DECIMAL(15,2) NOT NULL,
        notes TEXT,
        paid_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE RESTRICT,
        INDEX idx_supplier_payments_date (paid_at)
      ) ENGINE=InnoDB
    `);
    await connection.query(`
      CREATE TABLE IF NOT EXISTS sales_returns (
        id INT AUTO_INCREMENT PRIMARY KEY,
        sale_id INT NOT NULL,
        quantity INT NOT NULL,
        refund_amount DECIMAL(15,2) NOT NULL,
        notes TEXT,
        returned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
        INDEX idx_sales_returns_date (returned_at)
      ) ENGINE=InnoDB
    `);
    await connection.query(`
      CREATE TABLE IF NOT EXISTS pos_settings (
        setting_key VARCHAR(100) PRIMARY KEY,
        setting_value TEXT NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB
    `);
    await connection.query(`
      CREATE TABLE IF NOT EXISTS product_cars (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_id INT NOT NULL,
        make VARCHAR(100) NOT NULL,
        model VARCHAR(100) DEFAULT '',
        year_from SMALLINT NULL,
        year_to SMALLINT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
        INDEX idx_product_cars_product (product_id),
        INDEX idx_product_cars_fit (make, model, year_from, year_to)
      ) ENGINE=InnoDB
    `);
    await connection.query(`
      CREATE TABLE IF NOT EXISTS stocktaking_sessions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        counted_by VARCHAR(150) NOT NULL DEFAULT 'Admin',
        items_counted INT NOT NULL DEFAULT 0,
        notes VARCHAR(500) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB
    `);
    await connection.query(`
      CREATE TABLE IF NOT EXISTS stocktaking_history (
        id INT AUTO_INCREMENT PRIMARY KEY,
        session_id INT NOT NULL,
        product_id INT NOT NULL,
        product_name VARCHAR(255) NOT NULL,
        old_qty INT NOT NULL,
        new_qty INT NOT NULL,
        counted_qty INT NOT NULL,
        delta_qty INT NOT NULL,
        reason VARCHAR(500) NULL,
        counted_by VARCHAR(150) NOT NULL DEFAULT 'Admin',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (session_id) REFERENCES stocktaking_sessions(id) ON DELETE CASCADE,
        INDEX idx_stocktaking_history_product (product_id),
        INDEX idx_stocktaking_history_date (created_at)
      ) ENGINE=InnoDB
    `);
    await connection.query(`
      CREATE TABLE IF NOT EXISTS installment_contracts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        customer_name VARCHAR(150) NOT NULL,
        item_name VARCHAR(255) NOT NULL,
        total_price DECIMAL(15,2) NOT NULL,
        down_payment DECIMAL(15,2) NOT NULL DEFAULT 0,
        paid_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
        months INT NOT NULL DEFAULT 6,
        monthly_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
        start_date DATE NULL,
        notes VARCHAR(500) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB
    `);
    await connection.query(`
      CREATE TABLE IF NOT EXISTS expiry_removals (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_id INT NOT NULL,
        product_name VARCHAR(255) NOT NULL,
        quantity INT NOT NULL,
        expiry_date DATE NULL,
        reason VARCHAR(500) NULL,
        removed_by VARCHAR(150) NOT NULL DEFAULT 'Admin',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_expiry_removals_product (product_id),
        INDEX idx_expiry_removals_date (created_at)
      ) ENGINE=InnoDB
    `);

    await ensureColumn(connection, 'sales', 'customer_id', 'INT NULL');
    const addedPaidAmount = await ensureColumn(connection, 'sales', 'paid_amount', 'DECIMAL(15,2) NOT NULL DEFAULT 0');
    await ensureColumn(connection, 'products', 'brand', 'VARCHAR(150) NULL');
    await ensureColumn(connection, 'products', 'expiry_date', 'DATE NULL');
    await ensureColumn(connection, 'products', 'photo', 'LONGTEXT NULL');
    await ensureColumn(connection, 'products', 'sell_price_wholesale_iqd', 'DECIMAL(15,2) DEFAULT 0.00');
    await ensureColumn(connection, 'products', 'sell_price_wholesale_usd', 'DECIMAL(15,2) DEFAULT 0.00');
    await ensureColumn(connection, 'products', 'sell_price_special_iqd', 'DECIMAL(15,2) DEFAULT 0.00');
    await ensureColumn(connection, 'products', 'sell_price_special_usd', 'DECIMAL(15,2) DEFAULT 0.00');
    await ensureColumn(connection, 'suppliers', 'opening_balance_iqd', 'DECIMAL(15,2) DEFAULT 0.00');
    await ensureColumn(connection, 'suppliers', 'opening_balance_usd', 'DECIMAL(15,2) NOT NULL DEFAULT 0.00');
    await ensureColumn(connection, 'suppliers', 'opening_balance_date', 'DATE NULL');
    await ensureColumn(connection, 'suppliers', 'opening_balance_note', 'VARCHAR(500) NULL');
    await ensureColumn(connection, 'suppliers', 'opening_balance_rate', 'DECIMAL(15,2) NOT NULL DEFAULT 150000');
    await ensureColumn(connection, 'suppliers', 'is_active', 'TINYINT(1) NOT NULL DEFAULT 1');
    await ensureColumn(connection, 'pos_purchases', 'photo_path', 'VARCHAR(500) NULL');
    await ensureColumn(connection, 'pos_purchases', 'exchange_rate', 'DECIMAL(15,2) NOT NULL DEFAULT 150000');
    await ensureColumn(connection, 'pos_purchases', 'discount', 'DECIMAL(15,2) NOT NULL DEFAULT 0');
    await ensureColumn(connection, 'pos_purchases', 'extra_fee', 'DECIMAL(15,2) NOT NULL DEFAULT 0');
    await ensureColumn(connection, 'pos_purchases', 'status', "VARCHAR(20) NOT NULL DEFAULT 'active'");
    await ensureColumn(connection, 'pos_purchases', 'cancelled_at', 'TIMESTAMP NULL');
    await ensureColumn(connection, 'supplier_payments', 'purchase_id', 'INT NULL');
    await ensureColumn(connection, 'pos_purchase_items', 'expiry_date', 'DATE NULL');
    if (addedPaidAmount) {
      await connection.query('UPDATE sales SET paid_amount = total_price');
    }
    console.log('✅ POS tables ensured');
  } catch (err) {
    console.warn('⚠️ Could not initialize POS tables:', err.message);
  } finally {
    if (connection) connection.release();
  }
}

module.exports = initPosTables;
