import React, { useState } from 'react';
import { isPendingPayment } from '../types';
import type { Accessory, Category, Transaction } from '../types';
import { Package, TrendingUp, TrendingDown, AlertCircle, Wallet, Edit, Search, ShoppingCart, Clock3 } from 'lucide-react';
import { matchesSearchTerms } from '../utils/search';
import { AccessoryThumbnail } from './AccessoryThumbnail';

interface DashboardProps {
  accessories: Accessory[];
  categories: Category[];
  transactions: Transaction[];
  pendingTransactions: Transaction[];
  summary: {
    totalTransactions: number;
    totalRevenue: number;
    costOfGoodsSold: number;
    pendingPaymentCount: number;
  };
  onGoToInventory: () => void;
  onGoToPendingPayments: () => void;
  onEditTransaction?: (id: string, quantity: number, price: number, customerName?: string) => void;
  privacyMode?: boolean;
}

export const Dashboard: React.FC<DashboardProps> = ({
  accessories,
  categories,
  transactions,
  pendingTransactions,
  summary,
  onGoToInventory,
  onGoToPendingPayments,
  onEditTransaction,
  privacyMode = false
}) => {
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [editQuantity, setEditQuantity] = useState('1');
  const [editPrice, setEditPrice] = useState('0.00');
  const [editCustomerName, setEditCustomerName] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [searchCategoryId, setSearchCategoryId] = useState('all');
  const totalStock = accessories.reduce((sum, item) => sum + item.stock, 0);
  const lowStockItems = accessories.filter(item => item.stock < 2);
  const categoryNames = new Map(categories.map(category => [category.id, category.name]));
  const filteredAccessories = accessories.filter(item => {
    const categoryName = categoryNames.get(item.categoryId) || '';
    const matchesCategory = searchCategoryId === 'all' || item.categoryId === searchCategoryId;
    const matchesSearch = matchesSearchTerms(productSearch, item.name, categoryName);
    return matchesCategory && matchesSearch;
  });
  const productSearchField = (
    <div className="flex w-full max-w-3xl flex-col gap-3 sm:flex-row">
      <div className="relative min-w-0 flex-1">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-cyan/50" size={18} />
        <input
          type="search"
          aria-label="Search products by name or category"
          placeholder="Search products by name or category..."
          value={productSearch}
          onChange={event => setProductSearch(event.target.value)}
          className="glass-input w-full pl-10"
        />
      </div>
      <select
        aria-label="Filter products by category"
        value={searchCategoryId}
        onChange={event => setSearchCategoryId(event.target.value)}
        className="glass-input w-full appearance-none bg-brand-darkest text-sm text-brand-light sm:w-56"
      >
        <option value="all" className="bg-brand-dark">All Categories</option>
        {categories.map(category => (
          <option key={category.id} value={category.id} className="bg-brand-dark">{category.name}</option>
        ))}
      </select>
    </div>
  );
  const renderProductRows = (items: Accessory[]) => items.map(item => (
    <div key={item.id} className="flex items-center justify-between gap-4 p-5">
      <div className="flex min-w-0 items-center gap-3">
        <AccessoryThumbnail name={item.name} imagePath={item.imagePath} className="h-16 w-16" />
        <div>
          <p className="flex flex-wrap items-baseline gap-x-2 font-medium text-brand-light">
            <span>{item.name}</span>
            <span className="text-sm font-normal text-brand-cyan/80">
              ({categoryNames.get(item.categoryId) || 'Uncategorized'})
            </span>
          </p>
          <p className="mt-1 text-xs text-brand-silver">{item.stock} {item.stock === 1 ? 'piece' : 'pieces'} available</p>
        </div>
      </div>
      <p className={`whitespace-nowrap rounded-lg border px-3 py-1 text-sm font-bold ${item.stock < 2 ? 'border-red-500/30 bg-red-500/10 text-red-400' : 'border-brand-cyan/30 bg-brand-cyan/10 text-brand-cyan'}`}>
        {item.stock === 0 ? 'Out of stock' : item.stock < 2 ? 'Low Stock' : 'Available'}
      </p>
    </div>
  ));
  
  const recentTransactions = transactions;
  const { totalRevenue, costOfGoodsSold } = summary;
  const sellProductButton = (
    <button
      type="button"
      onClick={onGoToInventory}
      className="btn-primary flex items-center justify-center gap-2 whitespace-nowrap"
    >
      <ShoppingCart size={18} />
      Sell the product
    </button>
  );

  // Total value of items currently sitting in stock
  const inventoryValue = accessories.reduce((sum, item) => sum + (item.stock * (item.purchasePrice || 0)), 0);

  const expectedBalance = totalRevenue; // Total Income (Profit + Costing)
  const netProfit = totalRevenue - costOfGoodsSold;

  if (privacyMode) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-3xl font-light text-brand-light tracking-wide">Available Products</h2>
          {sellProductButton}
        </div>
        {productSearchField}
        <div className="glass-panel overflow-hidden">
          {filteredAccessories.length > 0 ? (
            <div className="divide-y divide-white/5">{renderProductRows(filteredAccessories)}</div>
          ) : (
            <p className="p-8 text-center text-brand-silver">
              {accessories.length > 0 ? 'No products match your search.' : 'No products available.'}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-3xl font-light text-brand-light tracking-wide">Overview</h2>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="text-sm text-brand-silver">
            Last updated: {new Date().toLocaleDateString()}
          </div>
          {sellProductButton}
        </div>
      </div>

      {productSearchField}
      {(productSearch.trim() || searchCategoryId !== 'all') && (
        <div className="glass-panel overflow-hidden">
          {filteredAccessories.length > 0 ? (
            <div className="divide-y divide-white/5">{renderProductRows(filteredAccessories)}</div>
          ) : (
            <p className="p-8 text-center text-brand-silver">No products match your search.</p>
          )}
        </div>
      )}

      {/* Financial Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="bg-brand-dark/40 backdrop-blur-md rounded-2xl p-6 border border-brand-cyan/20 shadow-lg hover:border-brand-cyan/50 hover:shadow-[0_0_15px_rgba(0,212,255,0.1)] transition-all">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm text-brand-silver">Net Profit</h3>
            <TrendingUp className={netProfit >= 0 ? "text-brand-cyan" : "text-red-400"} size={18} />
          </div>
          <p className={`text-2xl font-bold ${netProfit >= 0 ? "text-brand-light" : "text-red-400"}`}>
            PKR {privacyMode ? '***' : netProfit.toFixed(2)}
          </p>
          <p className="text-xs text-brand-cyan/80 mt-1">From sold items</p>
        </div>
        
        <div className="bg-brand-dark/40 backdrop-blur-md rounded-2xl p-6 border border-brand-cyan/20 shadow-lg hover:border-brand-cyan/50 hover:shadow-[0_0_15px_rgba(0,212,255,0.1)] transition-all">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm text-brand-silver">Cost of Goods Sold</h3>
            <TrendingDown className="text-brand-silver" size={18} />
          </div>
          <p className="text-2xl font-bold text-brand-light">PKR {privacyMode ? '***' : costOfGoodsSold.toFixed(2)}</p>
          <p className="text-xs text-brand-silver mt-1">Cost of items sold</p>
        </div>

        <div className="bg-brand-dark/40 backdrop-blur-md rounded-2xl p-6 border border-brand-cyan/20 shadow-lg hover:border-brand-cyan/50 hover:shadow-[0_0_15px_rgba(0,212,255,0.1)] transition-all">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm text-brand-silver">Inventory Asset</h3>
            <Package className="text-brand-silver" size={18} />
          </div>
          <p className="text-2xl font-bold text-brand-light">PKR {privacyMode ? '***' : inventoryValue.toFixed(2)}</p>
          <p className="text-xs text-brand-cyan/80 mt-1">Value of current stock</p>
        </div>

        <div className="bg-brand-cyan/10 backdrop-blur-md rounded-2xl p-6 border border-brand-cyan/40 shadow-[0_0_15px_rgba(0,212,255,0.2)] hover:shadow-[0_0_20px_rgba(0,212,255,0.4)] transition-all">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm text-brand-cyan">Total Income (Balance)</h3>
            <Wallet className="text-brand-cyan" size={18} />
          </div>
          <p className="text-3xl font-bold text-brand-light drop-shadow-[0_0_8px_rgba(255,255,255,0.5)]">
            PKR {privacyMode ? '***' : expectedBalance.toFixed(2)}
          </p>
          <p className="text-xs text-brand-cyan mt-1">Profit + Costing of sales</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-brand-dark/40 backdrop-blur-md rounded-2xl p-6 border border-brand-cyan/20 shadow-lg hover:border-brand-cyan/50 hover:shadow-[0_0_15px_rgba(0,212,255,0.1)] transition-all">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg text-brand-silver">Total Stock</h3>
            <div className="p-3 bg-brand-cyan/10 rounded-xl border border-brand-cyan/30">
              <Package className="text-brand-cyan" size={24} />
            </div>
          </div>
          <p className="text-4xl font-bold text-brand-light drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]">{totalStock}</p>
          <p className="text-sm text-brand-cyan/80 mt-2">Units currently in inventory</p>
        </div>

        <div className="bg-brand-dark/40 backdrop-blur-md rounded-2xl p-6 border border-brand-cyan/20 shadow-lg hover:border-red-500/50 hover:shadow-[0_0_15px_rgba(239,68,68,0.1)] transition-all">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg text-brand-silver">Low Stock Alerts</h3>
            <div className="p-3 bg-red-500/10 rounded-xl border border-red-500/30">
              <AlertCircle className="text-red-400" size={24} />
            </div>
          </div>
          <p className="text-4xl font-bold text-brand-light drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]">{lowStockItems.length}</p>
          <p className="text-sm text-red-400 mt-2">Items below 2 pieces</p>
        </div>

        <div className="bg-brand-dark/40 backdrop-blur-md rounded-2xl p-6 border border-brand-cyan/20 shadow-lg hover:border-brand-cyan/50 hover:shadow-[0_0_15px_rgba(0,212,255,0.1)] transition-all">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg text-brand-silver">Recent Activity</h3>
            <div className="p-3 bg-brand-cyan/10 rounded-xl border border-brand-cyan/30">
              <TrendingUp className="text-brand-cyan" size={24} />
            </div>
          </div>
          <p className="text-4xl font-bold text-brand-light drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]">{summary.totalTransactions}</p>
          <p className="text-sm text-brand-cyan/80 mt-2">Total transactions recorded</p>
        </div>

        <button
          type="button"
          onClick={onGoToPendingPayments}
          className="bg-amber-500/10 backdrop-blur-md rounded-2xl p-6 border border-amber-400/30 text-left transition-all hover:border-amber-300/60"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg text-brand-silver">Pending Payments</h3>
            <div className="p-3 bg-amber-500/10 rounded-xl border border-amber-400/30">
              <Clock3 className="text-amber-300" size={24} />
            </div>
          </div>
          <p className="text-4xl font-bold text-brand-light">{summary.pendingPaymentCount}</p>
          <p className="text-sm text-amber-200/80 mt-2">Sales without an entered rate</p>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-brand-dark/30 backdrop-blur-sm rounded-2xl p-6 border border-brand-cyan/10">
          <h3 className="text-xl font-medium text-brand-light mb-6 border-b border-brand-cyan/20 pb-4">Low Stock Items</h3>
          {lowStockItems.length > 0 ? (
            <ul className="space-y-4">
              {lowStockItems.map(item => (
                <li key={item.id} className="flex justify-between items-center bg-brand-darkest/50 p-4 rounded-xl border border-white/5">
                  <div className="flex items-center gap-3">
                    <AccessoryThumbnail name={item.name} imagePath={item.imagePath} className="h-16 w-16" />
                    <span className="font-medium text-brand-light">{item.name}</span>
                  </div>
                  <span className="px-3 py-1 bg-red-500/20 text-red-300 border border-red-500/30 rounded-lg text-sm font-bold shadow-[0_0_10px_rgba(239,68,68,0.2)]">
                    {item.stock} {item.stock === 1 ? 'piece' : 'pieces'} left
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-brand-silver italic">All items are well stocked.</p>
          )}
        </div>

        <div className="bg-brand-dark/30 backdrop-blur-sm rounded-2xl p-6 border border-brand-cyan/10">
          <h3 className="text-xl font-medium text-brand-light mb-6 border-b border-brand-cyan/20 pb-4">Recent Transactions</h3>
          {recentTransactions.length > 0 ? (
            <ul className="space-y-4 max-h-[400px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-brand-cyan/20 scrollbar-track-transparent">
              {recentTransactions.map(tx => {
                const item = accessories.find(a => a.id === tx.accessoryId);
                const isPurchase = tx.type === 'purchase';
                return (
                  <li key={tx.id} className="flex justify-between items-center bg-brand-darkest/50 p-4 rounded-xl border border-white/5">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg border ${isPurchase ? 'bg-brand-cyan/10 border-brand-cyan/30 text-brand-cyan shadow-[0_0_8px_rgba(0,212,255,0.2)]' : 'bg-brand-dark/50 border-brand-silver/20 text-brand-silver'}`}>
                        {isPurchase ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                      </div>
                      <div className="flex items-center gap-2">
                        <AccessoryThumbnail name={item?.name || 'Unknown Item'} imagePath={item?.imagePath} className="h-16 w-16" />
                        <div>
                          <p className="font-medium text-brand-light">{item?.name || 'Unknown Item'}</p>
                          <p className="text-xs text-brand-silver">{new Date(tx.date).toLocaleString()}</p>
                          {!isPurchase && !privacyMode && tx.customerName && (
                            <p className="text-xs text-brand-cyan/80 mt-0.5">👤 {tx.customerName}</p>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <div className="flex flex-col items-end">
                        <span className={`font-bold ${isPurchase ? 'text-brand-cyan drop-shadow-[0_0_5px_rgba(0,212,255,0.5)]' : 'text-brand-silver'}`}>
                          {isPurchase ? '+' : '-'}{tx.quantity}
                        </span>
                        <span className="text-xs text-brand-silver mt-1">
                          {isPendingPayment(tx) ? 'Payment pending' : `PKR ${privacyMode ? '***' : ((tx.price || 0) * tx.quantity).toFixed(2)}`}
                        </span>
                      </div>
                      {!privacyMode && onEditTransaction && (
                        <button 
                          onClick={() => {
                            setEditingTxId(tx.id);
                            setEditQuantity(tx.quantity.toString());
                            setEditPrice((tx.price || 0).toString());
                            setEditCustomerName(tx.customerName || '');
                          }}
                          className="mt-1 flex items-center gap-1 text-xs text-brand-cyan hover:text-brand-light transition-colors"
                        >
                          <Edit size={12} /> Edit
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-brand-silver italic">No recent transactions.</p>
          )}
        </div>
      </div>

      <div className="bg-brand-dark/30 backdrop-blur-sm rounded-2xl p-6 border border-amber-400/15">
        <div className="mb-5 flex flex-col gap-3 border-b border-amber-400/20 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-xl font-medium text-brand-light">Pending Payments</h3>
            <p className="mt-1 text-sm text-brand-silver">Sales that still need a sold amount entered</p>
          </div>
          <button type="button" onClick={onGoToPendingPayments} className="text-sm font-medium text-amber-200 hover:text-brand-light">
            View all pending sales
          </button>
        </div>
        {pendingTransactions.length > 0 ? (
          <ul className="max-h-[320px] space-y-3 overflow-y-auto pr-2">
            {pendingTransactions.slice(0, 5).map(transaction => {
              const accessory = accessories.find(item => item.id === transaction.accessoryId);
              return (
                <li key={transaction.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/5 bg-brand-darkest/50 p-4">
                  <div className="flex items-center gap-3">
                    <AccessoryThumbnail name={accessory?.name || 'Unknown Item'} imagePath={accessory?.imagePath} className="h-16 w-16" />
                    <div>
                      <p className="font-medium text-brand-light">{accessory?.name || 'Unknown Item'}</p>
                      <p className="mt-1 text-xs text-brand-silver">
                        {new Date(transaction.date).toLocaleString()}
                        {!privacyMode && transaction.customerName ? ` · ${transaction.customerName}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-brand-silver">{transaction.quantity} {transaction.quantity === 1 ? 'unit' : 'units'}</span>
                    <span className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-200">
                      Amount pending
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-brand-silver italic">No sales are awaiting an amount.</p>
        )}
      </div>

      {/* Edit Transaction Modal */}
      {editingTxId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-brand-dark border border-brand-cyan/20 rounded-2xl p-6 max-w-sm w-full shadow-[0_0_20px_rgba(0,212,255,0.1)]">
            <h3 className="text-xl font-medium text-brand-light mb-4">Edit Transaction</h3>
            <p className="text-brand-silver text-sm mb-4">
              Update quantity or price. The stock will auto-update.
            </p>
            <form 
              onSubmit={(e) => {
                e.preventDefault();
                if (onEditTransaction) {
                  const editingTx = transactions.find(t => t.id === editingTxId);
                  onEditTransaction(
                    editingTxId,
                    parseInt(editQuantity, 10),
                    parseFloat(editPrice),
                    editingTx?.type === 'sale' ? editCustomerName : undefined
                  );
                }
                setEditingTxId(null);
              }} 
              className="space-y-4"
            >
              <div>
                <label className="block text-sm text-brand-silver mb-1">Quantity</label>
                <input 
                  type="number" 
                  min="1"
                  value={editQuantity}
                  onChange={e => setEditQuantity(e.target.value)}
                  className="glass-input w-full"
                  required
                />
              </div>
              <div>
                <label className="block text-sm text-brand-silver mb-1">Rate (per piece)</label>
                <input 
                  type="number" 
                  step="0.01"
                  min="0"
                  value={editPrice}
                  onChange={e => setEditPrice(e.target.value)}
                  className="glass-input w-full"
                  required
                />
              </div>
              {/* Show customer name field only for sale transactions */}
              {editingTxId && transactions.find(t => t.id === editingTxId)?.type === 'sale' && (
                <div>
                  <label className="block text-sm text-brand-silver mb-1">Customer Name <span className="text-brand-cyan/60">(optional)</span></label>
                  <input 
                    type="text"
                    value={editCustomerName}
                    onChange={e => setEditCustomerName(e.target.value)}
                    className="glass-input w-full"
                    placeholder="e.g. Ahmed Khan"
                  />
                </div>
              )}
              <div className="flex gap-3 justify-end mt-6">
                <button 
                  type="button" 
                  onClick={() => setEditingTxId(null)}
                  className="px-4 py-2 rounded-lg border border-brand-silver/20 text-brand-silver hover:bg-white/5 transition-all"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="btn-primary py-2"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
