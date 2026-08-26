const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');

const app = express();
const PORT = 5000;

// Middleware
app.use(cors());
app.use(express.json());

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
  purchasePrice: parseFloat(row.purchasePrice) || 0
});

const formatTransaction = (row) => ({
  id: row.id,
  accessoryId: row.accessoryId,
  type: row.type,
  quantity: row.quantity,
  price: parseFloat(row.price) || 0,
  date: row.date,
  customerName: row.customerName || null
});

// --- API ROUTES ---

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
    const id = 'cat-' + Date.now();
    await pool.query('INSERT INTO categories (id, name) VALUES (?, ?)', [id, name]);
    res.status(201).json({ id, name });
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
  try {
    const { categoryId, name, stock, purchasePrice } = req.body;
    const id = 'acc-' + Date.now();
    const initialStock = stock || 0;
    const initialPrice = purchasePrice || 0;
    
    await pool.query(
      'INSERT INTO accessories (id, categoryId, name, stock, purchasePrice) VALUES (?, ?, ?, ?, ?)',
      [id, categoryId, name, initialStock, initialPrice]
    );

    // If starting with stock, log a transaction
    if (initialStock > 0) {
      const txId = 'tx-' + Date.now();
      await pool.query(
        'INSERT INTO transactions (id, accessoryId, type, quantity, price, date) VALUES (?, ?, ?, ?, ?, ?)',
        [txId, id, 'purchase', initialStock, initialPrice, new Date()]
      );
    }

    res.status(201).json({ id, categoryId, name, stock: initialStock, purchasePrice: initialPrice });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete accessory
app.delete('/api/accessories/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM accessories WHERE id = ?', [id]);
    res.json({ message: 'Accessory deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Edit accessory details (name, category, purchase price, stock correction)
app.put('/api/accessories/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, categoryId, purchasePrice, stock } = req.body;

    // Build update fields dynamically
    const fields = [];
    const values = [];

    if (name !== undefined)          { fields.push('name = ?');          values.push(name.trim()); }
    if (categoryId !== undefined)    { fields.push('categoryId = ?');    values.push(categoryId); }
    if (purchasePrice !== undefined) { fields.push('purchasePrice = ?'); values.push(purchasePrice); }
    if (stock !== undefined)         { fields.push('stock = ?');         values.push(stock); }

    if (fields.length === 0) return res.status(400).json({ error: 'Nothing to update' });

    values.push(id);
    await pool.query(`UPDATE accessories SET ${fields.join(', ')} WHERE id = ?`, values);
    res.json({ message: 'Accessory updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add stock (purchase)
app.post('/api/accessories/:id/purchase', async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity, purchasePrice } = req.body;
    
    let priceToUse = purchasePrice;
    if (priceToUse === undefined || priceToUse === null) {
      // Fetch purchase price from the accessory
      const [accRows] = await pool.query('SELECT purchasePrice FROM accessories WHERE id = ?', [id]);
      priceToUse = accRows.length > 0 ? accRows[0].purchasePrice : 0;
    } else {
      // Update the accessory's purchase price to the latest one
      await pool.query('UPDATE accessories SET purchasePrice = ? WHERE id = ?', [priceToUse, id]);
    }

    await pool.query('UPDATE accessories SET stock = stock + ? WHERE id = ?', [quantity, id]);
    
    const txId = 'tx-' + Date.now();
    await pool.query(
      'INSERT INTO transactions (id, accessoryId, type, quantity, price, date) VALUES (?, ?, ?, ?, ?, ?)',
      [txId, id, 'purchase', quantity, priceToUse, new Date()]
    );
    
    res.json({ message: 'Stock added successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Sell stock (sale)
app.post('/api/accessories/:id/sale', async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity, soldPrice, customerName } = req.body;
    
    // Check current stock first
    const [rows] = await pool.query('SELECT stock FROM accessories WHERE id = ?', [id]);
    if (rows.length === 0 || rows[0].stock < quantity) {
      return res.status(400).json({ error: 'Insufficient stock' });
    }

    await pool.query('UPDATE accessories SET stock = stock - ? WHERE id = ?', [quantity, id]);
    
    const finalSoldPrice = soldPrice || 0;
    const finalCustomerName = customerName && customerName.trim() ? customerName.trim() : null;

    const txId = 'tx-' + Date.now();
    await pool.query(
      'INSERT INTO transactions (id, accessoryId, type, quantity, price, date, customerName) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [txId, id, 'sale', quantity, finalSoldPrice, new Date(), finalCustomerName]
    );
    
    res.json({ message: 'Stock sold successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get transactions
app.get('/api/transactions', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM transactions ORDER BY date DESC LIMIT 50');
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
    
    // 1. Fetch current transaction
    const [txRows] = await pool.query('SELECT * FROM transactions WHERE id = ?', [id]);
    if (txRows.length === 0) {
      return res.status(404).json({ error: 'Transaction not found' });
    }
    const tx = txRows[0];
    const diffQuantity = quantity - tx.quantity;
    
    // 2. Adjust stock in accessories based on type
    if (tx.type === 'purchase') {
      // If purchase quantity decreases, we need to ensure stock doesn't go below 0
      if (diffQuantity < 0) {
        const [accRows] = await pool.query('SELECT stock FROM accessories WHERE id = ?', [tx.accessoryId]);
        if (accRows.length === 0 || accRows[0].stock + diffQuantity < 0) {
          return res.status(400).json({ error: 'Cannot reduce purchase quantity: stock would go negative. Reverse some sales first.' });
        }
      }
      await pool.query('UPDATE accessories SET stock = stock + ? WHERE id = ?', [diffQuantity, tx.accessoryId]);
    } else if (tx.type === 'sale') {
      // If sale quantity increases, stock decreases
      if (diffQuantity > 0) {
        const [accRows] = await pool.query('SELECT stock FROM accessories WHERE id = ?', [tx.accessoryId]);
        if (accRows.length === 0 || accRows[0].stock < diffQuantity) {
          return res.status(400).json({ error: 'Insufficient stock to increase sale quantity' });
        }
      }
      await pool.query('UPDATE accessories SET stock = stock - ? WHERE id = ?', [diffQuantity, tx.accessoryId]);
    }
    
    // 3. Update transaction row
    const finalCustomerName = req.body.customerName !== undefined
      ? (req.body.customerName && req.body.customerName.trim() ? req.body.customerName.trim() : null)
      : tx.customerName;
    await pool.query('UPDATE transactions SET quantity = ?, price = ?, customerName = ? WHERE id = ?', [quantity, price, finalCustomerName, id]);
    
    res.json({ message: 'Transaction updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Start server
app.listen(PORT, () => {
  console.log("Backend server running on http://localhost:" + PORT);
});
