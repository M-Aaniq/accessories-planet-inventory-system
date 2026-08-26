import { useState, useEffect } from 'react';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { InventoryManager } from './components/InventoryManager';
import { CategoryManager } from './components/CategoryManager';
import { SoldHistory } from './components/SoldHistory';
import type { Accessory, Category, Transaction } from './types';

const API_BASE = `http://${window.location.hostname}:5000/api`;

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [accessories, setAccessories] = useState<Accessory[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  // Fetch initial data
  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [accRes, catRes, txRes] = await Promise.all([
        fetch(`${API_BASE}/accessories`),
        fetch(`${API_BASE}/categories`),
        fetch(`${API_BASE}/transactions`)
      ]);
      
      const acc = await accRes.json();
      const cat = await catRes.json();
      const tx = await txRes.json();

      setAccessories(acc);
      setCategories(cat);
      setTransactions(tx);
    } catch (error) {
      console.error('Failed to fetch data:', error);
    }
  };

  const handleAddStock = async (accessoryId: string, quantity: number, purchasePrice?: number) => {
    try {
      await fetch(`${API_BASE}/accessories/${accessoryId}/purchase`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity, purchasePrice })
      });
      await fetchData(); // Refresh data
    } catch (error) {
      console.error('Failed to add stock:', error);
    }
  };

  const handleSellStock = async (accessoryId: string, quantity: number, soldPrice: number, customerName?: string) => {
    try {
      await fetch(`${API_BASE}/accessories/${accessoryId}/sale`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity, soldPrice, customerName })
      });
      await fetchData(); // Refresh data
    } catch (error) {
      console.error('Failed to sell stock:', error);
    }
  };

  const handleEditTransaction = async (txId: string, quantity: number, price: number, customerName?: string) => {
    try {
      await fetch(`${API_BASE}/transactions/${txId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity, price, customerName })
      });
      await fetchData();
    } catch (error) {
      console.error('Failed to edit transaction:', error);
    }
  };

  const handleAddCategory = async (name: string) => {
    try {
      await fetch(`${API_BASE}/categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
      });
      await fetchData();
    } catch (error) {
      console.error('Failed to add category:', error);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      await fetch(`${API_BASE}/categories/${id}`, { method: 'DELETE' });
      await fetchData();
    } catch (error) {
      console.error('Failed to delete category:', error);
    }
  };

  const handleAddNewItem = async (name: string, categoryId: string, initialStock: number, purchasePrice: number) => {
    try {
      await fetch(`${API_BASE}/accessories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, categoryId, stock: initialStock, purchasePrice })
      });
      await fetchData();
    } catch (error) {
      console.error('Failed to add new item:', error);
    }
  };

  const handleDeleteItem = async (id: string) => {
    try {
      await fetch(`${API_BASE}/accessories/${id}`, { method: 'DELETE' });
      await fetchData();
    } catch (error) {
      console.error('Failed to delete item:', error);
    }
  };

  return (
    <Layout activeTab={activeTab} setActiveTab={setActiveTab}>
      {activeTab === 'dashboard' && (
        <Dashboard 
          accessories={accessories} 
          transactions={transactions} 
          onEditTransaction={handleEditTransaction}
        />
      )}
      {activeTab === 'inventory' && (
        <InventoryManager 
          accessories={accessories}
          categories={categories}
          onAddStock={handleAddStock}
          onSellStock={handleSellStock}
          onAddNewItem={handleAddNewItem}
          onDeleteItem={handleDeleteItem}
        />
      )}
      {activeTab === 'categories' && (
        <CategoryManager 
          categories={categories}
          accessories={accessories}
          onAddCategory={handleAddCategory}
          onDeleteCategory={handleDeleteCategory}
        />
      )}
      {activeTab === 'soldHistory' && (
        <SoldHistory
          accessories={accessories}
          categories={categories}
          transactions={transactions}
          onEditTransaction={handleEditTransaction}
        />
      )}
    </Layout>
  );
}

export default App;
