const pool = require('../database/connection');

/**
 * Initialize the `sales` table if it does not exist.
 * This script is called from server startup (you can import it in server.js
 * or run it manually).
 */
async function ensureColumn(connection, tableName, columnName, columnDefinition) {
  const [cols] = await connection.query(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [tableName, columnName]
  );
  if (cols.length === 0) {
    await connection.query(`ALTER TABLE \`${tableName}\` ADD COLUMN \`${columnName}\` ${columnDefinition}`);
  }
}

async function initSalesTable() {
  try {
    const connection = await pool.getConnection();
    await connection.query(`
      CREATE TABLE IF NOT EXISTS sales (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_id INT NOT NULL,
        stock_name VARCHAR(255) NULL,
        qr_code VARCHAR(255) NULL,
        photo LONGTEXT NULL,
        quantity INT NOT NULL,
        unit_price DECIMAL(10,2) NOT NULL,
        discount DECIMAL(10,2) NOT NULL DEFAULT 0,
        total_price DECIMAL(10,2) AS (GREATEST(0, (quantity * unit_price) - discount)) STORED,
        sale_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        customer_name VARCHAR(100),
        notes TEXT,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT ON UPDATE CASCADE
      ) ENGINE=InnoDB;
    `);
    await ensureColumn(connection, 'sales', 'stock_name', 'VARCHAR(255) NULL');
    await ensureColumn(connection, 'sales', 'qr_code', 'VARCHAR(255) NULL');
    await ensureColumn(connection, 'sales', 'photo', 'LONGTEXT NULL');
    await ensureColumn(connection, 'sales', 'discount', 'DECIMAL(10,2) NOT NULL DEFAULT 0');
    await ensureColumn(connection, 'sales', 'buy_price_iqd', 'DECIMAL(15,2) NULL');
    await connection.query(`
      ALTER TABLE sales
      MODIFY COLUMN total_price DECIMAL(10,2) AS (GREATEST(0, (quantity * unit_price) - discount)) STORED
    `);
    connection.release();
    console.log('✅ `sales` table ensured');
  } catch (err) {
    console.warn('⚠️ Could not initialize sales table:', err.message);
  }
}

module.exports = initSalesTable;
