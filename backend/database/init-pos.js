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

async function ensureForeignKey(connection, table, constraintName, column, refTable, refColumn = 'id', onDelete = 'RESTRICT') {
  try {
    const [existing] = await connection.query(
      `SELECT COUNT(*) AS count FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ? AND REFERENCED_TABLE_NAME = ?`,
      [table, column, refTable]
    );
    if (Number(existing[0].count) > 0) return false;

    const [idx] = await connection.query(
      `SELECT COUNT(*) AS count FROM INFORMATION_SCHEMA.STATISTICS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [table, column]
    );
    if (!Number(idx[0].count)) {
      await connection.query(`ALTER TABLE \`${table}\` ADD INDEX \`idx_${table}_${column}\` (\`${column}\`)`);
    }

    await connection.query(
      `ALTER TABLE \`${table}\` ADD CONSTRAINT \`${constraintName}\` FOREIGN KEY (\`${column}\`) REFERENCES \`${refTable}\`(\`${refColumn}\`) ON DELETE ${onDelete} ON UPDATE CASCADE`
    );
    return true;
  } catch (err) {
    console.warn(`⚠️ FK ${constraintName} (${table}.${column} -> ${refTable}.${refColumn}) skipped:`, err.message);
    return false;
  }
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

    await connection.query(`
      CREATE TABLE IF NOT EXISTS custom_sections (
        id INT AUTO_INCREMENT PRIMARY KEY,
        section_key VARCHAR(100) NOT NULL UNIQUE,
        is_builtin TINYINT(1) NOT NULL DEFAULT 0,
        name VARCHAR(150) NOT NULL,
        group_key VARCHAR(50) NOT NULL DEFAULT 'custom',
        icon VARCHAR(80) NOT NULL DEFAULT 'layers',
        color VARCHAR(30) NOT NULL DEFAULT 'blue',
        sort_order INT NOT NULL DEFAULT 100,
        is_visible TINYINT(1) NOT NULL DEFAULT 1,
        is_archived TINYINT(1) NOT NULL DEFAULT 0,
        archived_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_custom_sections_order (sort_order)
      ) ENGINE=InnoDB
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS custom_fields (
        id INT AUTO_INCREMENT PRIMARY KEY,
        section_id INT NOT NULL,
        field_key VARCHAR(100) NOT NULL,
        label VARCHAR(150) NOT NULL,
        field_type ENUM('text','number','money_iqd','money_usd','date','dropdown','checkbox','photo','link_product','link_customer','link_company') NOT NULL DEFAULT 'text',
        options_json TEXT NULL,
        is_required TINYINT(1) NOT NULL DEFAULT 0,
        sort_order INT NOT NULL DEFAULT 0,
        is_archived TINYINT(1) NOT NULL DEFAULT 0,
        archived_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (section_id) REFERENCES custom_sections(id) ON DELETE CASCADE,
        UNIQUE KEY uq_custom_field_key (section_id, field_key),
        INDEX idx_custom_fields_order (section_id, sort_order)
      ) ENGINE=InnoDB
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS custom_records (
        id INT AUTO_INCREMENT PRIMARY KEY,
        section_id INT NOT NULL,
        data_json LONGTEXT NOT NULL,
        created_by VARCHAR(150) NOT NULL DEFAULT 'Admin',
        is_archived TINYINT(1) NOT NULL DEFAULT 0,
        archived_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (section_id) REFERENCES custom_sections(id) ON DELETE CASCADE,
        INDEX idx_custom_records_section (section_id, is_archived, created_at)
      ) ENGINE=InnoDB
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS custom_section_permissions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        section_id INT NOT NULL,
        can_view TINYINT(1) NOT NULL DEFAULT 1,
        can_edit TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (section_id) REFERENCES custom_sections(id) ON DELETE CASCADE,
        UNIQUE KEY uq_custom_sec_perm (user_id, section_id)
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
    await ensureColumn(connection, 'sales_returns', 'product_id', 'INT NULL');
    await ensureColumn(connection, 'installment_contracts', 'customer_id', 'INT NULL');
    await ensureColumn(connection, 'installment_contracts', 'product_id', 'INT NULL');
    await ensureColumn(connection, 'installment_contracts', 'sale_id', 'INT NULL');

    await connection.query(`
      CREATE TABLE IF NOT EXISTS cash_movements (
        id INT AUTO_INCREMENT PRIMARY KEY,
        movement_type ENUM('sale','customer_payment','installment','deposit','withdrawal','expense','purchase','supplier_payment','refund') NOT NULL,
        direction ENUM('in','out') NOT NULL,
        amount_iqd DECIMAL(15,2) NOT NULL DEFAULT 0,
        amount_usd DECIMAL(15,2) NOT NULL DEFAULT 0,
        sale_id INT NULL,
        purchase_id INT NULL,
        customer_id INT NULL,
        supplier_id INT NULL,
        installment_id INT NULL,
        expense_id INT NULL,
        notes VARCHAR(500) NULL,
        created_by VARCHAR(150) NOT NULL DEFAULT 'Admin',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE SET NULL ON UPDATE CASCADE,
        FOREIGN KEY (purchase_id) REFERENCES pos_purchases(id) ON DELETE SET NULL ON UPDATE CASCADE,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL ON UPDATE CASCADE,
        FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL ON UPDATE CASCADE,
        FOREIGN KEY (installment_id) REFERENCES installment_contracts(id) ON DELETE SET NULL ON UPDATE CASCADE,
        FOREIGN KEY (expense_id) REFERENCES pos_expenses(id) ON DELETE SET NULL ON UPDATE CASCADE,
        INDEX idx_cash_movements_date (created_at),
        INDEX idx_cash_movements_type (movement_type)
      ) ENGINE=InnoDB
    `);

    await ensureForeignKey(connection, 'pos_purchases', 'fk_pos_purchases_supplier', 'supplier_id', 'suppliers', 'id', 'RESTRICT');
    await ensureForeignKey(connection, 'sales', 'fk_sales_customer', 'customer_id', 'customers', 'id', 'SET NULL');
    await ensureForeignKey(connection, 'sales_returns', 'fk_sales_returns_product', 'product_id', 'products', 'id', 'SET NULL');
    await ensureForeignKey(connection, 'supplier_payments', 'fk_supplier_payments_purchase', 'purchase_id', 'pos_purchases', 'id', 'SET NULL');
    await ensureForeignKey(connection, 'installment_contracts', 'fk_inst_customer', 'customer_id', 'customers', 'id', 'SET NULL');
    await ensureForeignKey(connection, 'installment_contracts', 'fk_inst_product', 'product_id', 'products', 'id', 'SET NULL');
    await ensureForeignKey(connection, 'installment_contracts', 'fk_inst_sale', 'sale_id', 'sales', 'id', 'SET NULL');
    await ensureForeignKey(connection, 'stocktaking_history', 'fk_stocktaking_product', 'product_id', 'products', 'id', 'RESTRICT');
    await ensureForeignKey(connection, 'expiry_removals', 'fk_expiry_removals_product', 'product_id', 'products', 'id', 'RESTRICT');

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
