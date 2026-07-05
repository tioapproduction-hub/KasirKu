import { useState, useMemo } from 'react';
import { Product, CartItem } from '../types';
import { 
  Search, 
  ShoppingCart, 
  Plus, 
  Minus, 
  Trash2, 
  Coins, 
  QrCode, 
  CreditCard,
  CheckCircle,
  Loader2,
  Receipt,
  Sparkles,
  ShoppingBag,
  Package
} from 'lucide-react';

interface CashierViewProps {
  products: Product[];
  onCheckout: (
    items: CartItem[], 
    paymentMethod: 'cash' | 'qris' | 'card', 
    cashReceived: number, 
    changeAmount: number
  ) => Promise<{ success: boolean; receiptUrl?: string; error?: string }>;
  isCheckoutLoading: boolean;
  cashierName: string;
}

export default function CashierView({ products, onCheckout, isCheckoutLoading, cashierName }: CashierViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [cart, setCart] = useState<CartItem[]>([]);
  
  // Checkout state
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'qris' | 'card'>('cash');
  const [cashAmountInput, setCashAmountInput] = useState('');
  const [checkoutResult, setCheckoutResult] = useState<{ receiptUrl?: string } | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // 1. Category extraction
  const categories = useMemo(() => {
    const list = new Set(products.map(p => p.category));
    return ['All', ...Array.from(list)];
  }, [products]);

  // 2. Filtered products list
  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            (p.sku && p.sku.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesCategory = selectedCategory === 'All' || p.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [products, searchQuery, selectedCategory]);

  // 3. Cart computations
  const cartSubtotal = useMemo(() => {
    return cart.reduce((acc, item) => acc + (item.product.price * item.quantity), 0);
  }, [cart]);

  const taxAmount = useMemo(() => {
    return Math.round(cartSubtotal * 0.1); // 10% PB1 tax
  }, [cartSubtotal]);

  const grandTotal = useMemo(() => {
    return cartSubtotal + taxAmount;
  }, [cartSubtotal, taxAmount]);

  const changeAmount = useMemo(() => {
    const cash = Number(cashAmountInput) || 0;
    return Math.max(0, cash - grandTotal);
  }, [cashAmountInput, grandTotal]);

  const canConfirmPayment = useMemo(() => {
    if (paymentMethod === 'cash') {
      return (Number(cashAmountInput) || 0) >= grandTotal;
    }
    return true; // QRIS/Card doesn't need cash change check
  }, [paymentMethod, cashAmountInput, grandTotal]);

  // 4. Cart actions
  const addToCart = (product: Product) => {
    if (product.stock <= 0) return;
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) return prev; // stock limit
        return prev.map(item => 
          item.product.id === product.id 
            ? { ...item, quantity: item.quantity + 1 } 
            : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateCartQuantity = (productId: string, delta: number) => {
    setCart(prev => {
      return prev.map(item => {
        if (item.product.id === productId) {
          const newQty = item.quantity + delta;
          if (newQty <= 0) return null;
          if (newQty > item.product.stock) return item; // stock limit
          return { ...item, quantity: newQty };
        }
        return item;
      }).filter((item): item is CartItem => item !== null);
    });
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
  };

  const clearCart = () => {
    setCart([]);
  };

  // 5. Submit transaction checkout
  const handleOpenCheckout = () => {
    if (cart.length === 0) return;
    setCashAmountInput(String(grandTotal)); // default cash paid is exact grand total
    setCheckoutResult(null);
    setCheckoutError(null);
    setIsCheckoutModalOpen(true);
  };

  const handleConfirmCheckout = async () => {
    if (!canConfirmPayment) return;
    setCheckoutError(null);

    const cash = paymentMethod === 'cash' ? Number(cashAmountInput) : grandTotal;
    const change = paymentMethod === 'cash' ? changeAmount : 0;

    try {
      const res = await onCheckout(cart, paymentMethod, cash, change);
      if (res.success) {
        setCheckoutResult({ receiptUrl: res.receiptUrl });
        setCart([]); // clear cart on success
      } else {
        setCheckoutError(res.error || 'Checkout process failed.');
      }
    } catch (err: any) {
      setCheckoutError(err.message || 'An unexpected error occurred during checkout.');
    }
  };

  const handleCloseCheckoutModal = () => {
    if (!isCheckoutLoading) {
      setIsCheckoutModalOpen(false);
      setCheckoutResult(null);
      setCheckoutError(null);
    }
  };

  const selectSuggestedCash = (amount: number) => {
    setCashAmountInput(String(amount));
  };

  const suggestedCashAmounts = useMemo(() => {
    if (grandTotal <= 0) return [];
    const values = [5000, 10000, 20000, 50000, 100000];
    const suggestions = new Set<number>();
    
    // Add exact amount
    suggestions.add(grandTotal);
    
    // Round to next 10.000 or 50.000
    values.forEach(val => {
      if (val > grandTotal) {
        suggestions.add(val);
      }
      const multiplier = Math.ceil(grandTotal / val);
      if (multiplier > 0) {
        suggestions.add(multiplier * val);
      }
    });

    return Array.from(suggestions)
      .sort((a, b) => a - b)
      .filter(val => val >= grandTotal)
      .slice(0, 4);
  }, [grandTotal]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-160px)] font-sans" id="cashier-view-container">
      {/* Products Side */}
      <div className="lg:col-span-2 flex flex-col space-y-4 h-full min-h-[400px]">
        {/* Search & Category Filter */}
        <div className="bg-white p-5 rounded-3xl border-2 border-slate-200 shadow-sm space-y-4">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4.5 h-4.5" />
            <input 
              type="text" 
              placeholder="Search products by name or SKU..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-11 pr-4 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-2xl focus:outline-none focus:border-indigo-500 text-sm font-sans placeholder-slate-400 transition"
              id="search-products-input"
            />
          </div>

          {/* Categories Tab Pill */}
          <div className="flex gap-2 overflow-x-auto pb-1" id="category-tabs">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold border-2 transition shrink-0 ${
                  selectedCategory === cat 
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' 
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Products Grid */}
        <div className="flex-1 overflow-y-auto pr-1" id="products-grid">
          {filteredProducts.length === 0 ? (
            <div className="bg-white rounded-3xl border-2 border-dashed border-slate-200 p-12 text-center text-slate-400 h-full flex flex-col items-center justify-center space-y-2">
              <ShoppingBag className="w-10 h-10 text-slate-300" />
              <p className="font-bold text-sm">No products found</p>
              <p className="text-xs">Try searching for another product name or filter</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {filteredProducts.map(p => {
                const outOfStock = p.stock <= 0;
                const isLow = p.stock <= 5;
                const inCart = cart.find(item => item.product.id === p.id);
                
                return (
                  <button
                    key={p.id}
                    onClick={() => addToCart(p)}
                    disabled={outOfStock}
                    className={`bg-white rounded-2xl border-2 border-slate-150 shadow-sm hover:border-indigo-300 hover:shadow-md active:scale-[0.98] transition-all p-3 text-left flex flex-col justify-between h-56 relative group overflow-hidden ${
                      outOfStock ? 'opacity-60 cursor-not-allowed bg-slate-50' : ''
                    }`}
                    id={`product-card-${p.id}`}
                  >
                    {/* Badge for stock */}
                    <div className="absolute top-2.5 right-2.5 z-10 flex gap-1">
                      {isLow && !outOfStock && (
                        <span className="bg-amber-100 text-amber-800 text-[9px] px-2 py-0.5 rounded-full font-bold">
                          Low Stock ({p.stock})
                        </span>
                      )}
                      {outOfStock && (
                        <span className="bg-rose-150 text-rose-800 text-[9px] px-2 py-0.5 rounded-full font-bold">
                          Sold Out
                        </span>
                      )}
                      {inCart && (
                        <span className="bg-indigo-600 text-white text-[9px] w-5 h-5 rounded-full flex items-center justify-center font-bold shadow-sm">
                          {inCart.quantity}
                        </span>
                      )}
                    </div>

                    {/* Image or fallback placeholder */}
                    <div className="w-full h-28 bg-slate-50 rounded-xl overflow-hidden mb-3 relative flex items-center justify-center text-slate-300 border border-slate-100">
                      {p.imageUrl ? (
                        <img 
                          src={p.imageUrl} 
                          alt={p.name} 
                          className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <Package className="w-8 h-8 stroke-1.5 text-slate-400" />
                      )}
                    </div>

                    <div className="space-y-1">
                      <span className="text-[10px] text-slate-400 font-mono tracking-wider block uppercase font-bold">
                        {p.category}
                      </span>
                      <h4 className="font-bold text-slate-800 text-xs line-clamp-1 group-hover:text-indigo-600 transition">
                        {p.name}
                      </h4>
                      <div className="flex justify-between items-center pt-1">
                        <span className="font-mono text-indigo-600 font-bold text-xs">
                          Rp {p.price.toLocaleString('id-ID')}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono font-bold">
                          Stock: {p.stock}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Cart sidebar */}
      <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-sm p-5 flex flex-col justify-between h-full" id="cashier-cart">
        <div className="space-y-4 flex-1 flex flex-col overflow-hidden">
          <div className="flex justify-between items-center pb-2 border-b-2 border-slate-100">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-indigo-600" />
              <h3 className="font-bold text-slate-900 font-display text-base">Current Order</h3>
            </div>
            {cart.length > 0 && (
              <button 
                onClick={clearCart} 
                className="text-xs text-rose-500 hover:text-rose-600 hover:underline flex items-center gap-1 font-bold transition"
              >
                Clear Cart
              </button>
            )}
          </div>

          {/* Cart list */}
          <div className="flex-1 overflow-y-auto space-y-3 pr-1" id="cart-items-list">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 text-center space-y-2 py-10">
                <ShoppingCart className="w-10 h-10 text-slate-200 stroke-1" />
                <p className="font-bold text-sm">Cart is empty</p>
                <p className="text-xs max-w-[200px]">Select products on the left to add items to your cashier cart</p>
              </div>
            ) : (
              cart.map(item => (
                <div key={item.product.id} className="flex gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-150 group transition hover:border-indigo-200">
                  <div className="w-12 h-12 bg-white rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center text-slate-300 border border-slate-200">
                    {item.product.imageUrl ? (
                      <img src={item.product.imageUrl} alt={item.product.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <Package className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                  <div className="flex-1 flex flex-col justify-between overflow-hidden">
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs truncate">{item.product.name}</h4>
                      <span className="text-[10px] text-slate-400 font-mono">Rp {item.product.price.toLocaleString('id-ID')}</span>
                    </div>
                    {/* Controls */}
                    <div className="flex justify-between items-center mt-1">
                      <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg p-0.5">
                        <button 
                          onClick={() => updateCartQuantity(item.product.id, -1)}
                          className="p-1 hover:bg-slate-50 text-slate-500 rounded"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-xs font-bold font-mono px-1 w-4 text-center text-slate-800">{item.quantity}</span>
                        <button 
                          onClick={() => updateCartQuantity(item.product.id, 1)}
                          className="p-1 hover:bg-slate-50 text-slate-500 rounded"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <button 
                        onClick={() => removeFromCart(item.product.id)}
                        className="text-slate-400 hover:text-rose-500 p-1 rounded-lg transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Totals panel */}
        <div className="pt-4 border-t-2 border-slate-100 space-y-3 mt-4">
          <div className="space-y-1.5 text-xs text-slate-600">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="font-mono font-bold">Rp {cartSubtotal.toLocaleString('id-ID')}</span>
            </div>
            <div className="flex justify-between">
              <span>PB1 Tax (10%)</span>
              <span className="font-mono font-bold">Rp {taxAmount.toLocaleString('id-ID')}</span>
            </div>
          </div>

          <div className="flex justify-between items-center pt-2.5 border-t border-slate-150">
            <span className="font-bold text-slate-850 text-sm">Grand Total</span>
            <span className="font-mono text-lg font-black text-indigo-600">Rp {grandTotal.toLocaleString('id-ID')}</span>
          </div>

          <button
            onClick={handleOpenCheckout}
            disabled={cart.length === 0}
            className={`w-full py-3 rounded-2xl font-bold text-sm text-white flex justify-center items-center gap-2 shadow-sm transition-all ${
              cart.length === 0 
                ? 'bg-slate-200 cursor-not-allowed shadow-none' 
                : 'bg-indigo-600 hover:bg-indigo-700 hover:shadow-md active:scale-[0.99]'
            }`}
            id="checkout-trigger-btn"
          >
            <ShoppingCart className="w-4 h-4" />
            Check Out Order
          </button>
        </div>
      </div>

      {/* Checkout Dialog Modal */}
      {isCheckoutModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl border-2 border-slate-300 shadow-xl max-w-md w-full overflow-hidden flex flex-col">
            
            {/* Header */}
            <div className="p-5 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-slate-800 text-lg font-display flex items-center gap-2">
                <Receipt className="w-5 h-5 text-indigo-600" />
                POS Order Settlement
              </h3>
              {!isCheckoutLoading && !checkoutResult && (
                <button 
                  onClick={handleCloseCheckoutModal} 
                  className="text-slate-400 hover:text-slate-600 text-sm font-semibold hover:underline"
                >
                  Cancel
                </button>
              )}
            </div>

            {/* Success state */}
            {checkoutResult ? (
              <div className="p-6 text-center space-y-4">
                <div className="mx-auto w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center animate-bounce">
                  <CheckCircle className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-bold text-slate-800 text-lg font-display">Payment Successful!</h4>
                  <p className="text-xs text-slate-500">The transaction has been successfully committed to Google Sheets and a web-receipt has been generated in Google Drive.</p>
                </div>
                {checkoutResult.receiptUrl && (
                  <div className="pt-2">
                    <a 
                      href={checkoutResult.receiptUrl} 
                      target="_blank" 
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 active:bg-emerald-200 border border-emerald-200 rounded-xl transition font-semibold text-sm"
                      id="view-receipt-link-btn"
                    >
                      <Receipt className="w-4 h-4" />
                      View Google Drive Receipt
                    </a>
                  </div>
                )}
                <div className="pt-4 border-t border-slate-100">
                  <button
                    onClick={handleCloseCheckoutModal}
                    className="w-full py-2.5 bg-slate-800 text-white rounded-xl hover:bg-slate-900 font-semibold text-sm transition"
                  >
                    Start New Order
                  </button>
                </div>
              </div>
            ) : (
              /* Settlement / Input State */
              <div className="p-5 space-y-5">
                {/* Total info */}
                <div className="bg-slate-50 p-4 rounded-xl flex justify-between items-center border border-slate-100">
                  <span className="text-xs font-semibold text-slate-500 uppercase">Amount Due</span>
                  <span className="font-mono text-xl font-bold text-slate-800">Rp {grandTotal.toLocaleString('id-ID')}</span>
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Select Payment Method</label>
                  <div className="grid grid-cols-3 gap-3">
                    <button
                      onClick={() => setPaymentMethod('cash')}
                      className={`p-3 border rounded-xl flex flex-col items-center gap-1 text-xs font-semibold transition ${
                        paymentMethod === 'cash' 
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700' 
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Coins className="w-4 h-4" />
                      Cash
                    </button>
                    <button
                      onClick={() => setPaymentMethod('qris')}
                      className={`p-3 border rounded-xl flex flex-col items-center gap-1 text-xs font-semibold transition ${
                        paymentMethod === 'qris' 
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700' 
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <QrCode className="w-4 h-4" />
                      QRIS / E-Pay
                    </button>
                    <button
                      onClick={() => setPaymentMethod('card')}
                      className={`p-3 border rounded-xl flex flex-col items-center gap-1 text-xs font-semibold transition ${
                        paymentMethod === 'card' 
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700' 
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <CreditCard className="w-4 h-4" />
                      Card
                    </button>
                  </div>
                </div>

                {/* Cash Settlement Input */}
                {paymentMethod === 'cash' && (
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Cash Received (Rp)</label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-sm font-semibold">Rp</span>
                        <input
                          type="number"
                          placeholder="0"
                          value={cashAmountInput}
                          onChange={(e) => setCashAmountInput(e.target.value)}
                          className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 font-mono text-sm font-bold text-slate-800 transition"
                          id="cash-amount-received-input"
                        />
                      </div>
                    </div>

                    {/* Quick cash pills */}
                    <div className="flex flex-wrap gap-1.5">
                      {suggestedCashAmounts.map(val => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => selectSuggestedCash(val)}
                          className="px-2.5 py-1 text-[11px] font-mono font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-200 transition"
                        >
                          Rp {val.toLocaleString('id-ID')}
                        </button>
                      ))}
                    </div>

                    {/* Live change amount indicator */}
                    <div className="flex justify-between items-center py-2 px-3 bg-amber-50 rounded-xl border border-amber-100 text-xs">
                      <span className="font-medium text-amber-800">Return Change</span>
                      <strong className="font-mono text-amber-900 font-bold text-sm">
                        Rp {changeAmount.toLocaleString('id-ID')}
                      </strong>
                    </div>

                    {!canConfirmPayment && (
                      <p className="text-[11px] text-rose-500 font-medium">
                        * Cash received is less than the Grand Total amount.
                      </p>
                    )}
                  </div>
                )}

                {/* QRIS or CARD instructions info */}
                {paymentMethod !== 'cash' && (
                  <div className="p-3 bg-indigo-50 border border-indigo-100 text-indigo-800 text-xs rounded-xl flex gap-2 items-start">
                    <Sparkles className="w-4.5 h-4.5 shrink-0 text-indigo-600 mt-0.5 animate-pulse" />
                    <div>
                      <p className="font-semibold">Interactive Auto-Verification</p>
                      <p className="text-[11px] text-indigo-750 mt-0.5">Please swipe/dip card on payment terminal or scan the static QRIS code. Once approved on terminal, click confirm to log the sale.</p>
                    </div>
                  </div>
                )}

                {checkoutError && (
                  <div className="p-3 bg-rose-50 border border-rose-100 text-rose-600 text-xs rounded-xl font-medium">
                    {checkoutError}
                  </div>
                )}

                {/* Confirm Actions */}
                <div className="pt-2 border-t border-slate-100">
                  <button
                    onClick={handleConfirmCheckout}
                    disabled={isCheckoutLoading || !canConfirmPayment}
                    className={`w-full py-3 rounded-xl font-bold text-sm text-white flex justify-center items-center gap-2 shadow-sm transition-all ${
                      isCheckoutLoading || !canConfirmPayment
                        ? 'bg-slate-300 cursor-not-allowed shadow-none'
                        : 'bg-indigo-600 hover:bg-indigo-700 hover:shadow-md'
                    }`}
                    id="confirm-payment-btn"
                  >
                    {isCheckoutLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Generating Receipt & Syncing...
                      </>
                    ) : (
                      <>
                        Commit Transaction
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
