import React, { useState } from 'react';
import type { Category, Accessory } from '../types';
import { Tag, Plus, Trash2, Edit3 } from 'lucide-react';

interface CategoryManagerProps {
  categories: Category[];
  accessories: Accessory[];
  onAddCategory: (name: string) => void;
  onDeleteCategory: (id: string) => void;
  onRenameCategory?: (id: string, name: string) => void;
  privacyMode?: boolean;
}

export const CategoryManager: React.FC<CategoryManagerProps> = ({ 
  categories, 
  accessories,
  onAddCategory, 
  onDeleteCategory,
  onRenameCategory,
  privacyMode 
}) => {
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState('');

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (newCategoryName.trim()) {
      onAddCategory(newCategoryName.trim());
      setNewCategoryName('');
    }
  };

  const handleRenameCategory = (categoryId: string, currentName: string) => {
    if (editingCategoryId === categoryId) {
      if (!editingCategoryName.trim() || !onRenameCategory) return;
      onRenameCategory(categoryId, editingCategoryName.trim());
      setEditingCategoryId(null);
      setEditingCategoryName('');
    } else {
      setEditingCategoryId(categoryId);
      setEditingCategoryName(currentName);
    }
  };

  const getCategoryCount = (categoryId: string) => {
    return accessories.filter(a => a.categoryId === categoryId).length;
  };

  return (
    <div className="space-y-8 animate-fade-in max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-light text-brand-light tracking-wide">Category Management</h2>
      </div>

      <div className="glass-panel p-6 border border-brand-cyan/20">
        <h3 className="text-xl font-medium text-brand-light mb-4 flex items-center gap-2">
          <Plus size={20} className="text-brand-cyan" />
          Add New Category
        </h3>
        {!privacyMode && (
          <form onSubmit={handleAddCategory} className="flex gap-4">
            <div className="flex-1">
              <input 
                type="text" 
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="e.g. Headphones, Smart Watches..."
                className="glass-input w-full"
                required
              />
            </div>
            <button type="submit" className="btn-primary flex items-center gap-2 whitespace-nowrap">
              Add Category
            </button>
          </form>
        )}
      </div>

      <div className="glass-panel overflow-hidden border border-brand-cyan/20">
        <div className="p-6 border-b border-brand-cyan/20 bg-brand-darkest/60">
          <h3 className="text-xl font-medium text-brand-light flex items-center gap-2">
            <Tag size={20} className="text-brand-cyan" />
            Existing Categories
          </h3>
        </div>
        <ul className="divide-y divide-white/5">
          {categories.map((category) => {
            const count = getCategoryCount(category.id);
            const isEditing = editingCategoryId === category.id;
            return (
              <li key={category.id} className="p-6 flex items-center justify-between hover:bg-brand-cyan/5 transition-colors">
                <div>
                  {isEditing ? (
                    <input
                      type="text"
                      value={editingCategoryName}
                      onChange={(e) => setEditingCategoryName(e.target.value)}
                      className="glass-input w-full"
                      onBlur={() => handleRenameCategory(category.id, category.name)}
                      autoFocus
                    />
                  ) : (
                    <>
                      <h4 className="text-lg font-medium text-brand-light tracking-wide">{category.name}</h4>
                      <p className="text-sm text-brand-silver mt-1">
                        {count} {count === 1 ? 'item' : 'items'} in this category
                      </p>
                    </>
                  )}
                </div>
                {!privacyMode && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleRenameCategory(category.id, category.name)}
                      className="p-2 rounded-lg transition-colors text-brand-cyan hover:bg-brand-cyan/10"
                      title="Edit category name"
                    >
                      {isEditing ? 'Save' : <><Edit3 size={16} /> Edit</>}
                    </button>
                    <button
                      onClick={() => onDeleteCategory(category.id)}
                      disabled={count > 0}
                      className={`p-2 rounded-lg transition-colors border ${
                        count > 0 
                          ? 'text-white/20 border-white/5 cursor-not-allowed' 
                          : 'text-red-400 border-red-500/20 hover:bg-red-500/10 hover:border-red-500/50 shadow-[0_0_8px_rgba(239,68,68,0.1)]'
                      }`}
                      title={count > 0 ? "Cannot delete category with items" : "Delete category"}
                    >
                      <Trash2 size={20} />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};
