import { useState, useEffect } from 'react';
import type { FormEvent } from 'react';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { InventoryManager } from './components/InventoryManager';
import { CategoryManager } from './components/CategoryManager';
import { SoldHistory } from './components/SoldHistory';
import { PendingPayments } from './components/PendingPayments';
import { AccessoryThumbnail } from './components/AccessoryThumbnail';
import { getAccessoryImageUrl } from './utils/images';
import type { Accessory, Category, Transaction } from './types';

const API_BASE = `http://${window.location.hostname}:5000/api`;

interface DashboardData {
  summary: {
    totalTransactions: number;
    totalRevenue: number;
    costOfGoodsSold: number;
    pendingPaymentCount: number;
  };
  recentTransactions: Transaction[];
  pendingTransactions: Transaction[];
}

interface ReceiptData {
  transactionId: string;
  customerName: string | null;
  date: string;
  items: Array<{ itemName: string; quantity: number; soldPrice: number; imagePath?: string | null }>;
}

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [accessories, setAccessories] = useState<Accessory[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [pendingTransactions, setPendingTransactions] = useState<Transaction[]>([]);
  const [dashboardData, setDashboardData] = useState<DashboardData>({
    summary: { totalTransactions: 0, totalRevenue: 0, costOfGoodsSold: 0, pendingPaymentCount: 0 },
    recentTransactions: [],
    pendingTransactions: []
  });
  const [privacyMode, setPrivacyMode] = useState(true);
  const [showPrivacyPrompt, setShowPrivacyPrompt] = useState(false);
  const [privacyPassword, setPrivacyPassword] = useState('');
  const [privacyError, setPrivacyError] = useState('');
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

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

  const fetchPendingTransactions = async () => {
    try {
      const txRes = await apiRequest('/transactions?status=pending');
      setPendingTransactions(txRes);
    } catch (error) {
      console.error('Failed to fetch pending payments:', error);
      window.alert(error instanceof Error ? error.message : 'Failed to load pending payments.');
    }
  };

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    if (tab === 'soldHistory') {
      void fetchTransactions();
    }
    if (tab === 'pendingPayments') {
      void fetchPendingTransactions();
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
      if (activeTab === 'pendingPayments') await fetchPendingTransactions();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Failed to edit transaction.');
    }
  };

  const handleUndoSale = async (txId: string) => {
    try {
      await apiRequest(`/transactions/${txId}`, { method: 'DELETE' });
      await fetchData();
      if (activeTab === 'soldHistory') await fetchTransactions();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Failed to undo sale.');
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

  const handleAddNewItem = async (
    name: string,
    categoryId: string,
    initialStock: number,
    purchasePrice: number,
    imageData?: string
  ): Promise<boolean> => {
    try {
      await apiRequest('/accessories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, categoryId, stock: initialStock, purchasePrice, imageData })
      });
      await fetchData();
      return true;
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Failed to add accessory.');
      return false;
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

  const handleEditItem = async (
    id: string,
    name: string,
    categoryId: string,
    imageData?: string | null
  ): Promise<boolean> => {
    try {
      await apiRequest(`/accessories/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, categoryId, imageData })
      });
      await fetchData();
      return true;
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Failed to edit accessory.');
      return false;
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

  const createReceiptPdf = async (receiptData: ReceiptData) => {
    const { jsPDF } = await import('jspdf');
    const logo = new Image();
    const logoData = await new Promise<string>((resolve, reject) => {
      logo.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 420;
        canvas.height = 300;
        const context = canvas.getContext('2d');
        if (!context) {
          reject(new Error('Could not prepare the Accessories Planet logo for the receipt.'));
          return;
        }
        context.drawImage(logo, 420, 320, 420, 300, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png'));
      };
      logo.onerror = () => reject(new Error('Could not load the Accessories Planet logo.'));
      logo.src = '/logo.png';
    });
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 16;
    const contentWidth = pageWidth - margin * 2;
    const colors = {
      dark: [18, 24, 36] as const,
      darkest: [7, 9, 15] as const,
      cyan: [0, 212, 255] as const,
      light: [248, 249, 250] as const,
      silver: [160, 170, 184] as const,
      text: [35, 44, 58] as const,
      muted: [105, 117, 132] as const,
      border: [218, 228, 235] as const,
      cyanTint: [231, 249, 254] as const
    };
    const date = new Date(receiptData.date);
    const total = receiptData.items.reduce((sum, item) => sum + item.quantity * item.soldPrice, 0);
    const receiptImageCache = new Map<string, Promise<string>>();
    const loadReceiptImage = (imagePath: string) => {
      let imagePromise = receiptImageCache.get(imagePath);
      if (!imagePromise) {
        imagePromise = (async () => {
          const imageUrl = getAccessoryImageUrl(imagePath);
          if (!imageUrl) throw new Error('Could not locate an item image for the receipt.');
          const response = await fetch(imageUrl);
          if (!response.ok) throw new Error(`Could not load an item image for the receipt (${response.status}).`);

          const objectUrl = URL.createObjectURL(await response.blob());
          try {
            const image = await new Promise<HTMLImageElement>((resolve, reject) => {
              const loadedImage = new Image();
              loadedImage.onload = () => resolve(loadedImage);
              loadedImage.onerror = () => reject(new Error('Could not decode an item image for the receipt.'));
              loadedImage.src = objectUrl;
            });
            const canvas = document.createElement('canvas');
            canvas.width = 160;
            canvas.height = 160;
            const context = canvas.getContext('2d');
            if (!context) throw new Error('Could not prepare an item image for the receipt.');

            const scale = Math.max(160 / image.naturalWidth, 160 / image.naturalHeight);
            const width = image.naturalWidth * scale;
            const height = image.naturalHeight * scale;
            context.drawImage(image, (160 - width) / 2, (160 - height) / 2, width, height);
            return canvas.toDataURL('image/png');
          } finally {
            URL.revokeObjectURL(objectUrl);
          }
        })();
        receiptImageCache.set(imagePath, imagePromise);
      }
      return imagePromise;
    };

    const drawHeader = (continued: boolean) => {
      doc.setFillColor(...colors.dark);
      doc.rect(0, 0, pageWidth, 49, 'F');
      doc.setFillColor(...colors.cyan);
      doc.rect(0, 47.5, pageWidth, 1.5, 'F');
      doc.setFillColor(...colors.darkest);
      doc.roundedRect(margin, 12, 24, 20, 2, 2, 'F');
      doc.addImage(logoData, 'PNG', margin + 1, 14.15, 22, 15.7);
      doc.setDrawColor(...colors.cyan);
      doc.setLineWidth(0.35);
      doc.roundedRect(margin, 12, 24, 20, 2, 2, 'S');
      doc.setFontSize(19);
      doc.setTextColor(...colors.light);
      doc.text('Accessories Planet', margin + 27, 21);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...colors.silver);
      doc.text(continued ? 'CUSTOMER RECEIPT  |  CONTINUED' : 'CUSTOMER RECEIPT', margin + 27, 29);
      doc.setFontSize(8);
      doc.text(
        Number.isNaN(date.getTime()) ? receiptData.date : date.toLocaleString(),
        margin + 27,
        37
      );
      doc.setFillColor(...colors.cyan);
      doc.roundedRect(pageWidth - margin - 42, 13, 42, 9, 2, 2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...colors.darkest);
      doc.text('PAYMENT RECEIPT', pageWidth - margin - 21, 19, { align: 'center' });
    };

    const drawTableHeader = (y: number) => {
      doc.setFillColor(...colors.dark);
      doc.roundedRect(margin, y, contentWidth, 10, 2, 2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...colors.cyan);
      doc.text('ITEM', margin + 5, y + 6.5);
      doc.text('QTY', 130, y + 6.5, { align: 'center' });
      doc.text('UNIT PRICE', 157, y + 6.5, { align: 'right' });
      doc.text('AMOUNT', pageWidth - margin - 4, y + 6.5, { align: 'right' });
      return y + 10;
    };

    const drawFooter = (pageNumber: number, pageCount: number) => {
      doc.setDrawColor(...colors.border);
      doc.setLineWidth(0.3);
      doc.line(margin, pageHeight - 15, pageWidth - margin, pageHeight - 15);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...colors.muted);
      doc.text('Thank you for shopping with Accessories Planet', margin, pageHeight - 9);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...colors.dark);
      doc.text(`PAGE ${pageNumber} / ${pageCount}`, pageWidth - margin, pageHeight - 9, { align: 'right' });
    };

    drawHeader(false);
    let y = 57;
    doc.setFillColor(...colors.light);
    doc.setDrawColor(...colors.border);
    doc.roundedRect(margin, y, contentWidth, 25, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...colors.cyan);
    doc.text('CUSTOMER', margin + 5, y + 7);
    doc.setFontSize(10);
    doc.setTextColor(...colors.text);
    doc.text(doc.splitTextToSize(receiptData.customerName || 'Valued customer', 100)[0], margin + 5, y + 15);
    doc.setFontSize(7);
    doc.setTextColor(...colors.muted);
    doc.text('RECEIPT REFERENCE', pageWidth - margin - 5, y + 7, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...colors.text);
    doc.text(doc.splitTextToSize(receiptData.transactionId, 68)[0], pageWidth - margin - 5, y + 15, { align: 'right' });
    y = drawTableHeader(y + 32);

    for (const [index, item] of receiptData.items.entries()) {
      const itemLines = doc.splitTextToSize(item.itemName, 78);
      const rowHeight = Math.max(20, itemLines.length * 4.5 + 6);
      if (y + rowHeight > pageHeight - 35) {
        doc.addPage();
        drawHeader(true);
        y = drawTableHeader(58);
      }

      if (index % 2 === 0) {
        doc.setFillColor(...colors.cyanTint);
        doc.roundedRect(margin, y, contentWidth, rowHeight, 1.5, 1.5, 'F');
      }
      if (item.imagePath) {
        doc.addImage(await loadReceiptImage(item.imagePath), 'PNG', margin + 2, y + 2, 16, 16);
      } else {
        doc.setFillColor(...colors.cyanTint);
        doc.roundedRect(margin + 2, y + 2, 16, 16, 1, 1, 'F');
        doc.setFontSize(7);
        doc.setTextColor(...colors.muted);
        doc.text('NO IMAGE', margin + 10, y + 11, { align: 'center' });
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...colors.text);
      doc.text(itemLines, margin + 21, y + 5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...colors.muted);
      doc.text(String(item.quantity), 130, y + 6, { align: 'center' });
      doc.text(item.soldPrice > 0 ? `PKR ${item.soldPrice.toFixed(2)}` : 'PENDING', 157, y + 6, { align: 'right' });
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...colors.dark);
      doc.text(item.soldPrice > 0 ? `PKR ${(item.quantity * item.soldPrice).toFixed(2)}` : 'PENDING', pageWidth - margin - 4, y + 6, { align: 'right' });
      y += rowHeight + 1;
    }

    if (y + 27 > pageHeight - 24) {
      doc.addPage();
      drawHeader(true);
      y = 58;
    }
    doc.setFillColor(...colors.dark);
    doc.roundedRect(margin, y + 4, contentWidth, 22, 2, 2, 'F');
    doc.setFillColor(...colors.cyan);
    doc.roundedRect(margin, y + 4, 2, 22, 1, 1, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...colors.silver);
    doc.text('TOTAL OF ENTERED AMOUNTS', margin + 7, y + 13);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(...colors.light);
    doc.text(`PKR ${total.toFixed(2)}`, pageWidth - margin - 6, y + 19, { align: 'right' });

    const pageCount = doc.getNumberOfPages();
    for (let page = 1; page <= pageCount; page += 1) {
      doc.setPage(page);
      drawFooter(page, pageCount);
    }
    return doc;
  };

  const downloadReceiptPdf = async () => {
    if (!receipt) return;
    try {
      (await createReceiptPdf(receipt)).save(`Accessories-Planet-Receipt-${receipt.transactionId}.pdf`);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Failed to create receipt PDF.');
    }
  };

  const shareReceiptPdf = async (receiptData: ReceiptData) => {
    const doc = await createReceiptPdf(receiptData);
    const pdfBlob = doc.output('blob');
    const file = new File([pdfBlob], `Accessories-Planet-Receipt-${receiptData.transactionId}.pdf`, { type: 'application/pdf' });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: 'Accessories Planet Receipt',
        files: [file]
      });
    } else {
      doc.save(`Accessories-Planet-Receipt-${receiptData.transactionId}.pdf`);
      window.open('https://wa.me/', '_blank', 'noopener,noreferrer');
    }
  };

  const handleShareSaleReceipt = async (transaction: Transaction) => {
    try {
      const billTransactions = transaction.billId
        ? transactions.filter(item => item.billId === transaction.billId)
        : [transaction];
      await shareReceiptPdf({
        transactionId: transaction.billId || transaction.id,
        customerName: transaction.customerName || null,
        date: transaction.date,
        items: billTransactions.map(item => ({
          itemName: accessories.find(accessory => accessory.id === item.accessoryId)?.name || 'Deleted Item',
          quantity: item.quantity,
          soldPrice: item.price || 0,
          imagePath: accessories.find(accessory => accessory.id === item.accessoryId)?.imagePath
        }))
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      window.alert(error instanceof Error ? error.message : 'Failed to share receipt PDF.');
    }
  };

  const shareCurrentReceipt = async () => {
    if (!receipt) return;
    try {
      await shareReceiptPdf(receipt);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      window.alert(error instanceof Error ? error.message : 'Failed to share receipt PDF.');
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
            pendingTransactions={dashboardData.pendingTransactions}
            summary={dashboardData.summary}
            onGoToInventory={() => handleTabChange('inventory')}
            onGoToPendingPayments={() => handleTabChange('pendingPayments')}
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
            onShareReceipt={handleShareSaleReceipt}
            onUndoSale={handleUndoSale}
            privacyMode={privacyMode}
          />
        )}
        {activeTab === 'pendingPayments' && (
          <PendingPayments
            accessories={accessories}
            categories={categories}
            transactions={pendingTransactions}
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
                    <div className="flex items-center gap-3">
                      <AccessoryThumbnail name={item.itemName} imagePath={item.imagePath} className="h-16 w-16" />
                      <div>
                      <p className="font-semibold">{item.itemName}</p>
                      <p className="text-sm text-slate-500">Quantity: {item.quantity}</p>
                      </div>
                    </div>
                    <p className="font-bold">{item.soldPrice > 0 ? `PKR ${(item.quantity * item.soldPrice).toFixed(2)}` : 'Payment pending'}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex justify-between text-lg font-bold">
                <span>Total of entered amounts</span>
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
                onClick={() => void shareCurrentReceipt()}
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
