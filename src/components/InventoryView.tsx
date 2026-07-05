import React, { useState, useMemo } from 'react';
import { Product } from '../types';
import { 
  Plus, 
  Search, 
  Edit2, 
  Trash2, 
  Package, 
  Loader2, 
  AlertTriangle,
  RefreshCw,
  Image as ImageIcon
} from 'lucide-react';

interface InventoryViewProps {
  products: Product[];
  onAddOrUpdateProduct: (product: Product, isEdit: boolean) => Promise<boolean>;
  onDeleteProduct: (productId: string) => Promise<boolean>;
  isLoading: boolean;
}

const EMPTY_PRODUCT: Product = {
  id: '',
  name: '',
  category: 'Food',
  price: 0,
  stock: 10,
  sku: '',
  imageUrl: ''
};

export default function InventoryView({ products, onAddOrUpdateProduct, onDeleteProduct, isLoading }: InventoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  
  // Modals state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [formProduct, setFormProduct] = useState<Product>({ ...EMPTY_PRODUCT });
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);

  // Form error states
  const [formError, setFormError] = useState<string | null>(null);

  // 1. Categories
  const categories = useMemo(() => {
    const list = new Set(products.map(p => p.category));
    return ['All', ...Array.from(list)];
  }, [products]);

  // 2. Filtered list
  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            (p.sku && p.sku.toLowerCase().includes(searchQuery.toLowerCase())) ||
                            p.id.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = categoryFilter === 'All' || p.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [products, searchQuery, categoryFilter]);

  // 3. Open Form for ADD
  const handleOpenAdd = () => {
    // Generate next ID
    const maxNum = products.reduce((acc, p) => {
      const num = parseInt(p.id.replace(/\D/g, ''), 10);
      return !isNaN(num) && num > acc ? num : acc;
    }, 0);
    const nextId = `P${String(maxNum + 1).padStart(3, '0')}`;

    setFormProduct({
      ...EMPTY_PRODUCT,
      id: nextId,
      sku: `PROD-${nextId}`
    });
    setIsEditMode(false);
    setFormError(null);
    setIsFormModalOpen(true);
  };

  // 4. Open Form for EDIT
  const handleOpenEdit = (product: Product) => {
    setFormProduct({ ...product });
    setIsEditMode(true);
    setFormError(null);
    setIsFormModalOpen(true);
  };

  // 5. Submit Form (Save or Update)
  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    // Validate
    if (!formProduct.id.trim()) return setFormError('Product ID is required.');
    if (!formProduct.name.trim()) return setFormError('Product name is required.');
    if (formProduct.price < 0) return setFormError('Price cannot be negative.');
    if (formProduct.stock < 0) return setFormError('Stock cannot be negative.');

    const success = await onAddOrUpdateProduct(formProduct, isEditMode);
    if (success) {
      setIsFormModalOpen(false);
    } else {
      setFormError('Failed to save product in Google Sheets. Please check your connection.');
    }
  };

  // 6. Open Delete Modal
  const handleOpenDelete = (product: Product) => {
    setProductToDelete(product);
    setIsDeleteModalOpen(true);
  };

  // 7. Confirm Delete Product
  const handleConfirmDelete = async () => {
    if (!productToDelete) return;
    const success = await onDeleteProduct(productToDelete.id);
    if (success) {
      setIsDeleteModalOpen(false);
      setProductToDelete(null);
    }
  };

  // Helper to generate a nice random image link
  const generateRandomImage = () => {
    const keywords: Record<string, string[]> = {
      'Food': ['fried-rice', 'noodles', 'dumplings', 'soup', 'salad'],
      'Drink': ['iced-tea', 'coffee', 'juice', 'milkshake', 'smoothie'],
      'Snack': ['cookies', 'chips', 'popcorn', 'toast', 'fries'],
    };
    
    const cat = formProduct.category || 'Food';
    const list = keywords[cat] || ['food'];
    const keyword = list[Math.floor(Math.random() * list.length)];
    const randomNum = Math.floor(Math.random() * 1000);
    const imageUrl = `https://images.unsplash.com/photo-${randomNum % 2 === 0 ? '1512058564366-18510be2db19' : '1585032226651-759b368d7246'}?w=300`;
    
    setFormProduct(prev => ({
      ...prev,
      imageUrl
    }));
  };

  return (
    <div className="space-y-6 font-sans" id="inventory-view">
      {/* Header Controls */}
      <div className="bg-white p-6 rounded-3xl border-2 border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-black font-display text-slate-900">Product Inventory</h2>
          <p className="text-slate-400 text-xs font-bold">Manage catalog, pricing, and stock synced to Sheets.</p>
        </div>
        <button
          onClick={handleOpenAdd}
          className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] transition-all rounded-2xl text-white font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-sm"
          id="add-product-btn"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          Add New Product
        </button>
      </div>

      {/* Filter and Table Grid */}
      <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-sm overflow-hidden flex flex-col">
        {/* Filter Toolbar */}
        <div className="p-4 border-b-2 border-slate-100 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search by ID, name, or SKU..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border-2 border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 text-sm transition"
              id="search-inventory-input"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Category:</span>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="bg-slate-50 border-2 border-slate-200 text-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold focus:outline-none focus:border-indigo-500 transition"
              id="category-filter-select"
            >
              {categories.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Desktop Table View */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse" id="inventory-table">
            <thead>
              <tr className="border-b-2 border-slate-100 bg-slate-50/50 text-[10px] text-slate-400 font-black uppercase tracking-widest">
                <th className="py-3.5 px-5">ID</th>
                <th className="py-3.5 px-5">Product Info</th>
                <th className="py-3.5 px-5">Category</th>
                <th className="py-3.5 px-5 text-right">Price (IDR)</th>
                <th className="py-3.5 px-5 text-center">Stock</th>
                <th className="py-3.5 px-5 text-center">SKU</th>
                <th className="py-3.5 px-5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-150 text-sm">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <Package className="w-10 h-10 text-slate-200 stroke-1" />
                      <p className="font-bold text-slate-800 text-sm">No items found</p>
                      <p className="text-xs">Add a new product to seed the catalog</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredProducts.map(p => {
                  const isLow = p.stock <= 5;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/50 transition">
                      <td className="py-3.5 px-5 font-mono text-xs font-bold text-slate-400">
                        {p.id}
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-slate-50 rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center text-slate-300 border border-slate-200">
                            {p.imageUrl ? (
                              <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              <Package className="w-5 h-5 text-slate-450" />
                            )}
                          </div>
                          <span className="font-bold text-slate-800">{p.name}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-5">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600">
                          {p.category}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono font-bold text-slate-700">
                        Rp {p.price.toLocaleString('id-ID')}
                      </td>
                      <td className="py-3.5 px-5 text-center">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-black font-mono ${
                          isLow ? 'bg-rose-50 text-rose-600' : 'bg-indigo-50 text-indigo-600'
                        }`}>
                          {p.stock} units
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-center font-mono text-xs text-slate-500">
                        {p.sku || '-'}
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleOpenEdit(p)}
                            className="p-1.5 hover:bg-indigo-50 text-slate-450 hover:text-indigo-600 rounded-lg transition"
                            title="Edit Product"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleOpenDelete(p)}
                            className="p-1.5 hover:bg-rose-50 text-slate-450 hover:text-rose-600 rounded-lg transition"
                            title="Delete Product"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Form Dialog Modal */}
      {isFormModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl border-2 border-slate-300 shadow-2xl max-w-md w-full overflow-hidden flex flex-col">
            
            <div className="p-5 border-b-2 border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-slate-900 text-lg font-display">
                {isEditMode ? 'Edit Product Catalog' : 'Add New Product'}
              </h3>
              {!isLoading && (
                <button 
                  onClick={() => setIsFormModalOpen(false)} 
                  className="text-slate-400 hover:text-slate-600 text-sm font-bold hover:underline"
                >
                  Close
                </button>
              )}
            </div>

            <form onSubmit={handleSaveProduct} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-450 uppercase tracking-widest block">Product ID</label>
                  <input
                    type="text"
                    disabled={isEditMode}
                    value={formProduct.id}
                    onChange={(e) => setFormProduct(prev => ({ ...prev, id: e.target.value.toUpperCase() }))}
                    className="w-full px-3 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 font-mono text-sm disabled:opacity-60 font-bold transition"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-450 uppercase tracking-widest block">SKU Code</label>
                  <input
                    type="text"
                    value={formProduct.sku || ''}
                    onChange={(e) => setFormProduct(prev => ({ ...prev, sku: e.target.value.toUpperCase() }))}
                    className="w-full px-3 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 font-mono text-sm font-bold transition"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-450 uppercase tracking-widest block">Product Name</label>
                <input
                  type="text"
                  placeholder="e.g. Mie Ayam Pangsit"
                  value={formProduct.name}
                  onChange={(e) => setFormProduct(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 text-sm font-bold transition"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-450 uppercase tracking-widest block">Category</label>
                  <select
                    value={formProduct.category}
                    onChange={(e) => setFormProduct(prev => ({ ...prev, category: e.target.value }))}
                    className="w-full px-3 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 text-sm font-bold transition"
                  >
                    <option value="Food">Food</option>
                    <option value="Drink">Drink</option>
                    <option value="Snack">Snack</option>
                    <option value="Service">Service</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-450 uppercase tracking-widest block">Stock Level</label>
                  <input
                    type="number"
                    min="0"
                    value={formProduct.stock}
                    onChange={(e) => setFormProduct(prev => ({ ...prev, stock: Number(e.target.value) }))}
                    className="w-full px-3 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 font-mono text-sm font-bold transition"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-450 uppercase tracking-widest block">Unit Price (IDR)</label>
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={formProduct.price}
                  onChange={(e) => setFormProduct(prev => ({ ...prev, price: Number(e.target.value) }))}
                  className="w-full px-3 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 font-mono text-sm font-black transition"
                  required
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-black text-slate-450 uppercase tracking-widest">Product Image URL</label>
                  <button
                    type="button"
                    onClick={generateRandomImage}
                    className="text-[10px] text-indigo-600 hover:text-indigo-700 hover:underline flex items-center gap-1 font-bold"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Load Random Photo
                  </button>
                </div>
                <input
                  type="url"
                  placeholder="https://images.unsplash.com/..."
                  value={formProduct.imageUrl || ''}
                  onChange={(e) => setFormProduct(prev => ({ ...prev, imageUrl: e.target.value }))}
                  className="w-full px-3 py-2 bg-slate-50 border-2 border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 text-xs transition"
                />
              </div>

              {formError && (
                <p className="text-xs text-rose-500 font-bold">{formError}</p>
              )}

              {/* Action Buttons */}
              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => setIsFormModalOpen(false)}
                  className="px-4 py-2.5 text-xs text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-xl font-bold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="px-5 py-2.5 bg-indigo-600 text-white rounded-2xl hover:bg-indigo-700 font-bold text-xs uppercase tracking-wider flex items-center gap-2 transition"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Saving to Sheets...
                    </>
                  ) : (
                    'Save Product'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {isDeleteModalOpen && productToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl border-2 border-slate-300 shadow-2xl max-w-sm w-full p-5 space-y-4">
            <div className="flex gap-3 text-amber-600 items-start">
              <div className="p-2 bg-amber-50 rounded-xl border border-amber-200">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h4 className="font-bold text-slate-900 text-base font-display">Delete Product?</h4>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Are you sure you want to delete <strong className="text-slate-700">{productToDelete.name}</strong> from catalog? This action will permanently remove it from the Google Sheets database.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                disabled={isLoading}
                onClick={() => setIsDeleteModalOpen(false)}
                className="px-3 py-1.5 text-xs text-slate-550 hover:text-slate-800 font-bold transition"
              >
                Cancel
              </button>
              <button
                disabled={isLoading}
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-750 text-white rounded-2xl text-xs font-bold flex items-center gap-1.5 transition"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-3 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  'Confirm Delete'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
