const mysql = require('mysql2/promise');

async function migrate() {
  try {
    const connection = await mysql.createConnection({
      host: 'localhost',
      user: 'root',
      password: '',
      database: 'accessories_planet'
    });

    console.log('Running migrations...');

    try {
      await connection.query("ALTER TABLE accessories ADD COLUMN purchasePrice DECIMAL(10,2) DEFAULT 0.00;");
      console.log('Added purchasePrice to accessories.');
    } catch (e) {
      if (e.code === 'ER_DUP_FIELDNAME') {
        console.log('purchasePrice already exists in accessories.');
      } else {
        throw e;
      }
    }

    try {
      await connection.query("ALTER TABLE accessories ADD COLUMN imagePath VARCHAR(255) DEFAULT NULL;");
      console.log('Added imagePath to accessories.');
    } catch (e) {
      if (e.code === 'ER_DUP_FIELDNAME') {
        console.log('imagePath already exists in accessories.');
      } else {
        throw e;
      }
    }

    try {
      await connection.query("ALTER TABLE transactions ADD COLUMN price DECIMAL(10,2) DEFAULT 0.00;");
      console.log('Added price to transactions.');
    } catch (e) {
      if (e.code === 'ER_DUP_FIELDNAME') {
        console.log('price already exists in transactions.');
      } else {
        throw e;
      }
    }

    try {
      await connection.query("ALTER TABLE transactions ADD COLUMN customerName VARCHAR(255) DEFAULT NULL;");
      console.log('Added customerName to transactions.');
    } catch (e) {
      if (e.code === 'ER_DUP_FIELDNAME') {
        console.log('customerName already exists in transactions.');
      } else {
        throw e;
      }
    }

    try {
      await connection.query("ALTER TABLE transactions ADD COLUMN billId VARCHAR(255) DEFAULT NULL;");
      console.log('Added billId to transactions.');
    } catch (e) {
      if (e.code === 'ER_DUP_FIELDNAME') {
        console.log('billId already exists in transactions.');
      } else {
        throw e;
      }
    }

    try {
      await connection.query('CREATE INDEX idx_transactions_date ON transactions (date);');
      console.log('Added transaction date index.');
    } catch (e) {
      if (e.code === 'ER_DUP_KEYNAME') {
        console.log('Transaction date index already exists.');
      } else {
        throw e;
      }
    }

    try {
      await connection.query('CREATE INDEX idx_transactions_pending_date ON transactions (type, price, date);');
      console.log('Added pending transaction lookup index.');
    } catch (e) {
      if (e.code === 'ER_DUP_KEYNAME') {
        console.log('Pending transaction lookup index already exists.');
      } else {
        throw e;
      }
    }

    console.log('Migrations complete!');
    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

migrate();
