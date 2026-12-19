import React, { useState, useMemo } from 'react';
import { isPendingPayment } from '../types';
import type { Accessory, Category, Transaction } from '../types';
import { Search, User, Calendar, Filter, X, Receipt, Edit2, Save, AlertTriangle, Share2, RotateCcw } from 'lucide-react';
import { matchesSearchTerms } from '../utils/search';
import { AccessoryThumbnail } from './AccessoryThumbnail';

interface SoldHistoryProps {
  accessories: Accessory[];
  categories: Category[];
  transactions: Transaction[];
  onEditTransaction?: (id: string, quantity: number, price: number, customerName?: string) => void;
  onShareReceipt?: (transaction: Transaction) => void | Promise<void>;
  onUndoSale?: (id: string) => void | Promise<void>;
  privacyMode?: boolean;
}

interface EditState {
  txId: string;
  quantity: string;
  price: string;
  customerName: string;
}

export const SoldHistory: React.FC<SoldHistoryProps> = ({
  accessories,
  categories,
  transactions,
  onEditTransaction,
  onShareReceipt,
  onUndoSale,
  privacyMode = false,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCustomer, setFilterCustomer] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [editState, setEditState] = useState<EditState | null>(null);
  const [undoingTxId, setUndoingTxId] = useState<string | null>(null);
  const [undoConfirmation, setUndoConfirmation] = useState<{ transaction: Transaction; itemName: string } | null>(null);

  // Only sale transactions, sorted newest first
  const salesOnly = useMemo(() =>
    transactions
      .filter(tx => tx.type === 'sale' && !isPendingPayment(tx))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [transactions]
  );

  // All unique customer names for suggestions
  const customerNames = useMemo(() => {
    const names = salesOnly
      .map(tx => tx.customerName)
      .filter((n): n is string => !!n && n.trim() !== '');
    return [...new Set(names)].sort();
  }, [salesOnly]);

  // Apply filters
  const filteredSales = useMemo(() => {
    return salesOnly.filter(tx => {
      const item = accessories.find(a => a.id === tx.accessoryId);

      const matchesSearch = matchesSearchTerms(searchQuery, item?.name, tx.customerName);

      const matchesCustomer =
        !filterCustomer ||
        tx.customerName?.toLowerCase().includes(filterCustomer.toLowerCase());

      const matchesCategory =
        filterCategory === 'all' || item?.categoryId === filterCategory;

      const txDate = new Date(tx.date);
      const matchesFrom = !dateFrom || txDate >= new Date(dateFrom);
      const matchesTo = !dateTo || txDate <= new Date(dateTo + 'T23:59:59');

      return matchesSearch && matchesCustomer && matchesCategory && matchesFrom && matchesTo;
    });
  }, [salesOnly, searchQuery, filterCustomer, filterCategory, dateFrom, dateTo, accessories]);

  const filteredSaleGroups = useMemo(() => {
    const groups = new Map<string, Transaction[]>();
    for (const transaction of filteredSales) {
      const billKey = transaction.billId || transaction.id;
      const group = groups.get(billKey);
      if (group) group.push(transaction);
      else groups.set(billKey, [transaction]);
    }
    return [...groups.entries()].map(([billKey, group]) => ({ billKey, transactions: group }));
  }, [filteredSales]);

  // Summary stats from filtered results
  const totalRevenue = filteredSales.reduce((sum, tx) => sum + (tx.quantity * (tx.price || 0)), 0);
  const totalUnitsSold = filteredSales.reduce((sum, tx) => sum + tx.quantity, 0);
  const totalCogs = filteredSales.reduce((sum, tx) => {
    const item = accessories.find(a => a.id === tx.accessoryId);
    return sum + (tx.quantity * (item?.purchasePrice || 0));
  }, 0);
  const totalProfit = totalRevenue - totalCogs;

  const hasFilters = searchQuery || filterCustomer || filterCategory !== 'all' || dateFrom || dateTo;

  const clearFilters = () => {
    setSearchQuery('');
    setFilterCustomer('');
    setFilterCategory('all');
    setDateFrom('');
    setDateTo('');
  };

  const openEdit = (tx: Transaction) => {
    setEditState({
      txId: tx.id,
      quantity: tx.quantity.toString(),
      price: (tx.price || 0).toFixed(2),
      customerName: tx.customerName || '',
    });
  };

  const closeEdit = () => setEditState(null);

  const submitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editState || !onEditTransaction) return;
    onEditTransaction(
      editState.txId,
      parseInt(editState.quantity, 10),
      parseFloat(editState.price),
      editState.customerName.trim() || undefined
    );
    setEditState(null);
  };

  const confirmUndoSale = async () => {
    if (!onUndoSale || !undoConfirmation) return;
    const transaction = undoConfirmation.transaction;
    setUndoingTxId(transaction.id);
    try {
      await onUndoSale(transaction.id);
      setUndoConfirmation(null);
    } finally {
      setUndoingTxId(null);
    }
  };

  // Get the tx being edited (for the preview panel in modal)
  const editingTx = editState ? transactions.find(t => t.id === editState.txId) : null;
  const editingItem = editingTx ? accessories.find(a => a.id === editingTx.accessoryId) : null;

  // Live preview calculation inside modal
  const editPreviewQty = parseInt(editState?.quantity || '0', 10) || 0;
  const editPreviewPrice = parseFloat(editState?.price || '0') || 0;
  const editPreviewTotal = editPreviewQty * editPreviewPrice;
  const editPreviewCost = editPreviewQty * (editingItem?.purchasePrice || 0);
  const editPreviewProfit = editPreviewTotal - editPreviewCost;

  return (
    <div className="space-y-6 animate-fade-in">

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-light text-brand-light tracking-wide">Sold History</h2>
          <p className="text-sm text-brand-silver mt-1">Complete record of all sales with customer details</p>
        </div>
        {hasFilters && (
          <button
            onClick={clearFilters}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10 transition-all text-sm"
          >
            <X size={14} /> Clear Filters
          </button>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-brand-dark/40 backdrop-blur-md rounded-2xl p-5 border border-brand-cyan/20 hover:border-brand-cyan/40 transition-all">
          <p className="text-xs text-brand-silver mb-1">Total Revenue</p>
          <p className="text-xl font-bold text-brand-light">PKR {privacyMode ? '***' : totalRevenue.toFixed(2)}</p>
          <p className="text-xs text-brand-cyan/70 mt-1">From {filteredSaleGroups.length} bill{filteredSaleGroups.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="bg-brand-dark/40 backdrop-blur-md rounded-2xl p-5 border border-brand-cyan/20 hover:border-brand-cyan/40 transition-all">
          <p className="text-xs text-brand-silver mb-1">Net Profit</p>
          <p className={`text-xl font-bold ${totalProfit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
            PKR {privacyMode ? '***' : totalProfit.toFixed(2)}
          </p>
          <p className="text-xs text-brand-silver/70 mt-1">Revenue − Cost</p>
        </div>
        <div className="bg-brand-dark/40 backdrop-blur-md rounded-2xl p-5 border border-brand-cyan/20 hover:border-brand-cyan/40 transition-all">
          <p className="text-xs text-brand-silver mb-1">Units Sold</p>
          <p className="text-xl font-bold text-brand-light">{totalUnitsSold}</p>
          <p className="text-xs text-brand-silver/70 mt-1">Total pieces</p>
        </div>
        <div className="bg-brand-dark/40 backdrop-blur-md rounded-2xl p-5 border border-brand-cyan/20 hover:border-brand-cyan/40 transition-all">
          <p className="text-xs text-brand-silver mb-1">Unique Customers</p>
          <p className="text-xl font-bold text-brand-light">
            {new Set(filteredSales.map(tx => tx.customerName || 'Walk-in')).size}
          </p>
          <p className="text-xs text-brand-silver/70 mt-1">Named + walk-in</p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-brand-darkest/60 border border-brand-cyan/10 p-4 rounded-2xl backdrop-blur-md space-y-3">
        <div className="flex items-center gap-2 text-brand-silver text-sm mb-1">
          <Filter size={14} />
          <span>Filters</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-cyan/50" size={16} />
            <input
              type="text"
              placeholder="Search item or customer..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="glass-input w-full pl-9 text-sm"
            />
          </div>

          {/* Customer filter */}
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-cyan/50" size={16} />
            <input
              type="text"
              list="customer-list"
              placeholder="Filter by customer..."
              value={filterCustomer}
              onChange={e => setFilterCustomer(e.target.value)}
              className="glass-input w-full pl-9 text-sm"
            />
            <datalist id="customer-list">
              {customerNames.map(name => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>

          {/* Category */}
          <select
            value={filterCategory}
            onChange={e => setFilterCategory(e.target.value)}
            className="glass-input w-full text-brand-light bg-brand-darkest appearance-none text-sm"
          >
            <option value="all" className="bg-brand-dark">All Categories</option>
            {categories.map(cat => (
              <option key={cat.id} value={cat.id} className="bg-brand-dark">{cat.name}</option>
            ))}
          </select>

          {/* Date Range */}
          <div className="flex gap-2">
            <input
              type="date"
              value={dateFrom}
              onChange={e => setDateFrom(e.target.value)}
              className="glass-input w-full text-sm text-brand-silver"
              title="From date"
            />
            <input
              type="date"
              value={dateTo}
              onChange={e => setDateTo(e.target.value)}
              className="glass-input w-full text-sm text-brand-silver"
              title="To date"
            />
          </div>
        </div>
      </div>

      {/* Sales Table */}
      <div className="glass-panel overflow-hidden">
        <div className="overflow-x-auto">
          {filteredSaleGroups.length > 0 ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-brand-darkest/80 border-b border-brand-cyan/20">
                  <th className="p-4 text-brand-silver font-medium text-sm">
                    <div className="flex items-center gap-2"><Calendar size={14} /> Date & Time</div>
                  </th>
                  <th className="p-4 text-brand-silver font-medium text-sm">Items</th>
                  <th className="p-4 text-brand-silver font-medium text-sm">Categories</th>
                  <th className="p-4 text-brand-silver font-medium text-sm">
                    <div className="flex items-center gap-2"><User size={14} /> Customer</div>
                  </th>
                  <th className="p-4 text-brand-silver font-medium text-sm text-center">Units</th>
                  <th className="p-4 text-brand-silver font-medium text-sm text-right">Rates</th>
                  <th className="p-4 text-brand-silver font-medium text-sm text-right">Total Sale</th>
                  <th className="p-4 text-brand-silver font-medium text-sm text-right">Profit</th>
                  {!privacyMode && (onEditTransaction || onShareReceipt || onUndoSale) && (
                    <th className="p-4 text-brand-silver font-medium text-sm text-center">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {filteredSaleGroups.map(({ billKey, transactions: billTransactions }, idx) => {
                  const tx = billTransactions[0];
                  const billTotal = billTransactions.reduce((sum, item) => sum + item.quantity * (item.price || 0), 0);
                  const billCost = billTransactions.reduce((sum, item) => {
                    const accessory = accessories.find(entry => entry.id === item.accessoryId);
                    return sum + item.quantity * (accessory?.purchasePrice || 0);
                  }, 0);
                  const billProfit = billTotal - billCost;
                  const isBeingEdited = billTransactions.some(item => editState?.txId === item.id);

                  return (
                    <tr
                      key={billKey}
                      className={`border-b border-white/5 transition-colors ${
                        isBeingEdited
                          ? 'bg-brand-cyan/10 border-brand-cyan/30'
                          : idx % 2 === 0
                          ? 'hover:bg-brand-cyan/5'
                          : 'bg-white/[0.02] hover:bg-brand-cyan/5'
                      }`}
                    >
                      <td className="p-4">
                        <p className="text-brand-light text-sm font-medium">
                          {new Date(tx.date).toLocaleDateString('en-PK', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </p>
                        <p className="text-brand-silver text-xs mt-0.5">
                          {new Date(tx.date).toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </td>
                      <td className="p-4">
                        <div className="space-y-2">
                          {billTransactions.map(itemTransaction => {
                            const accessory = accessories.find(entry => entry.id === itemTransaction.accessoryId);
                            return (
                              <div key={itemTransaction.id} className="flex items-center gap-2">
                                <AccessoryThumbnail name={accessory?.name || 'Deleted Item'} imagePath={accessory?.imagePath} className="h-12 w-12" />
                                <div>
                                  <span className="text-brand-light font-medium text-sm">
                                    {accessory?.name || <span className="text-red-400 italic">Deleted Item</span>}
                                  </span>
                                  <p className="text-xs text-brand-silver">
                                    {itemTransaction.quantity} × PKR {(itemTransaction.price || 0).toFixed(2)}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-col items-start gap-1">
                          {[...new Set(billTransactions.map(itemTransaction => {
                            const accessory = accessories.find(entry => entry.id === itemTransaction.accessoryId);
                            return categories.find(category => category.id === accessory?.categoryId)?.name || '—';
                          }))].map(categoryName => (
                            <span key={categoryName} className="px-2 py-1 bg-brand-cyan/10 text-brand-cyan border border-brand-cyan/20 rounded-lg text-xs font-medium">
                              {categoryName}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="p-4">
                        {privacyMode ? (
                          <span className="text-brand-silver/50 text-sm italic">Hidden</span>
                        ) : tx.customerName ? (
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-brand-cyan/20 border border-brand-cyan/30 flex items-center justify-center flex-shrink-0">
                              <span className="text-brand-cyan text-xs font-bold">
                                {tx.customerName.charAt(0).toUpperCase()}
                              </span>
                            </div>
                            <span className="text-brand-light text-sm">{tx.customerName}</span>
                          </div>
                        ) : (
                          <span className="text-brand-silver/50 text-sm italic">Walk-in</span>
                        )}
                      </td>
                      <td className="p-4 text-center">
                        <span className="px-3 py-1 rounded-lg bg-brand-darkest border border-white/10 text-brand-light text-sm font-bold">
                          {billTransactions.reduce((sum, item) => sum + item.quantity, 0)}
                        </span>
                      </td>
                      <td className="p-4 text-right text-brand-silver text-sm">
                        {billTransactions.map(item => (
                          <p key={item.id}>PKR {(item.price || 0).toFixed(2)}</p>
                        ))}
                      </td>
                      <td className="p-4 text-right">
                        <span className="text-brand-light font-semibold text-sm">
                          PKR {billTotal.toFixed(2)}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <span className={`font-semibold text-sm ${privacyMode ? 'text-brand-silver' : billProfit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                          {privacyMode ? '***' : `${billProfit >= 0 ? '+' : ''}PKR ${billProfit.toFixed(2)}`}
                        </span>
                      </td>
                      {!privacyMode && (onEditTransaction || onShareReceipt || onUndoSale) && (
                        <td className="p-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            {onShareReceipt && (
                              <button
                                onClick={() => void onShareReceipt(tx)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-brand-cyan/10 border border-brand-cyan/30 text-brand-cyan hover:bg-brand-cyan/20 hover:border-brand-cyan/60 transition-all"
                                title="Share receipt PDF for this bill"
                              >
                                <Share2 size={12} />
                                Share PDF
                              </button>
                            )}
                            <div className="flex flex-col gap-1">
                              {billTransactions.map(itemTransaction => {
                                const accessory = accessories.find(entry => entry.id === itemTransaction.accessoryId);
                                return (
                                  <div key={itemTransaction.id} className="flex items-center gap-1">
                                    {onEditTransaction && (
                                      <button
                                        onClick={() => openEdit(itemTransaction)}
                                        className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium transition-all ${
                                          editState?.txId === itemTransaction.id
                                            ? 'bg-brand-cyan/30 text-brand-cyan border border-brand-cyan/50'
                                            : 'bg-brand-dark/60 border border-brand-cyan/20 text-brand-cyan hover:bg-brand-cyan/20'
                                        }`}
                                        title={`Edit ${accessory?.name || 'sale item'}`}
                                      >
                                        <Edit2 size={12} />
                                        Edit
                                      </button>
                                    )}
                                      {onUndoSale && (
                                        <button
                                          onClick={() => setUndoConfirmation({
                                            transaction: itemTransaction,
                                            itemName: accessory?.name || 'Deleted Item'
                                          })}
                                          disabled={undoingTxId === itemTransaction.id}
                                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium bg-red-500/10 border border-red-500/30 text-red-300 hover:bg-red-500/20 disabled:cursor-wait disabled:opacity-60"
                                          title={`Undo ${accessory?.name || 'sale item'} and restore it to stock`}
                                        >
                                          <RotateCcw size={12} />
                                          {undoingTxId === itemTransaction.id ? 'Undoing…' : 'Undo'}
                                        </button>
                                      )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
              {/* Totals Footer */}
              <tfoot>
                <tr className="bg-brand-darkest/80 border-t-2 border-brand-cyan/30">
                  <td colSpan={4} className="p-4 text-brand-silver font-medium text-sm">
                    Showing {filteredSaleGroups.length} bill{filteredSaleGroups.length !== 1 ? 's' : ''} ({filteredSales.length} item{filteredSales.length !== 1 ? 's' : ''})
                    {hasFilters ? ' (filtered)' : ''}
                  </td>
                  <td className="p-4 text-center text-brand-light font-bold text-sm">{totalUnitsSold}</td>
                  <td className="p-4" />
                  <td className="p-4 text-right text-brand-light font-bold text-sm">{privacyMode ? '***' : `PKR ${totalRevenue.toFixed(2)}`}</td>
                  <td className={`p-4 text-right font-bold text-sm ${privacyMode ? 'text-brand-silver' : totalProfit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {privacyMode ? '***' : `${totalProfit >= 0 ? '+' : ''}PKR ${totalProfit.toFixed(2)}`}
                  </td>
                  {!privacyMode && (onEditTransaction || onShareReceipt || onUndoSale) && <td className="p-4" />}
                </tr>
              </tfoot>
            </table>
          ) : (
            <div className="flex flex-col items-center justify-center py-20 gap-4">
              <div className="p-5 rounded-2xl bg-brand-cyan/5 border border-brand-cyan/20">
                <Receipt size={40} className="text-brand-cyan/50" />
              </div>
              <p className="text-brand-silver text-lg">No sales records found</p>
              <p className="text-brand-silver/50 text-sm">
                {hasFilters ? 'Try adjusting your filters' : 'Sales will appear here once you start selling items'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ── Edit Modal ── */}
      {editState && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-brand-dark border border-brand-cyan/30 rounded-2xl shadow-[0_0_40px_rgba(0,212,255,0.15)] w-full max-w-md">

            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-brand-cyan/20">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-brand-cyan/10 border border-brand-cyan/30">
                  <Edit2 size={18} className="text-brand-cyan" />
                </div>
                <div className="flex items-center gap-2">
                  <AccessoryThumbnail
                    name={editingItem?.name || 'Unknown Item'}
                    imagePath={editingItem?.imagePath}
                    className="h-16 w-16"
                  />
                  <div>
                  <h3 className="text-lg font-semibold text-brand-light">Edit Sale Record</h3>
                  <p className="text-xs text-brand-silver mt-0.5">{editingItem?.name || 'Unknown Item'}</p>
                  </div>
                </div>
              </div>
              <button
                onClick={closeEdit}
                className="p-2 rounded-lg hover:bg-white/10 text-brand-silver hover:text-brand-light transition-all"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={submitEdit} className="p-6 space-y-4">

              {/* Stock warning note */}
              <div className="flex gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
                <AlertTriangle size={15} className="text-amber-400 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-amber-300 leading-relaxed">
                  Changing the quantity will automatically adjust the current stock level to match.
                </p>
              </div>

              {/* Quantity */}
              <div>
                <label className="block text-sm text-brand-silver mb-1.5">
                  Quantity Sold
                </label>
                <input
                  type="number"
                  min="1"
                  value={editState.quantity}
                  onChange={e => setEditState(s => s ? { ...s, quantity: e.target.value } : s)}
                  className="glass-input w-full"
                  required
                />
              </div>

              {/* Sold Rate */}
              <div>
                <label className="block text-sm text-brand-silver mb-1.5">
                  Sold Rate <span className="text-brand-silver/50">(per piece)</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={editState.price}
                  onChange={e => setEditState(s => s ? { ...s, price: e.target.value } : s)}
                  className="glass-input w-full"
                  required
                />
              </div>

              {/* Customer Name */}
              <div>
                <label className="block text-sm text-brand-silver mb-1.5">
                  Customer Name <span className="text-brand-cyan/60">(optional)</span>
                </label>
                <input
                  type="text"
                  list="edit-customer-list"
                  value={editState.customerName}
                  onChange={e => setEditState(s => s ? { ...s, customerName: e.target.value } : s)}
                  className="glass-input w-full"
                  placeholder="e.g. Ahmed Khan"
                />
                <datalist id="edit-customer-list">
                  {customerNames.map(name => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </div>

              {/* Live Preview */}
              <div className="grid grid-cols-3 gap-3 pt-2">
                <div className="bg-brand-darkest/60 border border-white/10 rounded-xl p-3 text-center">
                  <p className="text-xs text-brand-silver mb-1">Total Sale</p>
                  <p className="text-sm font-bold text-brand-light">PKR {editPreviewTotal.toFixed(2)}</p>
                </div>
                <div className="bg-brand-darkest/60 border border-white/10 rounded-xl p-3 text-center">
                  <p className="text-xs text-brand-silver mb-1">Cost</p>
                  <p className="text-sm font-bold text-brand-silver">PKR {editPreviewCost.toFixed(2)}</p>
                </div>
                <div className={`border rounded-xl p-3 text-center ${editPreviewProfit >= 0 ? 'bg-green-500/10 border-green-500/30' : 'bg-red-500/10 border-red-500/30'}`}>
                  <p className="text-xs text-brand-silver mb-1">Profit</p>
                  <p className={`text-sm font-bold ${editPreviewProfit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {editPreviewProfit >= 0 ? '+' : ''}PKR {editPreviewProfit.toFixed(2)}
                  </p>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeEdit}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-brand-silver/20 text-brand-silver hover:bg-white/5 transition-all text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 flex items-center justify-center gap-2 btn-primary py-2.5 text-sm font-medium"
                >
                  <Save size={15} />
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {undoConfirmation && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-sm rounded-2xl border border-red-500/30 bg-brand-dark p-6 shadow-2xl">
            <h3 className="text-xl font-medium text-brand-light">Undo this sale item?</h3>
            <div className="mt-4 flex items-center gap-3">
              <AccessoryThumbnail
                name={undoConfirmation.itemName}
                imagePath={accessories.find(item => item.id === undoConfirmation.transaction.accessoryId)?.imagePath}
                className="h-16 w-16"
              />
              <p className="text-sm text-brand-silver">
                Return {undoConfirmation.transaction.quantity} {undoConfirmation.itemName} to stock?
              </p>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setUndoConfirmation(null)}
                className="rounded-lg border border-brand-silver/20 px-4 py-2 text-brand-silver"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmUndoSale()}
                disabled={undoingTxId === undoConfirmation.transaction.id}
                className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2 text-red-300 disabled:opacity-50"
              >
                {undoingTxId === undoConfirmation.transaction.id ? 'Undoing…' : 'Undo Sale'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
