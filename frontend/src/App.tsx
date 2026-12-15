import { useState, useEffect } from 'react';
import type { FormEvent } from 'react';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { InventoryManager } from './components/InventoryManager';
import { CategoryManager } from './components/CategoryManager';
import { SoldHistory } from './components/SoldHistory';
import type { Accessory, Category, Transaction } from './types';

const API_BASE = `http://${window.location.hostname}:5000/api`;

interface DashboardData {
  summary: {
    totalTransactions: number;
    totalRevenue: number;
    costOfGoodsSold: number;
  };
  recentTransactions: Transaction[];
}

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [accessories, setAccessories] = useState<Accessory[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [dashboardData, setDashboardData] = useState<DashboardData>({
    summary: { totalTransactions: 0, totalRevenue: 0, costOfGoodsSold: 0 },
    recentTransactions: []
  });
  const [privacyMode, setPrivacyMode] = useState(true);
  const [showPrivacyPrompt, setShowPrivacyPrompt] = useState(false);
  const [privacyPassword, setPrivacyPassword] = useState('');
  const [privacyError, setPrivacyError] = useState('');
  const [receipt, setReceipt] = useState<{
    transactionId: string;
    customerName: string | null;
    date: string;
    items: Array<{ itemName: string; quantity: number; soldPrice: number }>;
  } | null>(null);

  // Fetch initial data
  useEffect(() => {
    fetchData();
  }, []);

  const apiRequest = async (path: string, init?: RequestInit) => {
    const response = await fetch(`${API_BASE}${path}`, init);
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(body.error || `Request failed (${response.status})`);
    }
    return body;
  };

  const fetchData = async () => {
    try {
      const [accRes, catRes, dashboardRes] = await Promise.all([
        apiRequest('/accessories'),
        apiRequest('/categories'),
        apiRequest('/dashboard')
      ]);

      setAccessories(accRes);
      setCategories(catRes);
      setDashboardData(dashboardRes);
    } catch (error) {
      console.error('Failed to fetch data:', error);
      window.alert('Could not connect to Accessories Planet server. Make sure the software is running.');
    }
  };

  const fetchTransactions = async () => {
    try {
      const txRes = await apiRequest('/transactions');
      setTransactions(txRes);
    } catch (error) {
      console.error('Failed to fetch transaction history:', error);
      window.alert(error instanceof Error ? error.message : 'Failed to load transaction history.');
    }
  };

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    if (tab === 'soldHistory') {
      void fetchTransactions();
    }
  };

  const handleAddStock = async (accessoryId: string, quantity: number, purchasePrice?: number) => {
    try {
      await apiRequest(`/accessories/${accessoryId}/purchase`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity, purchasePrice })
      });
      await fetchData();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Failed to add stock.');
    }
  };

  const handleSellCart = async (
    items: Array<{ accessoryId: string; quantity: number; soldPrice: number }>,
    customerName?: string
  ) => {
    try {
      const response = await apiRequest('/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items, customerName })
      });
      await fetchData();
      setReceipt(response.receipt);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Failed to complete sale.');
    }
  };

  const handleSellStock = async (accessoryId: string, quantity: number, soldPrice: number, customerName?: string) => {
    await handleSellCart([{ accessoryId, quantity, soldPrice }], customerName);
  };

  const handleEditTransaction = async (txId: string, quantity: number, price: number, customerName?: string) => {
    try {
      await apiRequest(`/transactions/${txId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity, price, customerName })
      });
      await fetchData();
      if (activeTab === 'soldHistory') await fetchTransactions();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Failed to edit transaction.');
    }
  };

  const handleAddCategory = async (name: string) => {
    try {
      await apiRequest('/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
      });
      await fetchData();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Failed to add category.');
    }
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      await apiRequest(`/categories/${id}`, { method: 'DELETE' });
      await fetchData();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Failed to delete category.');
    }
  };

  const handleRenameCategory = async (id: string, name: string) => {
    try {
      await apiRequest(`/categories/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
      });
      await fetchData();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Failed to rename category.');
    }
  };

  const handleAddNewItem = async (name: string, categoryId: string, initialStock: number, purchasePrice: number) => {
    try {
      await apiRequest('/accessories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, categoryId, stock: initialStock, purchasePrice })
      });
      await fetchData();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Failed to add accessory.');
    }
  };

  const handleDeleteItem = async (id: string) => {
    try {
      await apiRequest(`/accessories/${id}`, { method: 'DELETE' });
      await fetchData();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Failed to delete accessory.');
    }
  };

  const handleEditItem = async (id: string, name: string, categoryId: string) => {
    try {
      await apiRequest(`/accessories/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, categoryId })
      });
      await fetchData();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Failed to edit accessory.');
    }
  };

  useEffect(() => {
    const handlePrivacyShortcut = (event: KeyboardEvent) => {
      if (event.altKey && event.key.toLowerCase() === 'l') {
        event.preventDefault();
        if (privacyMode) {
          setShowPrivacyPrompt(true);
          setPrivacyPassword('');
          setPrivacyError('');
        } else {
          setPrivacyMode(true);
          setShowPrivacyPrompt(false);
          setPrivacyPassword('');
          setActiveTab('dashboard');
        }
      }
    };

    window.addEventListener('keydown', handlePrivacyShortcut);
    return () => window.removeEventListener('keydown', handlePrivacyShortcut);
  }, [privacyMode]);

  const unlockPrivacy = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const result = await apiRequest('/privacy/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: privacyPassword })
      });
      if (!result.valid) {
        setPrivacyError('Incorrect password');
        return;
      }

      setPrivacyMode(false);
      setShowPrivacyPrompt(false);
      setPrivacyPassword('');
      setPrivacyError('');
    } catch (error) {
      setPrivacyError(error instanceof Error ? error.message : 'Could not verify the owner password.');
    }
  };

  const createReceiptPdf = async () => {
    if (!receipt) throw new Error('No receipt available');
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Accessories Planet', 14, 18);
    doc.setFontSize(11);
    doc.text('Customer Receipt', 14, 26);
    doc.text(new Date(receipt.date).toLocaleString(), 14, 34);

    let y = 46;
    if (receipt.customerName) {
      doc.text(`Customer: ${receipt.customerName}`, 14, y);
      y += 10;
    }

    let total = 0;
    receipt.items.forEach((item) => {
      const amount = item.quantity * item.soldPrice;
      total += amount;
      doc.text(`${item.itemName}`, 14, y);
      doc.text(`Qty: ${item.quantity}  x  PKR ${item.soldPrice.toFixed(2)}  =  PKR ${amount.toFixed(2)}`, 14, y + 7);
      y += 16;
    });

    doc.setFontSize(13);
    doc.text(`Grand Total: PKR ${total.toFixed(2)}`, 14, y + 8);
    doc.setFontSize(10);
    doc.text('Thank you for your purchase!', 14, y + 18);
    return doc;
  };

  const downloadReceiptPdf = async () => {
    if (!receipt) return;
    (await createReceiptPdf()).save(`Accessories-Planet-Receipt-${receipt.transactionId}.pdf`);
  };

  const shareReceiptPdf = async () => {
    if (!receipt) return;
    const doc = await createReceiptPdf();
    const pdfBlob = doc.output('blob');
    const file = new File([pdfBlob], `Accessories-Planet-Receipt-${receipt.transactionId}.pdf`, { type: 'application/pdf' });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: 'Accessories Planet Receipt',
        text: `Receipt for ${receipt.customerName || 'customer'} - PKR ${receipt.items.reduce((sum, item) => sum + item.quantity * item.soldPrice, 0).toFixed(2)}`,
        files: [file]
      });
    } else {
      downloadReceiptPdf();
      window.open('https://wa.me/', '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <>
      <Layout
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        privacyMode={privacyMode}
      >
        {activeTab === 'dashboard' && (
          <Dashboard
            accessories={accessories}
            categories={categories}
            transactions={dashboardData.recentTransactions}
            summary={dashboardData.summary}
            onGoToInventory={() => handleTabChange('inventory')}
            onEditTransaction={handleEditTransaction}
            privacyMode={privacyMode}
          />
        )}
        {activeTab === 'inventory' && (
          <InventoryManager
            accessories={accessories}
            categories={categories}
            onAddStock={handleAddStock}
            onSellStock={handleSellStock}
            onSellCart={handleSellCart}
            onAddNewItem={handleAddNewItem}
            onDeleteItem={handleDeleteItem}
            onEditItem={handleEditItem}
            privacyMode={privacyMode}
          />
        )}
        {activeTab === 'categories' && (
          <CategoryManager
            categories={categories}
            accessories={accessories}
            onAddCategory={handleAddCategory}
            onDeleteCategory={handleDeleteCategory}
            onRenameCategory={handleRenameCategory}
            privacyMode={privacyMode}
          />
        )}
        {activeTab === 'soldHistory' && (
          <SoldHistory
            accessories={accessories}
            categories={categories}
            transactions={transactions}
            onEditTransaction={handleEditTransaction}
            privacyMode={privacyMode}
          />
        )}
      </Layout>

      {showPrivacyPrompt && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <form onSubmit={unlockPrivacy} className="w-full max-w-sm rounded-2xl border border-brand-cyan/30 bg-brand-dark p-6 shadow-[0_0_40px_rgba(0,212,255,0.15)]">
            <h2 className="text-xl font-semibold text-brand-light">Unlock sensitive information</h2>
            <p className="mt-2 text-sm text-brand-silver">Enter the owner password to leave privacy mode.</p>
            <input
              type="password"
              value={privacyPassword}
              onChange={(event) => setPrivacyPassword(event.target.value)}
              className="glass-input mt-5 w-full"
              placeholder="Password"
              autoFocus
              required
            />
            {privacyError && <p className="mt-2 text-sm text-red-400">{privacyError}</p>}
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" onClick={() => setShowPrivacyPrompt(false)} className="rounded-lg border border-brand-silver/20 px-4 py-2 text-brand-silver">
                Cancel
              </button>
              <button type="submit" className="btn-primary py-2">Unlock</button>
            </div>
          </form>
        </div>
      )}

      {receipt && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-brand-cyan/30 bg-white p-6 text-slate-900 shadow-2xl">
            <div id="customer-receipt">
              <div className="text-center border-b border-slate-200 pb-4">
                <h2 className="text-2xl font-bold">Accessories Planet</h2>
                <p className="text-sm text-slate-500">Customer Receipt</p>
                <p className="mt-1 text-xs text-slate-500">{new Date(receipt.date).toLocaleString()}</p>
              </div>
              {receipt.customerName && <p className="mt-4 text-sm"><strong>Customer:</strong> {receipt.customerName}</p>}
              <div className="mt-4 flex flex-col gap-2">
                {receipt.items.map((item, index) => (
                  <div key={index} className="flex justify-between border-b border-slate-200 pb-3">
                    <div>
                      <p className="font-semibold">{item.itemName}</p>
                      <p className="text-sm text-slate-500">Quantity: {item.quantity}</p>
                    </div>
                    <p className="font-bold">PKR {(item.quantity * item.soldPrice).toFixed(2)}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex justify-between text-lg font-bold">
                <span>Grand Total</span>
                <span>PKR {receipt.items.reduce((sum, item) => sum + item.quantity * item.soldPrice, 0).toFixed(2)}</span>
              </div>
            </div>
            <div className="mt-6 flex gap-3">
              <button type="button" onClick={() => setReceipt(null)} className="flex-1 rounded-lg border border-slate-300 px-4 py-2 font-medium">
                Close
              </button>
              <button type="button" onClick={() => window.print()} className="flex-1 rounded-lg bg-slate-900 px-4 py-2 font-medium text-white">
                Print
              </button>
              <button
                type="button"
                onClick={() => void shareReceiptPdf()}
                className="flex-1 rounded-lg bg-green-600 px-4 py-2 font-medium text-white"
              >
                Share PDF
              </button>
              <button
                type="button"
                onClick={downloadReceiptPdf}
                className="flex-1 rounded-lg bg-blue-600 px-4 py-2 font-medium text-white"
              >
                Download PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default App;
