const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const { execFileSync } = require('child_process');
const fs = require('fs');
const fsPromises = require('fs/promises');
const path = require('path');
const { randomUUID } = require('crypto');

const app = express();
const PORT = 5000;
const IMAGE_DIRECTORY = path.join(__dirname, 'uploads');
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
fs.mkdirSync(IMAGE_DIRECTORY, { recursive: true });

// Middleware
app.use(cors());
app.use(express.json({ limit: '8mb' }));
app.use('/uploads', express.static(IMAGE_DIRECTORY, {
  dotfiles: 'deny',
  index: false,
  maxAge: '1y',
  immutable: true
}));

// Database Pool
const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'accessories_planet',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Helper function to format rows
const formatAccessory = (row) => ({
  id: row.id,
  categoryId: row.categoryId,
  name: row.name,
  stock: row.stock,
  purchasePrice: parseFloat(row.purchasePrice) || 0,
  imagePath: row.imagePath || null
});

const formatTransaction = (row) => ({
  id: row.id,
  accessoryId: row.accessoryId,
  type: row.type,
  quantity: row.quantity,
  price: parseFloat(row.price) || 0,
  date: row.date,
  customerName: row.customerName || null,
  billId: row.billId || null
});

const isPositiveInteger = (value) => Number.isInteger(Number(value)) && Number(value) > 0;
const isNonNegativeNumber = (value) => Number.isFinite(Number(value)) && Number(value) >= 0;

const createValidationError = (message) => Object.assign(new Error(message), { status: 400 });

const decodeAccessoryImage = (imageData) => {
  if (typeof imageData !== 'string') {
    throw createValidationError('Image data must be a JPG, PNG, or WebP image.');
  }

  const match = imageData.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match) {
    throw createValidationError('Image must be a JPG, PNG, or WebP file.');
  }

  const [, mimeType, encodedImage] = match;
  const buffer = Buffer.from(encodedImage, 'base64');
  if (
    buffer.length === 0 ||
    buffer.length > MAX_IMAGE_SIZE ||
    buffer.toString('base64') !== encodedImage
  ) {
    throw createValidationError('Image must be non-empty and no larger than 5 MB.');
  }

  const hasValidSignature = mimeType === 'png'
    ? buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    : mimeType === 'jpeg'
      ? buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255
      : buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';

  if (!hasValidSignature) {
    throw createValidationError('The selected file is not a valid image of the specified type.');
  }

  return {
    buffer,
    extension: mimeType === 'jpeg' ? 'jpg' : mimeType
  };
};

const saveAccessoryImage = async ({ buffer, extension }) => {
  const fileName = `${randomUUID()}.${extension}`;
  await fsPromises.writeFile(path.join(IMAGE_DIRECTORY, fileName), buffer, { flag: 'wx' });
  return `/uploads/${fileName}`;
};

const removeAccessoryImage = async (imagePath) => {
  if (typeof imagePath !== 'string' || !imagePath.startsWith('/uploads/')) return;
  const fileName = imagePath.slice('/uploads/'.length);
  if (path.basename(fileName) !== fileName || !/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(fileName)) return;

  try {
    await fsPromises.unlink(path.join(IMAGE_DIRECTORY, fileName));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
};

const getPrivacyPassword = () => {
  if (process.env.ACCESSORIES_PRIVACY_PASSWORD) {
    return process.env.ACCESSORIES_PRIVACY_PASSWORD;
  }
  if (process.platform !== 'win32') return undefined;

  try {
    const output = execFileSync('reg.exe', [
      'query',
      'HKCU\\Environment',
      '/v',
      'ACCESSORIES_PRIVACY_PASSWORD'
    ], { encoding: 'utf8', windowsHide: true });
    const match = output.match(/^\s*ACCESSORIES_PRIVACY_PASSWORD\s+REG_(?:SZ|EXPAND_SZ)\s+(.*)$/m);
    return match ? match[1] : undefined;
  } catch (error) {
    if (error.status === 1 && !error.stderr) return undefined;
    throw error;
  }
};

// --- API ROUTES ---

app.post('/api/privacy/verify', (req, res) => {
  const ownerPassword = getPrivacyPassword();
  if (!ownerPassword) {
    return res.status(503).json({ error: 'Set ACCESSORIES_PRIVACY_PASSWORD in your environment to unlock privacy mode.' });
  }
  if (typeof req.body.password !== 'string') {
    return res.status(400).json({ error: 'Password is required.' });
  }

  res.json({ valid: req.body.password === ownerPassword });
});

// Get dashboard aggregates and recent activity without loading the full history
app.get('/api/dashboard', async (req, res) => {
  try {
    const [[summaryRows], [recentRows], [pendingRows]] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*) AS totalTransactions,
          COALESCE(SUM(CASE WHEN transactions.type = 'sale' THEN transactions.quantity * transactions.price ELSE 0 END), 0) AS totalRevenue,
          COALESCE(SUM(CASE WHEN transactions.type = 'sale' THEN transactions.quantity * accessories.purchasePrice ELSE 0 END), 0) AS costOfGoodsSold,
          COALESCE(SUM(CASE WHEN transactions.type = 'sale' AND transactions.price = 0 THEN 1 ELSE 0 END), 0) AS pendingPaymentCount
        FROM transactions
        LEFT JOIN accessories ON accessories.id = transactions.accessoryId
      `),
      pool.query(`
        SELECT *
        FROM transactions
        ORDER BY date DESC, id DESC
        LIMIT 50
      `),
      pool.query(`
        SELECT *
        FROM transactions
        WHERE type = 'sale' AND price = 0
        ORDER BY date DESC, id DESC
        LIMIT 5
      `)
    ]);

    res.json({
      summary: {
        totalTransactions: Number(summaryRows[0].totalTransactions),
        totalRevenue: Number(summaryRows[0].totalRevenue),
        costOfGoodsSold: Number(summaryRows[0].costOfGoodsSold),
        pendingPaymentCount: Number(summaryRows[0].pendingPaymentCount)
      },
      recentTransactions: recentRows.map(formatTransaction),
      pendingTransactions: pendingRows.map(formatTransaction)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all categories
app.get('/api/categories', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM categories');
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add a category
app.post('/api/categories', async (req, res) => {
  try {
    const { name } = req.body;
    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Category name is required.' });
    }
    const id = 'cat-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
    await pool.query('INSERT INTO categories (id, name) VALUES (?, ?)', [id, name.trim().slice(0, 255)]);
    res.status(201).json({ id, name: name.trim().slice(0, 255) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete a category
app.delete('/api/categories/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM categories WHERE id = ?', [id]);
    res.json({ message: 'Deleted successfully' });
  } catch (error) {
    // Usually fails if there are accessories attached
    res.status(400).json({ error: 'Cannot delete category in use.' });
  }
});

// Rename a category
app.put('/api/categories/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ error: 'Name is required' });
    await pool.query('UPDATE categories SET name = ? WHERE id = ?', [name.trim(), id]);
    res.json({ message: 'Category renamed successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all accessories
app.get('/api/accessories', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM accessories');
    res.json(rows.map(formatAccessory));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add new accessory
app.post('/api/accessories', async (req, res) => {
  let imagePath = null;
  try {
    const { categoryId, name, stock, purchasePrice, imageData } = req.body;

    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Accessory name is required.' });
    }
    if (typeof categoryId !== 'string' || !categoryId.trim()) {
      return res.status(400).json({ error: 'Category is required.' });
    }
    if (!isNonNegativeNumber(stock) || !Number.isInteger(Number(stock))) {
      return res.status(400).json({ error: 'Initial stock must be a whole number zero or greater.' });
    }
    if (!isNonNegativeNumber(purchasePrice)) {
      return res.status(400).json({ error: 'Purchase price must be zero or greater.' });
    }

    const [categoryRows] = await pool.query('SELECT id FROM categories WHERE id = ?', [categoryId]);
    if (categoryRows.length === 0) {
      return res.status(400).json({ error: 'The selected category does not exist.' });
    }

    const id = 'acc-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
    const initialStock = Number(stock);
    const initialPrice = Number(purchasePrice);
    const imagePayload = imageData == null ? null : decodeAccessoryImage(imageData);
    if (imagePayload) imagePath = await saveAccessoryImage(imagePayload);

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.query(
        'INSERT INTO accessories (id, categoryId, name, stock, purchasePrice, imagePath) VALUES (?, ?, ?, ?, ?, ?)',
        [id, categoryId, name.trim().slice(0, 255), initialStock, initialPrice, imagePath]
      );

      if (initialStock > 0) {
        const txId = 'tx-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
        await connection.query(
          'INSERT INTO transactions (id, accessoryId, type, quantity, price, date) VALUES (?, ?, ?, ?, ?, ?)',
          [txId, id, 'purchase', initialStock, initialPrice, new Date()]
        );
      }

      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    res.status(201).json({
      id,
      categoryId,
      name: name.trim().slice(0, 255),
      stock: initialStock,
      purchasePrice: initialPrice,
      imagePath
    });
  } catch (error) {
    if (imagePath) {
      try {
        await removeAccessoryImage(imagePath);
      } catch (cleanupError) {
        console.error('Failed to remove accessory image after create failure:', cleanupError);
      }
    }
    res.status(error.status || 500).json({ error: error.message });
  }
});

// Delete accessory
app.delete('/api/accessories/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const [accessoryRows] = await pool.query('SELECT imagePath FROM accessories WHERE id = ?', [id]);
    await pool.query('DELETE FROM accessories WHERE id = ?', [id]);
    await removeAccessoryImage(accessoryRows[0]?.imagePath);
    res.json({ message: 'Accessory deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Edit accessory details (name, category, purchase price, stock correction)
app.put('/api/accessories/:id', async (req, res) => {
  let newImagePath = null;
  let updateSucceeded = false;
  try {
    const { id } = req.params;
    const { name, categoryId, purchasePrice, stock, imageData } = req.body;

    if (name !== undefined && (typeof name !== 'string' || !name.trim())) {
      return res.status(400).json({ error: 'Accessory name is required.' });
    }
    if (categoryId !== undefined) {
      const [categoryRows] = await pool.query('SELECT id FROM categories WHERE id = ?', [categoryId]);
      if (categoryRows.length === 0) return res.status(400).json({ error: 'Category does not exist.' });
    }
    if (purchasePrice !== undefined && !isNonNegativeNumber(purchasePrice)) {
      return res.status(400).json({ error: 'Purchase price must be zero or greater.' });
    }
    if (stock !== undefined && (!isNonNegativeNumber(stock) || !Number.isInteger(Number(stock)))) {
      return res.status(400).json({ error: 'Stock must be a whole number zero or greater.' });
    }

    const imageChanged = imageData !== undefined;
    let oldImagePath = null;
    if (imageChanged) {
      const [accessoryRows] = await pool.query('SELECT imagePath FROM accessories WHERE id = ?', [id]);
      if (accessoryRows.length === 0) {
        return res.status(404).json({ error: 'Accessory not found.' });
      }
      oldImagePath = accessoryRows[0].imagePath;
    }
    if (imageChanged && imageData !== null) {
      newImagePath = await saveAccessoryImage(decodeAccessoryImage(imageData));
    }

    const fields = [];
    const values = [];

    if (name !== undefined) { fields.push('name = ?'); values.push(name.trim().slice(0, 255)); }
    if (categoryId !== undefined) { fields.push('categoryId = ?'); values.push(categoryId); }
    if (purchasePrice !== undefined) { fields.push('purchasePrice = ?'); values.push(Number(purchasePrice)); }
    if (stock !== undefined) { fields.push('stock = ?'); values.push(Number(stock)); }
    if (imageChanged) { fields.push('imagePath = ?'); values.push(newImagePath); }

    if (fields.length === 0) return res.status(400).json({ error: 'Nothing to update' });

    values.push(id);
    const [result] = await pool.query(`UPDATE accessories SET ${fields.join(', ')} WHERE id = ?`, values);
    if (result.affectedRows === 0) {
      throw Object.assign(new Error('Accessory not found'), { status: 404 });
    }
    updateSucceeded = true;
    if (imageChanged && oldImagePath && oldImagePath !== newImagePath) {
      await removeAccessoryImage(oldImagePath);
    }
    res.json({ message: 'Accessory updated successfully' });
  } catch (error) {
    if (newImagePath && !updateSucceeded) {
      try {
        await removeAccessoryImage(newImagePath);
      } catch (cleanupError) {
        console.error('Failed to remove accessory image after update failure:', cleanupError);
      }
    }
    res.status(error.status || 500).json({ error: error.message });
  }
});

// Add stock (purchase)
app.post('/api/accessories/:id/purchase', async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity, purchasePrice } = req.body;

    if (!isPositiveInteger(quantity)) {
      return res.status(400).json({ error: 'Quantity must be a positive whole number.' });
    }
    if (purchasePrice !== undefined && !isNonNegativeNumber(purchasePrice)) {
      return res.status(400).json({ error: 'Purchase price must be zero or a positive number.' });
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [accRows] = await connection.query('SELECT purchasePrice, stock FROM accessories WHERE id = ? FOR UPDATE', [id]);
      if (accRows.length === 0) {
        await connection.rollback();
        return res.status(404).json({ error: 'Accessory not found' });
      }

      const normalizedQuantity = Number(quantity);
      const priceToUse = purchasePrice === undefined || purchasePrice === null
        ? Number(accRows[0].purchasePrice)
        : Number(purchasePrice);

      await connection.query('UPDATE accessories SET stock = stock + ?, purchasePrice = ? WHERE id = ?', [normalizedQuantity, priceToUse, id]);

      const txId = 'tx-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
      await connection.query(
        'INSERT INTO transactions (id, accessoryId, type, quantity, price, date) VALUES (?, ?, ?, ?, ?, ?)',
        [txId, id, 'purchase', normalizedQuantity, priceToUse, new Date()]
      );

      await connection.commit();
      res.json({ message: 'Stock added successfully' });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Sell stock (sale)
app.post('/api/accessories/:id/sale', async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity, soldPrice, customerName } = req.body;

    if (!isPositiveInteger(quantity)) {
      return res.status(400).json({ error: 'Quantity must be a positive whole number.' });
    }
    if (!isNonNegativeNumber(soldPrice)) {
      return res.status(400).json({ error: 'Sold price must be zero or a positive number.' });
    }

    const normalizedQuantity = Number(quantity);
    const normalizedPrice = Number(soldPrice);
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();
      const [rows] = await connection.query('SELECT stock FROM accessories WHERE id = ? FOR UPDATE', [id]);
      if (rows.length === 0) {
        await connection.rollback();
        return res.status(404).json({ error: 'Accessory not found' });
      }
      if (Number(rows[0].stock) < normalizedQuantity) {
        await connection.rollback();
        return res.status(400).json({ error: 'Insufficient stock' });
      }

      await connection.query('UPDATE accessories SET stock = stock - ? WHERE id = ?', [normalizedQuantity, id]);

      const finalCustomerName = typeof customerName === 'string' && customerName.trim()
        ? customerName.trim().slice(0, 255)
        : null;
      const txId = 'tx-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);

      await connection.query(
        'INSERT INTO transactions (id, accessoryId, type, quantity, price, date, customerName) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [txId, id, 'sale', normalizedQuantity, normalizedPrice, new Date(), finalCustomerName]
      );

      await connection.commit();

      const [itemRows] = await pool.query('SELECT name, imagePath FROM accessories WHERE id = ?', [id]);
      res.json({
        message: 'Stock sold successfully',
        receipt: {
          transactionId: txId,
          itemName: itemRows[0]?.name || 'Accessory',
          imagePath: itemRows[0]?.imagePath || null,
          quantity: normalizedQuantity,
          soldPrice: normalizedPrice,
          customerName: finalCustomerName,
          date: new Date().toISOString()
        }
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get transactions
app.get('/api/transactions', async (req, res) => {
  try {
    const [rows] = req.query.status === 'pending'
      ? await pool.query(`
        SELECT *
        FROM transactions
        WHERE type = 'sale' AND price = 0
        ORDER BY date DESC, id DESC
      `)
      : await pool.query('SELECT * FROM transactions ORDER BY date DESC');
    res.json(rows.map(formatTransaction));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update transaction
app.put('/api/transactions/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity, price } = req.body;

    if (!isPositiveInteger(quantity)) {
      return res.status(400).json({ error: 'Quantity must be a positive whole number.' });
    }
    if (!isNonNegativeNumber(price)) {
      return res.status(400).json({ error: 'Price must be zero or a positive number.' });
    }

    const normalizedQuantity = Number(quantity);
    const normalizedPrice = Number(price);
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();
      const [txRows] = await connection.query('SELECT * FROM transactions WHERE id = ? FOR UPDATE', [id]);
      if (txRows.length === 0) {
        await connection.rollback();
        return res.status(404).json({ error: 'Transaction not found' });
      }

      const tx = txRows[0];
      const diffQuantity = normalizedQuantity - Number(tx.quantity);
      const [accRows] = await connection.query('SELECT stock FROM accessories WHERE id = ? FOR UPDATE', [tx.accessoryId]);
      if (accRows.length === 0) {
        await connection.rollback();
        return res.status(404).json({ error: 'Accessory not found' });
      }

      if (tx.type === 'purchase') {
        const resultingStock = Number(accRows[0].stock) + diffQuantity;
        if (resultingStock < 0) {
          await connection.rollback();
          return res.status(400).json({ error: 'Cannot reduce purchase quantity: stock would go negative. Reverse some sales first.' });
        }
        await connection.query('UPDATE accessories SET stock = ? WHERE id = ?', [resultingStock, tx.accessoryId]);
        await connection.query('UPDATE accessories SET purchasePrice = ? WHERE id = ?', [normalizedPrice, tx.accessoryId]);
      } else if (tx.type === 'sale') {
        const resultingStock = Number(accRows[0].stock) - diffQuantity;
        if (resultingStock < 0) {
          await connection.rollback();
          return res.status(400).json({ error: 'Insufficient stock to increase sale quantity' });
        }
        await connection.query('UPDATE accessories SET stock = ? WHERE id = ?', [resultingStock, tx.accessoryId]);
      }

      const finalCustomerName = req.body.customerName !== undefined
        ? (typeof req.body.customerName === 'string' && req.body.customerName.trim()
            ? req.body.customerName.trim().slice(0, 255)
            : null)
        : tx.customerName;

      await connection.query(
        'UPDATE transactions SET quantity = ?, price = ?, customerName = ? WHERE id = ?',
        [normalizedQuantity, normalizedPrice, finalCustomerName, id]
      );
      if (tx.billId && req.body.customerName !== undefined) {
        await connection.query(
          'UPDATE transactions SET customerName = ? WHERE billId = ?',
          [finalCustomerName, tx.billId]
        );
      }

      await connection.commit();
      res.json({ message: 'Transaction updated successfully' });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Undo a sale and restore its quantity to stock
app.delete('/api/transactions/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [txRows] = await connection.query(
        'SELECT accessoryId, type, quantity FROM transactions WHERE id = ? FOR UPDATE',
        [id]
      );
      if (txRows.length === 0) {
        await connection.rollback();
        return res.status(404).json({ error: 'Transaction not found.' });
      }

      const transaction = txRows[0];
      if (transaction.type !== 'sale') {
        await connection.rollback();
        return res.status(400).json({ error: 'Only sale transactions can be undone.' });
      }

      const [accessoryRows] = await connection.query(
        'SELECT id FROM accessories WHERE id = ? FOR UPDATE',
        [transaction.accessoryId]
      );
      if (accessoryRows.length === 0) {
        await connection.rollback();
        return res.status(404).json({ error: 'Accessory not found.' });
      }

      await connection.query(
        'UPDATE accessories SET stock = stock + ? WHERE id = ?',
        [transaction.quantity, transaction.accessoryId]
      );
      await connection.query('DELETE FROM transactions WHERE id = ?', [id]);

      await connection.commit();
      res.json({ message: 'Sale undone and stock restored successfully.' });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Complete a multi-item sale and create one transaction per item
app.post('/api/sales', async (req, res) => {
  try {
    const { items, customerName } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Add at least one item to the bill.' });
    }

    const normalizedItems = [];
    for (const item of items) {
      if (!item.accessoryId || !isPositiveInteger(item.quantity) || !isNonNegativeNumber(item.soldPrice)) {
        return res.status(400).json({ error: 'Each item needs an accessory, positive quantity, and valid sold price.' });
      }

      const existing = normalizedItems.find(entry => entry.accessoryId === item.accessoryId);
      if (existing) {
        existing.quantity += Number(item.quantity);
        existing.soldPrice = Number(item.soldPrice);
      } else {
        normalizedItems.push({
          accessoryId: item.accessoryId,
          quantity: Number(item.quantity),
          soldPrice: Number(item.soldPrice)
        });
      }
    }

    const finalCustomerName = typeof customerName === 'string' && customerName.trim()
      ? customerName.trim().slice(0, 255)
      : null;

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const receiptItems = [];
      const billId = `bill-${randomUUID()}`;
      const saleDate = new Date();

      for (const item of normalizedItems) {
        const [rows] = await connection.query(
          'SELECT id, name, stock, imagePath FROM accessories WHERE id = ? FOR UPDATE',
          [item.accessoryId]
        );
        if (rows.length === 0) {
          await connection.rollback();
          return res.status(404).json({ error: 'One or more accessories were not found.' });
        }
        if (Number(rows[0].stock) < item.quantity) {
          await connection.rollback();
          return res.status(400).json({ error: `Insufficient stock for ${rows[0].name}.` });
        }

        await connection.query(
          'UPDATE accessories SET stock = stock - ? WHERE id = ?',
          [item.quantity, item.accessoryId]
        );

        const txId = 'tx-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
        await connection.query(
          'INSERT INTO transactions (id, accessoryId, type, quantity, price, date, customerName, billId) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [txId, item.accessoryId, 'sale', item.quantity, item.soldPrice, saleDate, finalCustomerName, billId]
        );

        receiptItems.push({
          itemName: rows[0].name,
          imagePath: rows[0].imagePath || null,
          quantity: item.quantity,
          soldPrice: item.soldPrice
        });
      }

      await connection.commit();
      res.json({
        message: 'Multi-item sale completed successfully',
        receipt: {
          transactionId: billId,
          customerName: finalCustomerName,
          date: saleDate.toISOString(),
          items: receiptItems
        }
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Start server
app.listen(PORT, () => {
  console.log("Backend server running on http://localhost:" + PORT);
});
