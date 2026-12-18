import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import type { Accessory, Category } from '../types';
import { Plus, Minus, Search, Trash2, Edit3 } from 'lucide-react';
import { matchesSearchTerms } from '../utils/search';
import { getAccessoryImageUrl, readAccessoryImage } from '../utils/images';
import { AccessoryThumbnail } from './AccessoryThumbnail';

interface InventoryManagerProps {
  accessories: Accessory[];
  categories: Category[];
  onAddStock: (accessoryId: string, quantity: number, purchasePrice?: number) => void;
  onSellStock: (accessoryId: string, quantity: number, soldPrice: number, customerName?: string) => void;
  onSellCart: (items: Array<{ accessoryId: string; quantity: number; soldPrice: number }>, customerName?: string) => void;
  onAddNewItem: (name: string, categoryId: string, initialStock: number, purchasePrice: number, imageData?: string) => Promise<boolean>;
  onDeleteItem: (id: string) => void;
  onEditItem?: (id: string, name: string, categoryId: string, imageData?: string | null) => Promise<boolean>;
  privacyMode?: boolean;
}

const handleImageFileSelection = async (
  event: React.ChangeEvent<HTMLInputElement>,
  onImageSelected: (imageData: string) => void
) => {
  const file = event.currentTarget.files?.[0];
  event.currentTarget.value = '';
  if (!file) return;

  try {
    onImageSelected(await readAccessoryImage(file));
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'Failed to read the selected image.');
  }
};

export const InventoryManager: React.FC<InventoryManagerProps> = ({ 
  accessories, 
  categories,
  onAddStock,
  onSellCart,
  onAddNewItem,
  onDeleteItem,
  onEditItem,
  privacyMode
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddItem, setShowAddItem] = useState(false);
  
  // New Item State
  const [newItemName, setNewItemName] = useState('');
  const [newItemCategory, setNewItemCategory] = useState(categories[0]?.id || '');
  const [newItemStock, setNewItemStock] = useState('0');
  const [newItemPurchasePrice, setNewItemPurchasePrice] = useState('0.00');
  const [newItemImageData, setNewItemImageData] = useState<string | null>(null);

  // Sale Modal State
  const [saleAccessoryId, setSaleAccessoryId] = useState<string | null>(null);
  const [saleQuantity, setSaleQuantity] = useState('1');
  const [salePrice, setSalePrice] = useState('');
  const [saleCustomerName, setSaleCustomerName] = useState('');

  // Purchase Modal State
  const [purchaseAccessoryId, setPurchaseAccessoryId] = useState<string | null>(null);
  const [purchaseQuantity, setPurchaseQuantity] = useState('1');
  const [purchasePriceInput, setPurchasePriceInput] = useState('0.00');

  // Edit Item State
  const [editItemId, setEditItemId] = useState<string | null>(null);
  const [editItemName, setEditItemName] = useState('');
  const [editItemCategory, setEditItemCategory] = useState(categories[0]?.id || '');
  const [editItemImageData, setEditItemImageData] = useState<string | null | undefined>(undefined);

  // Cart State
  const [cartItems, setCartItems] = useState<Array<{ accessoryId: string; quantity: number; soldPrice: number }>>([]);
  const [addItemSearch, setAddItemSearch] = useState('');
  const [cartMessage, setCartMessage] = useState('');

  const filteredAccessories = accessories.filter(item => {
    const matchesCategory = selectedCategory === 'all' || item.categoryId === selectedCategory;
    const matchesSearch = matchesSearchTerms(searchQuery, item.name);
    return matchesCategory && matchesSearch;
  });
  const availableCartAccessories = accessories.filter(item =>
    item.stock > 0 && matchesSearchTerms(addItemSearch, item.name)
  );
  const editingAccessory = accessories.find(item => item.id === editItemId);
  const editImagePreview = editItemImageData === undefined
    ? getAccessoryImageUrl(editingAccessory?.imagePath)
    : editItemImageData || undefined;

  const handleAddNewItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName || !newItemCategory) return;
    const saved = await onAddNewItem(
      newItemName,
      newItemCategory,
      parseInt(newItemStock, 10) || 0,
      parseFloat(newItemPurchasePrice) || 0,
      newItemImageData || undefined
    );
    if (!saved) return;
    setShowAddItem(false);
    setNewItemName('');
    setNewItemStock('0');
    setNewItemPurchasePrice('0.00');
    setNewItemImageData(null);
  };

  const handleSaleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!saleAccessoryId) return;

    const accessory = accessories.find(item => item.id === saleAccessoryId);
    if (!accessory) return;

    const quantity = parseInt(saleQuantity, 10) || 1;
    if (quantity < 1) return;
    const soldPrice = salePrice.trim() ? parseFloat(salePrice) : 0;
    if (!Number.isFinite(soldPrice) || soldPrice < 0) return;
    const nextCart = [...cartItems];
    const existingIndex = nextCart.findIndex(item => item.accessoryId === saleAccessoryId);

    if (existingIndex >= 0) {
      const combinedQuantity = nextCart[existingIndex].quantity + quantity;
      nextCart[existingIndex] = {
        accessoryId: saleAccessoryId,
        quantity: Math.min(combinedQuantity, accessory.stock),
        soldPrice
      };
    } else {
      nextCart.push({ accessoryId: saleAccessoryId, quantity: Math.min(quantity, accessory.stock), soldPrice });
    }

    setCartItems(nextCart);
    setAddItemSearch('');
    setCartMessage(`${accessory.name} added to the bill.`);
    setSaleAccessoryId(null);
  };

  const handlePurchaseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!purchaseAccessoryId) return;
    onAddStock(purchaseAccessoryId, parseInt(purchaseQuantity, 10) || 1, parseFloat(purchasePriceInput) || 0);
    setPurchaseAccessoryId(null);
    setPurchaseQuantity('1');
    setPurchasePriceInput('0.00');
  };

  const handleEditItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItemId || !editItemName || !editItemCategory || !onEditItem) return;
    const saved = await onEditItem(editItemId, editItemName, editItemCategory, editItemImageData);
    if (!saved) return;
    setEditItemId(null);
    setEditItemName('');
    setEditItemCategory(categories[0]?.id || '');
    setEditItemImageData(undefined);
  };

  const handleQuantityChange = (item: Accessory, quantity: number) => {
    if (quantity < 1) {
      handleRemoveFromCart(item);
    } else {
      const safeQuantity = Math.min(quantity, item.stock);
      setCartItems(cartItems.map(i => i.accessoryId === item.id ? { ...i, quantity: safeQuantity } : i));
    }
  };

  const handleCartSaleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    proceedToBill();
  };

  const handleRemoveFromCart = (item: Accessory) => {
    setCartItems(cartItems.filter(i => i.accessoryId !== item.id));
  };

  const addAnotherItem = (accessoryId: string) => {
    setSaleAccessoryId(accessoryId);
    setSaleQuantity('1');
    setSalePrice('');
    setCartMessage('');
  };

  const proceedToBill = () => {
    if (cartItems.length === 0) return;
    if (privacyMode && !saleCustomerName.trim()) return;
    onSellCart(cartItems, saleCustomerName.trim() || undefined);
    setCartItems([]);
    setCartMessage('');
    setSaleAccessoryId(null);
    setSaleCustomerName('');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <h2 className="text-3xl font-light text-brand-light tracking-wide">Inventory Management</h2>
        {!privacyMode && (
          <button
            onClick={() => setShowAddItem(!showAddItem)}
            className="btn-primary flex items-center gap-2"
          >
            <Plus size={18} />
            Add New Accessory
          </button>
        )}
      </div>

      {!privacyMode && showAddItem && (
        <form onSubmit={handleAddNewItem} className="bg-brand-dark/40 backdrop-blur-xl border border-brand-cyan/20 shadow-[0_0_15px_rgba(0,212,255,0.05)] p-6 rounded-2xl flex flex-col md:flex-row gap-4 items-end animate-fade-in">
          <div className="flex-1 w-full">
            <label className="block text-sm text-brand-silver mb-1">Accessory Name</label>
            <input 
              type="text" 
              value={newItemName}
              onChange={e => setNewItemName(e.target.value)}
              className="glass-input w-full"
              placeholder="e.g. Chrome Hard Case"
              required
            />
          </div>
          <div className="w-full md:w-64">
            <label className="block text-sm text-brand-silver mb-1">Category</label>
            <select 
              value={newItemCategory}
              onChange={e => setNewItemCategory(e.target.value)}
              className="glass-input w-full text-brand-light bg-brand-darkest appearance-none"
            >
              {categories.map(cat => (
                <option key={cat.id} value={cat.id} className="bg-brand-dark text-brand-light">{cat.name}</option>
              ))}
            </select>
          </div>
          <div className="w-full md:w-32">
            <label className="block text-sm text-brand-silver mb-1">Initial Stock</label>
            <input 
              type="number" 
              min="0"
              value={newItemStock}
              onChange={e => setNewItemStock(e.target.value)}
              className="glass-input w-full"
            />
          </div>
          <div className="w-full md:w-32">
            <label className="block text-sm text-brand-silver mb-1">Purchase Rate</label>
            <input 
              type="number" 
              step="0.01"
              min="0"
              value={newItemPurchasePrice}
              onChange={e => setNewItemPurchasePrice(e.target.value)}
              className="glass-input w-full"
            />
          </div>
          <div className="w-full md:w-56">
            <label className="block text-sm text-brand-silver mb-1">Item Image (optional)</label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={event => void handleImageFileSelection(event, setNewItemImageData)}
              className="glass-input w-full text-sm"
            />
            <p className="mt-1 text-xs text-brand-silver/70">Add now or later · JPG, PNG, WebP · Max 5 MB</p>
            {newItemImageData && (
              <div className="mt-2 flex items-center gap-2">
                <AccessoryThumbnail name="New item preview" imageSrc={newItemImageData} className="h-16 w-16" />
                <button type="button" onClick={() => setNewItemImageData(null)} className="text-xs text-red-300 hover:text-red-200">
                  Remove image
                </button>
              </div>
            )}
          </div>
          <div className="w-full md:w-auto">
            <button type="submit" className="btn-secondary w-full">Save Item</button>
          </div>
        </form>
      )}

      <div className="flex flex-col md:flex-row gap-4 justify-between bg-brand-darkest/60 border border-brand-cyan/10 p-4 rounded-2xl backdrop-blur-md">
        <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-hide w-full md:w-auto">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-4 py-2 rounded-lg whitespace-nowrap transition-all duration-300 ${selectedCategory === 'all' ? 'bg-brand-cyan/20 text-brand-cyan border border-brand-cyan/50 shadow-[0_0_10px_rgba(0,212,255,0.2)] font-medium' : 'text-brand-silver hover:bg-brand-cyan/5 border border-transparent hover:border-brand-cyan/20'}`}
          >
            All Categories
          </button>
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-4 py-2 rounded-lg whitespace-nowrap transition-all duration-300 ${selectedCategory === cat.id ? 'bg-brand-cyan/20 text-brand-cyan border border-brand-cyan/50 shadow-[0_0_10px_rgba(0,212,255,0.2)] font-medium' : 'text-brand-silver hover:bg-brand-cyan/5 border border-transparent hover:border-brand-cyan/20'}`}
            >
              {cat.name}
            </button>
          ))}
        </div>
        
        <div className="relative w-full md:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-cyan/50" size={18} />
          <input 
            type="text" 
            placeholder="Search inventory..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="glass-input w-full pl-10"
          />
        </div>
      </div>

      <div className="glass-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-brand-darkest/80 border-b border-brand-cyan/20">
                <th className="p-4 text-right text-brand-silver font-medium">Serial No.</th>
                <th className="p-4 text-brand-silver font-medium">Accessory Name</th>
                {!privacyMode && <th className="p-4 text-brand-silver font-medium">Category</th>}
                {!privacyMode && <th className="p-4 text-brand-silver font-medium text-right">Purchase Rate</th>}
                {!privacyMode && <th className="p-4 text-brand-silver font-medium">Stock Level</th>}
                {!privacyMode && <th className="p-4 text-brand-silver font-medium text-right">Quick Actions</th>}
                {privacyMode && <th className="p-4 text-brand-silver font-medium">Pieces Left</th>}
                {privacyMode && <th className="p-4 text-brand-silver font-medium text-right">Sale</th>}
              </tr>
            </thead>
            <tbody>
              {filteredAccessories.length > 0 ? (
                filteredAccessories.map((item, index) => (
                  <tr key={item.id} className="border-b border-white/5 hover:bg-brand-cyan/5 transition-colors">
                    <td className="p-4 text-right text-brand-silver">{index + 1}</td>
                    <td className="p-4 text-brand-light font-medium">
                      <div className="flex items-center gap-3">
                        <AccessoryThumbnail name={item.name} imagePath={item.imagePath} className="h-16 w-16" />
                        <span>{item.name}</span>
                      </div>
                    </td>
                    {privacyMode ? (
                      <td className="p-4">
                        <span className={`px-3 py-1 rounded-lg border text-sm font-bold ${item.stock < 2 ? 'border-red-500/30 bg-red-500/10 text-red-400' : 'border-brand-cyan/30 bg-brand-cyan/10 text-brand-cyan'}`}>
                          {item.stock === 0
                            ? 'Out of stock'
                            : `${item.stock} ${item.stock === 1 ? 'piece' : 'pieces'} left${item.stock < 2 ? ' — Low Stock' : ''}`}
                        </span>
                      </td>
                    ) : (
                      <>
                        <td className="p-4 text-brand-silver">
                          {categories.find(c => c.id === item.categoryId)?.name || 'Unknown'}
                        </td>
                        <td className="p-4 text-right text-brand-light">
                          PKR {(item.purchasePrice || 0).toFixed(2)}
                        </td>
                        <td className="p-4">
                          <span className={`px-3 py-1 rounded-lg border text-sm font-bold ${item.stock < 2 ? 'bg-red-500/10 text-red-400 border-red-500/30' : 'bg-brand-cyan/10 text-brand-cyan border-brand-cyan/30'}`}>
                            {item.stock} in stock
                          </span>
                        </td>
                      </>
                    )}
                    {!privacyMode ? (
                      <td className="p-4 flex justify-end gap-2">
                        <button
                          onClick={() => {
                            const existingAcc = accessories.find(a => a.id === item.id);
                            setPurchaseAccessoryId(item.id);
                            setPurchaseQuantity('1');
                            setPurchasePriceInput(existingAcc?.purchasePrice ? existingAcc.purchasePrice.toString() : '0.00');
                          }}
                          className="p-2 rounded-lg bg-brand-cyan/10 border border-brand-cyan/30 text-brand-cyan hover:bg-brand-cyan hover:text-brand-darkest"
                          title="Add to stock"
                        >
                          <Plus size={16} />
                        </button>
                        <button
                          onClick={() => {
                            setSaleAccessoryId(item.id);
                            setSaleQuantity('1');
                            setSalePrice('');
                            setSaleCustomerName('');
                          }}
                          className="p-2 rounded-lg bg-brand-darkest border border-brand-silver/20 text-brand-silver hover:bg-brand-dark hover:text-brand-light"
                          disabled={item.stock === 0}
                          title="Sell stock"
                        >
                          <Minus size={16} />
                        </button>
                        <button
                          onClick={() => {
                            setEditItemId(item.id);
                            setEditItemName(item.name);
                            setEditItemCategory(item.categoryId);
                            setEditItemImageData(undefined);
                          }}
                          className="p-2 rounded-lg bg-yellow-500/10 border border-yellow-500/30 text-yellow-500"
                          title="Edit accessory details or image"
                        >
                          <Edit3 size={16} />
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm('Are you sure you want to delete this accessory?')) onDeleteItem(item.id);
                          }}
                          className="p-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400"
                          title="Delete accessory"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    ) : (
                      <td className="p-4 text-right">
                        <button
                          onClick={() => {
                            setSaleAccessoryId(item.id);
                            setSaleQuantity('1');
                            setSalePrice('');
                            setSaleCustomerName('');
                          }}
                          className="inline-flex items-center gap-2 rounded-lg border border-brand-cyan/40 bg-brand-cyan/10 px-3 py-2 text-brand-cyan hover:bg-brand-cyan hover:text-brand-darkest"
                          disabled={item.stock === 0}
                          title={item.stock === 0 ? 'Out of stock' : 'Record sale'}
                        >
                          <Minus size={16} />
                          {item.stock === 0 ? 'Out of stock' : 'Sell'}
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={privacyMode ? 4 : 6} className="p-8 text-center text-brand-silver">
                    No accessories found matching your criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sale Modal */}
      {saleAccessoryId && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-brand-dark border border-brand-cyan/20 rounded-2xl p-6 max-w-sm w-full shadow-[0_0_20px_rgba(0,212,255,0.1)]">
            <h3 className="text-xl font-medium text-brand-light mb-4">
              {cartItems.length > 0 ? 'Add Item to Bill' : 'Sell Accessory'}
            </h3>
            <p className="text-brand-silver text-sm mb-4">
              <span className="flex items-center gap-3">
                <AccessoryThumbnail
                  name={accessories.find(a => a.id === saleAccessoryId)?.name || 'Accessory'}
                  imagePath={accessories.find(a => a.id === saleAccessoryId)?.imagePath}
                  className="h-16 w-16"
                />
                {accessories.find(a => a.id === saleAccessoryId)?.name}
              </span>
            </p>
            <form onSubmit={handleSaleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm text-brand-silver mb-1">Quantity</label>
                <input 
                  type="number" 
                  min="1"
                  max={accessories.find(a => a.id === saleAccessoryId)?.stock || 1}
                  value={saleQuantity}
                  onChange={e => setSaleQuantity(e.target.value)}
                  className="glass-input w-full"
                  required
                />
              </div>
              <div>
                <label className="block text-sm text-brand-silver mb-1">Sold Rate (per piece, leave blank if pending)</label>
                <input 
                  type="number" 
                  step="0.01"
                  min="0"
                  value={salePrice}
                  onChange={e => setSalePrice(e.target.value)}
                  className="glass-input w-full"
                />
              </div>
              <div>
                <label className="block text-sm text-brand-silver mb-1">
                  Customer Name {privacyMode ? <span className="text-red-400">(required)</span> : <span className="text-brand-cyan/60">(optional)</span>}
                </label>
                <input 
                  type="text"
                  value={saleCustomerName}
                  onChange={e => setSaleCustomerName(e.target.value)}
                  className="glass-input w-full"
                  placeholder="e.g. Ahmed Khan"
                  required={privacyMode}
                />
              </div>
              <div className="flex gap-3 justify-end mt-6">
                <button 
                  type="button" 
                  onClick={() => setSaleAccessoryId(null)}
                  className="px-4 py-2 rounded-lg border border-brand-silver/20 text-brand-silver hover:bg-white/5 transition-all"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="btn-primary py-2"
                >
                  Add to Bill
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Purchase Modal */}
      {!privacyMode && purchaseAccessoryId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-brand-dark border border-brand-cyan/20 rounded-2xl p-6 max-w-sm w-full shadow-[0_0_20px_rgba(0,212,255,0.1)]">
            <h3 className="text-xl font-medium text-brand-light mb-4">Add Stock</h3>
            <p className="text-brand-silver text-sm mb-4">
              <span className="flex items-center gap-3">
                <AccessoryThumbnail
                  name={accessories.find(a => a.id === purchaseAccessoryId)?.name || 'Accessory'}
                  imagePath={accessories.find(a => a.id === purchaseAccessoryId)?.imagePath}
                  className="h-16 w-16"
                />
                {accessories.find(a => a.id === purchaseAccessoryId)?.name}
              </span>
            </p>
            <form onSubmit={handlePurchaseSubmit} className="space-y-4">
              <div>
                <label className="block text-sm text-brand-silver mb-1">Quantity to Add</label>
                <input 
                  type="number" 
                  min="1"
                  value={purchaseQuantity}
                  onChange={e => setPurchaseQuantity(e.target.value)}
                  className="glass-input w-full"
                  required
                />
              </div>
              <div>
                <label className="block text-sm text-brand-silver mb-1">Purchase Rate (per piece)</label>
                <input 
                  type="number" 
                  step="0.01"
                  min="0"
                  value={purchasePriceInput}
                  onChange={e => setPurchasePriceInput(e.target.value)}
                  className="glass-input w-full"
                  required
                />
              </div>
              <div className="flex gap-3 justify-end mt-6">
                <button 
                  type="button" 
                  onClick={() => setPurchaseAccessoryId(null)}
                  className="px-4 py-2 rounded-lg border border-brand-silver/20 text-brand-silver hover:bg-white/5 transition-all"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="btn-primary py-2"
                >
                  Confirm Purchase
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Item Modal */}
      {!privacyMode && editItemId && createPortal(
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fade-in">
          <div className="max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto overscroll-contain rounded-2xl border border-brand-cyan/20 bg-brand-dark p-6 shadow-[0_0_20px_rgba(0,212,255,0.1)]">
            <h3 className="text-xl font-medium text-brand-light mb-4">Edit Accessory</h3>
            <form onSubmit={handleEditItem} className="space-y-4">
              <div>
                <label className="block text-sm text-brand-silver mb-1">Accessory Name</label>
                <input 
                  type="text" 
                  value={editItemName}
                  onChange={e => setEditItemName(e.target.value)}
                  className="glass-input w-full"
                  placeholder="e.g. Chrome Hard Case"
                  required
                />
              </div>
              <div className="w-full">
                <label className="block text-sm text-brand-silver mb-1">Category</label>
                <select 
                  value={editItemCategory}
                  onChange={e => setEditItemCategory(e.target.value)}
                  className="glass-input w-full text-brand-light bg-brand-darkest appearance-none"
                >
                  {categories.map(cat => (
                    <option key={cat.id} value={cat.id} className="bg-brand-dark text-brand-light">{cat.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm text-brand-silver mb-1">Item Image</label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={event => void handleImageFileSelection(event, setEditItemImageData)}
                  className="glass-input w-full text-sm"
                />
                <p className="mt-1 text-xs text-brand-silver/70">JPG, PNG, WebP · Max 5 MB</p>
                {editImagePreview && (
                  <div className="mt-3 flex items-center gap-3">
                    <AccessoryThumbnail name={`${editItemName} preview`} imageSrc={editImagePreview} className="h-16 w-16" />
                    <button
                      type="button"
                      onClick={() => setEditItemImageData(null)}
                      className="text-sm text-red-300 hover:text-red-200"
                    >
                      Remove image
                    </button>
                  </div>
                )}
              </div>
              <div className="flex gap-3 justify-end mt-6">
                <button 
                  type="button" 
                  onClick={() => {
                    setEditItemId(null);
                    setEditItemImageData(undefined);
                  }}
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
        </div>,
        document.body
      )}

      {/* Cart / Billing Modal */}
      {cartItems.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-brand-dark border border-brand-cyan/20 rounded-2xl p-6 max-w-lg w-full shadow-[0_0_20px_rgba(0,212,255,0.1)]">
            <h3 className="text-xl font-medium text-brand-light mb-4">Customer Bill</h3>
            <form onSubmit={handleCartSaleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm text-brand-silver mb-1">Customer Name <span className="text-red-400">(required)</span></label>
                <input
                  type="text"
                  value={saleCustomerName}
                  onChange={e => setSaleCustomerName(e.target.value)}
                  className="glass-input w-full"
                  placeholder="e.g. Ahmed Khan"
                  required
                />
              </div>

              {cartMessage && (
                <p role="status" className="rounded-lg border border-green-500/30 bg-green-500/10 px-3 py-2 text-sm text-green-300">
                  {cartMessage}
                </p>
              )}

              <div className="space-y-2 max-h-64 overflow-y-auto">
                {cartItems.map(item => {
                  const accessory = accessories.find(a => a.id === item.accessoryId);
                  return (
                    <div key={item.accessoryId} className="flex justify-between items-center p-3 bg-brand-darkest rounded-lg border border-brand-cyan/20">
                      <div className="flex items-center gap-3">
                        <AccessoryThumbnail
                          name={accessory?.name || 'Unknown Item'}
                          imagePath={accessory?.imagePath}
                          className="h-16 w-16"
                        />
                        <div>
                        <p className="text-brand-light font-medium">{accessory?.name || 'Unknown Item'}</p>
                        <p className="text-brand-silver text-sm">
                          {item.quantity} × {item.soldPrice > 0 ? `PKR ${item.soldPrice.toFixed(2)}` : 'Payment pending'}
                        </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => handleQuantityChange(accessory!, item.quantity - 1)} className="p-2 rounded-lg border border-red-500/30 text-red-400" title="Decrease quantity">
                          <Minus size={16} />
                        </button>
                        <span className="text-brand-light font-bold">{item.quantity}</span>
                        <button type="button" onClick={() => handleQuantityChange(accessory!, item.quantity + 1)} className="p-2 rounded-lg border border-brand-cyan/30 text-brand-cyan" title="Increase quantity">
                          <Plus size={16} />
                        </button>
                        <button type="button" onClick={() => handleRemoveFromCart(accessory!)} className="p-2 rounded-lg border border-red-500/30 text-red-400" title="Remove item">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col gap-4">
                <div>
                  <label htmlFor="bill-item-search" className="block text-sm text-brand-silver mb-1">Search and choose another available item</label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-cyan/50" size={16} />
                    <input
                      id="bill-item-search"
                      type="search"
                      aria-label="Search available items to add to the bill"
                      placeholder="Type an item name..."
                      value={addItemSearch}
                      onChange={event => setAddItemSearch(event.target.value)}
                      className="glass-input w-full pl-9 text-sm"
                    />
                    {addItemSearch.trim() && (
                      <ul
                        role="listbox"
                        aria-label="Matching available items"
                        className="absolute left-0 right-0 top-full z-30 mt-1 max-h-52 overflow-y-auto rounded-xl border border-brand-cyan/30 bg-brand-darkest shadow-xl"
                      >
                        {availableCartAccessories.length > 0 ? availableCartAccessories.map(item => (
                          <li key={item.id} role="option" aria-selected="false">
                            <button
                              type="button"
                              onClick={() => addAnotherItem(item.id)}
                              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm text-brand-light hover:bg-brand-cyan/10"
                            >
                              <span className="flex min-w-0 items-center gap-3">
                                <AccessoryThumbnail name={item.name} imagePath={item.imagePath} className="h-16 w-16" />
                                <span className="truncate">{item.name}</span>
                              </span>
                              <span className="whitespace-nowrap text-xs text-brand-silver">{item.stock} available</span>
                            </button>
                          </li>
                        )) : (
                          <li className="px-4 py-3 text-sm text-brand-silver">No matching available items.</li>
                        )}
                      </ul>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => { setCartItems([]); setCartMessage(''); }} className="px-4 py-2 rounded-lg border border-brand-silver/20 text-brand-silver">
                  Clear Bill
                </button>
                <button type="submit" className="btn-primary py-2">
                  Proceed to Bill
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
