import React, { useState } from 'react';
import type { Accessory, Category, Transaction } from '../types';
import { CalendarClock, CircleDollarSign } from 'lucide-react';
import { AccessoryThumbnail } from './AccessoryThumbnail';

interface PendingPaymentsProps {
  accessories: Accessory[];
  categories: Category[];
  transactions: Transaction[];
  onEditTransaction: (id: string, quantity: number, price: number, customerName?: string) => void;
  privacyMode?: boolean;
}

export const PendingPayments: React.FC<PendingPaymentsProps> = ({
  accessories,
  categories,
  transactions,
  onEditTransaction,
  privacyMode = false,
}) => {
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [rate, setRate] = useState('');
  const pendingTransactions = transactions
    .filter(transaction => transaction.type === 'sale' && (transaction.price || 0) <= 0)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const pendingUnits = pendingTransactions.reduce((sum, transaction) => sum + transaction.quantity, 0);

  const submitRate = (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingTransaction || !rate.trim()) return;
    const price = Number(rate);
    if (!Number.isFinite(price) || price <= 0) return;
    onEditTransaction(
      editingTransaction.id,
      editingTransaction.quantity,
      price,
      editingTransaction.customerName || undefined
    );
    setEditingTransaction(null);
    setRate('');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h2 className="text-3xl font-light text-brand-light tracking-wide">Pending Payments</h2>
        <p className="mt-1 text-sm text-brand-silver">Sales recorded without a sold rate. Enter the rate when payment is received.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-amber-400/20 bg-amber-500/10 p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-brand-silver">Sales awaiting payment amount</p>
            <CalendarClock className="text-amber-300" size={20} />
          </div>
          <p className="mt-2 text-2xl font-bold text-brand-light">{pendingTransactions.length}</p>
        </div>
        <div className="rounded-2xl border border-brand-cyan/20 bg-brand-dark/40 p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-brand-silver">Units in pending sales</p>
            <CircleDollarSign className="text-brand-cyan" size={20} />
          </div>
          <p className="mt-2 text-2xl font-bold text-brand-light">{pendingUnits}</p>
        </div>
      </div>

      <div className="glass-panel overflow-x-auto">
        {pendingTransactions.length > 0 ? (
          <table className="w-full min-w-[700px] text-left">
            <thead>
              <tr className="border-b border-brand-cyan/20 bg-brand-darkest/80">
                <th className="p-4 text-sm font-medium text-brand-silver">Date</th>
                <th className="p-4 text-sm font-medium text-brand-silver">Item</th>
                <th className="p-4 text-sm font-medium text-brand-silver">Category</th>
                <th className="p-4 text-sm font-medium text-brand-silver">Customer</th>
                <th className="p-4 text-center text-sm font-medium text-brand-silver">Qty</th>
                <th className="p-4 text-right text-sm font-medium text-brand-silver">Payment status</th>
                <th className="p-4 text-center text-sm font-medium text-brand-silver">Action</th>
              </tr>
            </thead>
            <tbody>
              {pendingTransactions.map((transaction, index) => {
                const accessory = accessories.find(item => item.id === transaction.accessoryId);
                const category = categories.find(item => item.id === accessory?.categoryId);
                return (
                  <tr key={transaction.id} className={`border-b border-white/5 ${index % 2 ? 'bg-white/[0.02]' : ''}`}>
                    <td className="p-4 text-sm text-brand-light">{new Date(transaction.date).toLocaleString()}</td>
                    <td className="p-4 text-sm font-medium text-brand-light">
                      <div className="flex items-center gap-3">
                        <AccessoryThumbnail name={accessory?.name || 'Unknown item'} imagePath={accessory?.imagePath} className="h-16 w-16" />
                        <span>{accessory?.name || 'Unknown item'}</span>
                      </div>
                    </td>
                    <td className="p-4 text-sm text-brand-silver">{category?.name || '—'}</td>
                    <td className="p-4 text-sm text-brand-silver">
                      {privacyMode ? 'Hidden' : transaction.customerName || 'Walk-in'}
                    </td>
                    <td className="p-4 text-center text-sm font-bold text-brand-light">{transaction.quantity}</td>
                    <td className="p-4 text-right">
                      <span className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-200">
                        Amount not entered
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTransaction(transaction);
                          setRate('');
                        }}
                        className="rounded-lg border border-brand-cyan/30 bg-brand-cyan/10 px-3 py-1.5 text-xs font-medium text-brand-cyan hover:bg-brand-cyan/20"
                      >
                        Enter received amount
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <div className="py-16 text-center">
            <p className="text-lg text-brand-light">No pending payments</p>
            <p className="mt-1 text-sm text-brand-silver">Sales with an entered amount appear in Sold History.</p>
          </div>
        )}
      </div>

      {editingTransaction && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form onSubmit={submitRate} className="w-full max-w-sm space-y-4 rounded-2xl border border-brand-cyan/30 bg-brand-dark p-6 shadow-2xl">
            <div>
              <h3 className="text-xl font-medium text-brand-light">Record payment amount</h3>
              <div className="mt-2 flex items-center gap-3">
                <AccessoryThumbnail
                  name={accessories.find(item => item.id === editingTransaction.accessoryId)?.name || 'Unknown item'}
                  imagePath={accessories.find(item => item.id === editingTransaction.accessoryId)?.imagePath}
                  className="h-16 w-16"
                />
                <p className="text-sm text-brand-silver">
                  {accessories.find(item => item.id === editingTransaction.accessoryId)?.name || 'Unknown item'}
                  {' · '}{editingTransaction.quantity} {editingTransaction.quantity === 1 ? 'unit' : 'units'}
                </p>
              </div>
            </div>
            <div>
              <label htmlFor="received-rate" className="mb-1 block text-sm text-brand-silver">Sold rate per unit (PKR)</label>
              <input
                id="received-rate"
                type="number"
                min="0.01"
                step="0.01"
                value={rate}
                onChange={event => setRate(event.target.value)}
                className="glass-input w-full"
                required
                autoFocus
              />
            </div>
            <p className="text-xs text-brand-silver">After saving, this sale moves to Sold History.</p>
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setEditingTransaction(null)} className="rounded-lg border border-brand-silver/20 px-4 py-2 text-brand-silver">
                Cancel
              </button>
              <button type="submit" className="btn-primary py-2">Save amount</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
