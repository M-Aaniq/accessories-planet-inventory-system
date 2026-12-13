import React, { useState } from 'react';
import type { Accessory, Transaction } from '../types';
import { Package, TrendingUp, TrendingDown, AlertCircle, Wallet, Edit } from 'lucide-react';

interface DashboardProps {
  accessories: Accessory[];
  transactions: Transaction[];
  summary: {
    totalTransactions: number;
    totalRevenue: number;
    costOfGoodsSold: number;
  };
  onEditTransaction?: (id: string, quantity: number, price: number, customerName?: string) => void;
  privacyMode?: boolean;
}

export const Dashboard: React.FC<DashboardProps> = ({ accessories, transactions, summary, onEditTransaction, privacyMode = false }) => {
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [editQuantity, setEditQuantity] = useState('1');
  const [editPrice, setEditPrice] = useState('0.00');
  const [editCustomerName, setEditCustomerName] = useState('');
  const totalStock = accessories.reduce((sum, item) => sum + item.stock, 0);
  const lowStockItems = accessories.filter(item => item.stock < 2);
  
  const recentTransactions = transactions;
  const { totalRevenue, costOfGoodsSold } = summary;

  // Total value of items currently sitting in stock
  const inventoryValue = accessories.reduce((sum, item) => sum + (item.stock * (item.purchasePrice || 0)), 0);

  const expectedBalance = totalRevenue; // Total Income (Profit + Costing)
  const netProfit = totalRevenue - costOfGoodsSold;

  if (privacyMode) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h2 className="text-3xl font-light text-brand-light tracking-wide">Available Products</h2>
        <div className="glass-panel overflow-hidden">
          {accessories.length > 0 ? (
            <div className="divide-y divide-white/5">
              {accessories.map(item => (
                <div key={item.id} className="flex items-center justify-between gap-4 p-5">
                  <div>
                    <p className="font-medium text-brand-light">{item.name}</p>
                    <p className="mt-1 text-xs text-brand-silver">{item.stock} {item.stock === 1 ? 'piece' : 'pieces'} available</p>
                  </div>
                  <p className={`whitespace-nowrap rounded-lg border px-3 py-1 text-sm font-bold ${item.stock < 2 ? 'border-red-500/30 bg-red-500/10 text-red-400' : 'border-brand-cyan/30 bg-brand-cyan/10 text-brand-cyan'}`}>
                    {item.stock === 0 ? 'Out of stock' : item.stock < 2 ? 'Low Stock' : 'Available'}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="p-8 text-center text-brand-silver">No products available.</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-light text-brand-light tracking-wide">Overview</h2>
        <div className="text-sm text-brand-silver">
          Last updated: {new Date().toLocaleDateString()}
        </div>
      </div>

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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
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
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-brand-dark/30 backdrop-blur-sm rounded-2xl p-6 border border-brand-cyan/10">
          <h3 className="text-xl font-medium text-brand-light mb-6 border-b border-brand-cyan/20 pb-4">Low Stock Items</h3>
          {lowStockItems.length > 0 ? (
            <ul className="space-y-4">
              {lowStockItems.map(item => (
                <li key={item.id} className="flex justify-between items-center bg-brand-darkest/50 p-4 rounded-xl border border-white/5">
                  <span className="font-medium text-brand-light">{item.name}</span>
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
                      <div>
                        <p className="font-medium text-brand-light">{item?.name || 'Unknown Item'}</p>
                        <p className="text-xs text-brand-silver">{new Date(tx.date).toLocaleString()}</p>
                        {!isPurchase && !privacyMode && tx.customerName && (
                          <p className="text-xs text-brand-cyan/80 mt-0.5">👤 {tx.customerName}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <div className="flex flex-col items-end">
                        <span className={`font-bold ${isPurchase ? 'text-brand-cyan drop-shadow-[0_0_5px_rgba(0,212,255,0.5)]' : 'text-brand-silver'}`}>
                          {isPurchase ? '+' : '-'}{tx.quantity}
                        </span>
                        <span className="text-xs text-brand-silver mt-1">
                          PKR {privacyMode ? '***' : ((tx.price || 0) * tx.quantity).toFixed(2)}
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
