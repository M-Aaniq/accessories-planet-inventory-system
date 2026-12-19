const mysql = require('mysql2/promise');

async function initializeDatabase() {
  try {
    // 1. Connect without database selected to create the database if it doesn't exist
    console.log('Connecting to MySQL server...');
    const connection = await mysql.createConnection({
      host: 'localhost',
      user: 'root',
      password: '' // Default XAMPP password is empty
    });

    console.log('Creating database if not exists...');
    await connection.query("CREATE DATABASE IF NOT EXISTS accessories_planet");
    console.log('Database accessories_planet created or already exists.');

    // 2. Connect to the specific database
    await connection.changeUser({ database: 'accessories_planet' });

    // 3. Create Tables
    console.log('Creating tables...');

    await connection.query(`
      CREATE TABLE IF NOT EXISTS categories (
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255) NOT NULL
      )
    `);
    console.log('categories table created or exists.');

    await connection.query(`
      CREATE TABLE IF NOT EXISTS accessories (
        id VARCHAR(255) PRIMARY KEY,
        categoryId VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        stock INT DEFAULT 0,
        purchasePrice DECIMAL(10,2) DEFAULT 0.00,
        imagePath VARCHAR(255) DEFAULT NULL,
        FOREIGN KEY (categoryId) REFERENCES categories(id) ON DELETE RESTRICT
      )
    `);
    console.log('accessories table created or exists.');

    try {
      await connection.query("ALTER TABLE accessories ADD COLUMN imagePath VARCHAR(255) DEFAULT NULL;");
    } catch (error) {
      if (error.code !== 'ER_DUP_FIELDNAME') throw error;
    }

    await connection.query(`
      CREATE TABLE IF NOT EXISTS transactions (
        id VARCHAR(255) PRIMARY KEY,
        accessoryId VARCHAR(255) NOT NULL,
        type ENUM('purchase', 'sale') NOT NULL,
        quantity INT NOT NULL,
        price DECIMAL(10,2) DEFAULT 0.00,
        date DATETIME NOT NULL,
        customerName VARCHAR(255) DEFAULT NULL,
        billId VARCHAR(255) DEFAULT NULL,
        FOREIGN KEY (accessoryId) REFERENCES accessories(id) ON DELETE CASCADE
      )
    `);
    console.log('transactions table created or exists.');

    // Keep existing installations compatible with the current application.
    try {
      await connection.query("ALTER TABLE transactions ADD COLUMN customerName VARCHAR(255) DEFAULT NULL;");
    } catch (error) {
      if (error.code !== 'ER_DUP_FIELDNAME') throw error;
    }

    try {
      await connection.query("ALTER TABLE transactions ADD COLUMN billId VARCHAR(255) DEFAULT NULL;");
    } catch (error) {
      if (error.code !== 'ER_DUP_FIELDNAME') throw error;
    }

    // Optional compatibility migration complete.

    // Insert Default Categories if empty
    const [rows] = await connection.query("SELECT COUNT(*) as count FROM categories");
    if (rows[0].count === 0) {
      console.log('Inserting default categories...');
      await connection.query(`
        INSERT INTO categories (id, name) VALUES 
        ('cat-1', 'Phone Cases'),
        ('cat-2', 'Chargers & Cables'),
        ('cat-3', 'Audio & Headphones'),
        ('cat-4', 'Screen Protectors')
      `);
    }

    console.log('Database initialization completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Failed to initialize database:', error);
    process.exit(1);
  }
}

initializeDatabase();
