import React, { useState, useEffect, useRef } from 'react';
import { useCart, CartItem, LoyaltyCustomer } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { 
  Search, Scan, Plus, Minus, Trash2, UserPlus, CreditCard, 
  ChevronRight, RefreshCw, Printer, AlertCircle, Bookmark, Play, Check 
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export const POSBilling: React.FC = () => {
  const { user } = useAuth();
  const {
    items, customer, couponCode, cartNotes, heldCarts,
    addToCart, removeFromCart, updateQuantity, updateDiscount, updateGst,
    setCustomer, setCouponCode, setCartNotes, clearCart, holdCart,
    resumeCart, deleteHeldCart, getTotals
  } = useCart();

  const [searchQuery, setSearchQuery] = useState('');
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  // Track which cart item row is expanded for inline editing
  const [expandedItemKey, setExpandedItemKey] = useState<string | null>(null);
  // Overall bill discount
  const [overallDiscType, setOverallDiscType] = useState<'pct' | 'flat'>('pct');
  const [overallDiscValue, setOverallDiscValue] = useState('');
  // Flow: FinalReview → Payment → Confirm
  const [showFinalReview, setShowFinalReview] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // CRM Search States
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerResult, setCustomerResult] = useState<LoyaltyCustomer[]>([]);
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');

  // Payment Modal States
  const [showPayment, setShowPayment] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'CARD' | 'UPI' | 'WALLET' | 'SPLIT'>('CASH');
  const [cashPaid, setCashPaid] = useState('');
  const [upiPaid, setUpiPaid] = useState('');
  const [cardPaid, setCardPaid] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Manual / Custom Item Modal State
  const [showManualItemModal, setShowManualItemModal] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [manualPrice, setManualPrice] = useState('');
  const [manualMrp, setManualMrp] = useState('');
  const [manualDiscount, setManualDiscount] = useState('0');
  const [manualSize, setManualSize] = useState('M');
  const [manualColor, setManualColor] = useState('Custom');
  const [manualGst, setManualGst] = useState('5');

  const handleAddManualItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName || !manualPrice) return;
    const priceNum = parseFloat(manualPrice) || 0;
    const mrpNum = parseFloat(manualMrp) || priceNum;
    const customProduct = {
      id: Date.now(),
      name: manualName,
      barcode: manualCode || `MANUAL-${Date.now().toString().slice(-6)}`,
      sku: manualCode || `MANUAL-${Date.now().toString().slice(-6)}`,
      sellingPrice: priceNum,
      mrp: mrpNum,
      discountPercentage: Math.max(0, Math.min(100, parseFloat(manualDiscount) || 0)),
      gstPercentage: parseFloat(manualGst) || 5,
      size: manualSize || 'Free Size',
      color: manualColor || 'Custom',
      stock: 999
    };
    addToCart(customProduct, customProduct.size, customProduct.color);
    setManualName('');
    setManualCode('');
    setManualPrice('');
    setManualMrp('');
    setManualDiscount('0');
    setManualSize('M');
    setManualColor('Custom');
    setShowManualItemModal(false);
  };

  // Printing & Post-Sale Invoice State
  const [invoiceDetails, setInvoiceDetails] = useState<any>(null);
  const [printFormat, setPrintFormat] = useState<'thermal_80mm' | 'a4'>('thermal_80mm');
  const [errorMsg, setErrorMsg] = useState('');

  // Scanning Ref
  const scanInputRef = useRef<HTMLInputElement>(null);

  // Calculations — includes overall bill discount on top of per-item discounts
  // and scales inclusive GST proportionally when a bill-level discount is applied.
  const totals = (() => {
    const base = getTotals();
    const rawOverall = Math.max(0, parseFloat(overallDiscValue) || 0);
    const overallVal = overallDiscType === 'pct' ? Math.min(100, rawOverall) : rawOverall;
    const extraDisc = overallDiscType === 'pct'
      ? base.grandTotal * (overallVal / 100)
      : Math.min(overallVal, base.grandTotal);
    const grandTotal = Math.max(0, Math.round((base.grandTotal - extraDisc) * 100) / 100);
    const scaleFactor = base.grandTotal > 0 ? grandTotal / base.grandTotal : 0;
    const gstTotal = Math.round(base.gstTotal * scaleFactor * 100) / 100;
    return {
      subtotal: base.subtotal,
      discountTotal: Math.round((base.discountTotal + extraDisc) * 100) / 100,
      gstTotal,
      grandTotal,
      extraDisc: Math.round(extraDisc * 100) / 100,
    };
  })();

  const handleClearCart = () => {
    clearCart();
    setOverallDiscValue('');
    setOverallDiscType('pct');
  };

  // Match selected category AND any descendant subcategories (e.g. "Shirts" -> Casual/Formal Shirts)
  const matchesSelectedCategory = (product: any) => {
    if (!selectedCategory) return true;
    const matchingIds = new Set<number>([selectedCategory]);
    let expanded = true;
    while (expanded) {
      expanded = false;
      for (const cat of categories) {
        const parentId = cat?.parentCategory?.id ?? cat?.parentId ?? cat?.parent_id;
        if (parentId != null && matchingIds.has(parentId) && !matchingIds.has(cat.id)) {
          matchingIds.add(cat.id);
          expanded = true;
        }
      }
    }
    const productCatId = product?.category?.id ?? product?.categoryId;
    return productCatId != null && matchingIds.has(productCatId);
  };

  // Load Categories & Brands
  const loadFilters = async () => {
    try {
      const res = await fetch('/api/categories', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('elite_token')}` }
      });
      if (res.ok) {
        const data = await res.json();
        setCategories(data);
      }
    } catch (e) {
      setCategories([
        { id: 1, name: 'Shirts' },
        { id: 2, name: 'Trousers' },
        { id: 3, name: 'Suits & Blazers' },
        { id: 4, name: 'Jeans' }
      ]);
    }
  };

  // Search Products
  const searchCatalog = async (query: string) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('elite_token');
      const res = await fetch(`/api/products?search=${encodeURIComponent(query)}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setProducts(data);
      }
    } catch (e) {
      // Mock Fallback Products for POS Quick Selection
      const fallbackProducts = [
        { id: 1, name: 'Louis Philippe Formal White Shirt', sellingPrice: 2499, mrp: 2499, barcode: '8901234560012', size: '38', color: 'White', discountPercentage: 10, gstPercentage: 5, stock: 25 },
        { id: 2, name: 'Allen Solly Checked Casual Shirt', sellingPrice: 1899, mrp: 1899, barcode: '8901234560029', size: 'M', color: 'Blue', discountPercentage: 0, gstPercentage: 5, stock: 18 },
        { id: 3, name: 'Raymond Premium Navy Blazer', sellingPrice: 6999, mrp: 7499, barcode: '8901234560036', size: '40', color: 'Navy', discountPercentage: 15, gstPercentage: 12, stock: 8 },
        { id: 4, name: 'Levi\'s 511 Slim Fit Jeans', sellingPrice: 3299, mrp: 3299, barcode: '8901234560043', size: '32', color: 'Indigo', discountPercentage: 5, gstPercentage: 12, stock: 4 },
        { id: 5, name: 'Peter England Formal Black Trouser', sellingPrice: 1599, mrp: 1599, barcode: '8901234560050', size: '30', color: 'Black', discountPercentage: 20, gstPercentage: 5, stock: 30 }
      ];
      setProducts(fallbackProducts.filter(p => 
        p.name.toLowerCase().includes(query.toLowerCase()) || 
        p.barcode.includes(query)
      ));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFilters();
    searchCatalog('');
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    searchCatalog(searchQuery);
  };

  // Simulating Barcode Scan
  const handleBarcodeScan = async (barcodeVal: string) => {
    try {
      const token = localStorage.getItem('elite_token');
      const res = await fetch(`/api/products/barcode/${barcodeVal}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const prod = await res.json();
        addToCart(prod, prod.size, prod.color);
        setSearchQuery('');
      } else {
        throw new Error();
      }
    } catch (e) {
      // Offline fallback lookup
      const fallbackProducts = [
        { id: 1, name: 'Louis Philippe Formal White Shirt', sellingPrice: 2499, mrp: 2499, barcode: '8901234560012', size: '38', color: 'White', discountPercentage: 10, gstPercentage: 5 },
        { id: 2, name: 'Allen Solly Checked Casual Shirt', sellingPrice: 1899, mrp: 1899, barcode: '8901234560029', size: 'M', color: 'Blue', discountPercentage: 0, gstPercentage: 5 },
        { id: 3, name: 'Raymond Premium Navy Blazer', sellingPrice: 6999, mrp: 7499, barcode: '8901234560036', size: '40', color: 'Navy', discountPercentage: 15, gstPercentage: 12 },
        { id: 4, name: 'Levi\'s 511 Slim Fit Jeans', sellingPrice: 3299, mrp: 3299, barcode: '8901234560043', size: '32', color: 'Indigo', discountPercentage: 5, gstPercentage: 12 },
        { id: 5, name: 'Peter England Formal Black Trouser', sellingPrice: 1599, mrp: 1599, barcode: '8901234560050', size: '30', color: 'Black', discountPercentage: 20, gstPercentage: 5 }
      ];
      const match = fallbackProducts.find(p => p.barcode === barcodeVal);
      if (match) {
        addToCart(match, match.size, match.color);
        setSearchQuery('');
      } else {
        alert('Product with scanned barcode not found');
      }
    }
  };

  // Search Customer CRM
  const handleCustomerSearch = async (phone: string) => {
    setCustomerSearch(phone);
    if (phone.length < 3) {
      setCustomerResult([]);
      return;
    }
    try {
      const res = await fetch(`/api/customers/phone/${encodeURIComponent(phone)}`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('elite_token')}` }
      });
      if (res.ok) {
        const cust = await res.json();
        setCustomerResult([cust]);
      } else {
        setCustomerResult([]);
      }
    } catch (e) {
      // Mock lookup offline
      const mockCustomers = [
        { id: 2, name: 'Aditya Sharma', phone: '9876543219', membershipStatus: 'GOLD', loyaltyPoints: 250, walletBalance: 120.00 },
        { id: 3, name: 'Vikram Malhotra', phone: '9988776655', membershipStatus: 'PLATINUM', loyaltyPoints: 1200, walletBalance: 500.00 }
      ];
      setCustomerResult(mockCustomers.filter(c => c.phone.startsWith(phone)));
    }
  };

  // Add Customer
  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomerName || !newCustomerPhone) return;

    try {
      const res = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('elite_token')}` },
        body: JSON.stringify({ name: newCustomerName, phone: newCustomerPhone }),
      });
      if (res.ok) {
        const data = await res.json();
        setCustomer(data);
        setShowAddCustomer(false);
        setNewCustomerName('');
        setNewCustomerPhone('');
      }
    } catch (e) {
      // Offline add
      const mockNew = {
        id: Math.floor(Math.random() * 1000) + 10,
        name: newCustomerName,
        phone: newCustomerPhone,
        membershipStatus: 'SILVER',
        loyaltyPoints: 0,
        walletBalance: 0.00
      };
      setCustomer(mockNew);
      setShowAddCustomer(false);
      setNewCustomerName('');
      setNewCustomerPhone('');
    }
  };

  // Complete Payment Submission
  const handlePaymentSubmit = async () => {
    setIsSubmitting(true);
    setErrorMsg('');

    // Precalculate split values
    let splitMap: any = {};
    let paidAmt = totals.grandTotal;

    if (paymentMethod === 'WALLET') {
      if (!customer || customer.id === 1) {
        setErrorMsg("Customer required for Wallet checkout");
        setIsSubmitting(false);
        return;
      }
      if (customer.walletBalance < totals.grandTotal) {
        setErrorMsg(`Insufficient wallet balance. Available: ₹${customer.walletBalance}, Required: ₹${totals.grandTotal}`);
        setIsSubmitting(false);
        return;
      }
    }

    if (paymentMethod === 'SPLIT') {
      const cash = parseFloat(cashPaid) || 0;
      const upi = parseFloat(upiPaid) || 0;
      const card = parseFloat(cardPaid) || 0;
      splitMap = { CASH: cash, UPI: upi, CARD: card };
      paidAmt = cash + upi + card;

      if (paidAmt < totals.grandTotal) {
        setErrorMsg(`Insufficient split payments. Paid: ₹${paidAmt}, Required: ₹${totals.grandTotal}`);
        setIsSubmitting(false);
        return;
      }
    }

    const payload = {
      customerId: customer?.id || 1,
      cashierId: user?.id || 1,
      subtotal: totals.subtotal,
      discountAmount: totals.discountTotal,
      couponCode: couponCode,
      gstAmount: totals.gstTotal,
      totalAmount: totals.grandTotal,
      paidAmount: paidAmt,
      paymentStatus: 'PAID',
      paymentMethod: paymentMethod,
      splitPayments: paymentMethod === 'SPLIT' ? JSON.stringify(splitMap) : null,
      holdStatus: false,
      cartNotes: cartNotes,
      items: items.map(i => ({
        productId: i.id,
        quantity: i.quantity,
        unitPrice: i.price,
        mrp: i.mrp,
        discountPercentage: i.discountPercentage,
        gstPercentage: i.gstPercentage,
        subtotal: (i.price * (1 - i.discountPercentage / 100)) * i.quantity
      }))
    };

    try {
      const res = await fetch('/api/sales', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('elite_token')}`
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || 'Checkout execution failed.');
      }

      const completedSale = await res.json();
      setInvoiceDetails(completedSale);
      handleClearCart();
      setShowPayment(false);
    } catch (err: any) {
      // Local check offline fallback invoice printing
      const randomNum = Math.floor(Math.random() * 900) + 100;
      const mockSale = {
        id: Math.floor(Math.random() * 10000),
        saleNumber: `INV-${new Date().toISOString().replace(/-/g, '').replace(/:/g, '').replace(/T/g, '').slice(0, 14)}-${randomNum}`,
        saleDate: new Date().toISOString(),
        customer: customer,
        totalAmount: totals.grandTotal,
        subtotal: totals.subtotal,
        discountAmount: totals.discountTotal,
        gstAmount: totals.gstTotal,
        paymentMethod: paymentMethod,
        items: items.map(i => ({
          product: { name: i.name, sku: i.sku, size: i.selectedSize, color: i.selectedColor },
          quantity: i.quantity,
          unitPrice: i.price,
          subtotal: (i.price * (1 - i.discountPercentage / 100)) * i.quantity
        }))
      };
      setInvoiceDetails(mockSale);
      handleClearCart();
      setShowPayment(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownloadPdf = async (id: number, filename: string) => {
    try {
      const res = await fetch(`/api/sales/${id}/invoice/pdf`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('elite_token')}`
        }
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
      } else {
        alert("Error generating invoice PDF from server");
      }
    } catch (err) {
      alert("Error connecting to server for PDF download");
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="h-full flex flex-col lg:flex-row gap-6 relative">
      
      {/* 1. LEFT SIDE: CATALOG PANEL */}
      <div className="flex-1 flex flex-col gap-5 lg:h-[calc(100vh-140px)] overflow-hidden">
        {/* Search and Filters */}
        <div className="glass-card p-4 space-y-4">
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-3 w-5 h-5 text-slate-400" />
              <input
                type="text"
                placeholder="Scan barcode or search name/SKU..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-12 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
              <button 
                type="button" 
                onClick={() => {
                  const bc = prompt("Enter mock scanned barcode (e.g. 8901234560012, 8901234560043):");
                  if (bc) handleBarcodeScan(bc);
                }}
                className="absolute right-3 top-2.5 p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Scan className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <button type="submit" className="glass-btn-primary py-2.5">Search</button>
            <button
              type="button"
              onClick={() => {
                setManualName(searchQuery);
                setShowManualItemModal(true);
              }}
              className="glass-btn-secondary py-2.5 text-xs flex items-center gap-1 shrink-0 dark:border-yellow-400/30 text-yellow-500 font-bold"
              title="Add Custom / Unlisted Cloth Item"
            >
              <Plus className="w-4 h-4" /> Manual Item
            </button>
          </form>

          {/* Quick Categories Bar */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            <button
              onClick={() => setSelectedCategory(null)}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                selectedCategory === null 
                  ? 'bg-primary text-white' 
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                  selectedCategory === cat.id 
                    ? 'bg-primary text-white' 
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Product Selection Catalog Grid */}
        <div className="flex-1 overflow-y-auto pr-1">
          {loading ? (
            <div className="flex justify-center py-12"><RefreshCw className="w-8 h-8 text-primary animate-spin" /></div>
          ) : (
            <>
              {products.filter(matchesSelectedCategory).length === 0 ? (
                <div className="text-center py-16 space-y-4 glass-card p-8">
                  <p className="text-slate-500 dark:text-slate-400 font-medium text-sm">
                    {searchQuery ? `No catalog product found for "${searchQuery}"` : 'No products available in this category'}
                  </p>
                  <p className="text-xs text-slate-400">You can manually add custom cloth details (Name, Code & Price) directly to the cart.</p>
                  <button
                    onClick={() => {
                      setManualName(searchQuery);
                      setShowManualItemModal(true);
                    }}
                    className="glass-btn-primary mx-auto text-xs py-2.5 px-5"
                  >
                    <Plus className="w-4 h-4" /> Add Custom Cloth Item to Cart
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {products
                    .filter(matchesSelectedCategory)
                    .map((product) => (
                      <motion.div
                        key={product.id}
                        whileHover={{ y: -2 }}
                        className="glass-card p-4 flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer"
                        onClick={() => addToCart(product, product.size || 'M', product.color || 'Blue')}
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/30 text-primary uppercase">
                              {product.color} | {product.size}
                            </span>
                            <span className={`text-[10px] font-semibold ${product.stock <= 5 ? 'text-danger' : 'text-slate-400'}`}>
                              Stock: {product.stock}
                            </span>
                          </div>
                          <h4 className="font-semibold text-sm line-clamp-2">{product.name}</h4>
                          <p className="text-xs text-slate-400">SKU: {product.sku}</p>
                        </div>
                        
                        <div className="flex items-end justify-between mt-4">
                          <div>
                            {product.discountPercentage > 0 && (
                              <span className="text-[10px] line-through text-slate-400 font-sans block">
                                ₹{product.mrp}
                              </span>
                            )}
                            <span className="font-bold text-sm text-slate-900 dark:text-slate-100 font-sans">
                              ₹{product.sellingPrice}
                            </span>
                          </div>
                          <div className="p-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary hover:text-white transition-colors">
                            <Plus className="w-4 h-4" />
                          </div>
                        </div>
                      </motion.div>
                    ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* 2. RIGHT SIDE: ACTIVE POS CHECKOUT DRAWER */}
      <div className="w-full lg:w-[420px] shrink-0 glass-card p-5 flex flex-col justify-between gap-5 lg:h-[calc(100vh-140px)] shadow-2xl">
        
        {/* Customer Search & Select */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-600 dark:text-slate-400">Customer CRM</h3>
            <button 
              onClick={() => setShowAddCustomer(true)} 
              className="text-xs text-primary font-medium hover:underline flex items-center gap-1"
            >
              <UserPlus className="w-3.5 h-3.5" /> Add New
            </button>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search customer by mobile..."
              value={customerSearch}
              onChange={(e) => handleCustomerSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 focus:outline-none focus:ring-1 focus:ring-primary"
            />
            {customerResult.length > 0 && (
              <div className="absolute left-0 right-0 top-11 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-20 overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
                {customerResult.map(c => (
                  <div 
                    key={c.id} 
                    className="p-3 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer flex justify-between items-center"
                    onClick={() => {
                      setCustomer(c);
                      setCustomerSearch('');
                      setCustomerResult([]);
                    }}
                  >
                    <div>
                      <p className="font-bold">{c.name}</p>
                      <p className="text-slate-400">{c.phone} | Tier: {c.membershipStatus}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Active loyalty display */}
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 flex justify-between items-center text-xs">
            <div>
              <p className="font-semibold text-slate-800 dark:text-slate-200">{customer?.name}</p>
              <p className="text-slate-400">{customer?.phone}</p>
            </div>
            {customer && customer.id !== 1 && (
              <div className="text-right">
                <span className="px-2 py-0.5 rounded-full bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600 text-[10px] font-bold block mb-1">
                  {customer.membershipStatus}
                </span>
                <p className="text-[10px] text-slate-400">{customer.loyaltyPoints} points</p>
              </div>
            )}
          </div>
        </div>

        {/* Cart Item List */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-2 py-12">
              <AlertCircle className="w-10 h-10 stroke-[1.5]" />
              <p className="text-sm">Empty Cart. Select clothing items.</p>
            </div>
          ) : (
            items.map((item) => {
              const itemKey = `${item.id}-${item.selectedSize}-${item.selectedColor}`;
              const isExpanded = expandedItemKey === itemKey;
              const lineTotal = (item.price * item.quantity * (1 - item.discountPercentage / 100));
              return (
                <div key={itemKey} className="border-b border-slate-100 dark:border-slate-800/80 pb-3 space-y-1.5">
                  {/* ── Row 1: Name + qty controls + delete ── */}
                  <div className="flex gap-3 justify-between items-start text-xs">
                    <div className="flex-1 space-y-1 min-w-0">
                      <h4 className="font-semibold line-clamp-1">{item.name}</h4>
                      <div className="flex gap-2 text-[10px]">
                        <span className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded">
                          Size: {item.selectedSize}
                        </span>
                        <span className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded">
                          Color: {item.selectedColor}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="font-bold font-sans">₹{item.price}</span>
                        {item.discountPercentage > 0 && (
                          <span className="text-[10px] text-danger font-bold">({item.discountPercentage}% OFF)</span>
                        )}
                        <span className="text-[10px] text-slate-400">GST: {item.gstPercentage}%</span>
                        <span className="ml-auto text-[10px] font-bold text-emerald-500">= ₹{lineTotal.toFixed(2)}</span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <div className="flex items-center border border-slate-200 dark:border-slate-800 rounded-lg">
                        <button
                          onClick={() => updateQuantity(item.id, item.selectedSize, item.selectedColor, item.quantity - 1)}
                          className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-7 text-center font-bold text-xs">{item.quantity}</span>
                        <button
                          onClick={() => updateQuantity(item.id, item.selectedSize, item.selectedColor, item.quantity + 1)}
                          className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="flex gap-1">
                        {/* Edit Discount/GST toggle button */}
                        <button
                          onClick={() => setExpandedItemKey(isExpanded ? null : itemKey)}
                          title="Edit Discount & GST"
                          className={`p-1 rounded text-[10px] font-bold border transition-colors ${
                            isExpanded
                              ? 'bg-yellow-500/20 border-yellow-400/50 text-yellow-500'
                              : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          %
                        </button>
                        <button
                          onClick={() => removeFromCart(item.id, item.selectedSize, item.selectedColor)}
                          className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 text-danger rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* ── Row 2: Inline Discount & GST editor (visible when expanded) ── */}
                  {isExpanded && (
                    <div className="flex gap-2 px-1 pt-1 pb-0.5 bg-yellow-500/5 border border-yellow-400/20 rounded-xl">
                      <div className="flex-1">
                        <label className="text-[9px] font-bold text-yellow-600 uppercase block mb-0.5">Discount %</label>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="1"
                            value={item.discountPercentage}
                            onChange={(e) =>
                              updateDiscount(item.id, item.selectedSize, item.selectedColor, parseFloat(e.target.value) || 0)
                            }
                            className="w-full px-2 py-1 text-xs rounded-lg border border-yellow-400/30 bg-white/60 dark:bg-slate-900/60 text-center font-bold focus:outline-none focus:ring-1 focus:ring-yellow-400"
                          />
                          <span className="text-[10px] text-slate-400">%</span>
                        </div>
                        <div className="flex gap-1 mt-1">
                          {[0, 5, 10, 15, 20].map(v => (
                            <button
                              key={v}
                              onClick={() => updateDiscount(item.id, item.selectedSize, item.selectedColor, v)}
                              className={`flex-1 py-0.5 rounded text-[9px] font-bold transition-colors ${
                                item.discountPercentage === v
                                  ? 'bg-yellow-500 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-yellow-100'
                              }`}
                            >
                              {v}%
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="w-px bg-yellow-400/20 self-stretch" />
                      <div className="flex-1">
                        <label className="text-[9px] font-bold text-blue-500 uppercase block mb-0.5">GST %</label>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="0"
                            max="28"
                            step="1"
                            value={item.gstPercentage}
                            onChange={(e) =>
                              updateGst(item.id, item.selectedSize, item.selectedColor, parseFloat(e.target.value) || 0)
                            }
                            className="w-full px-2 py-1 text-xs rounded-lg border border-blue-400/30 bg-white/60 dark:bg-slate-900/60 text-center font-bold focus:outline-none focus:ring-1 focus:ring-blue-400"
                          />
                          <span className="text-[10px] text-slate-400">%</span>
                        </div>
                        <div className="flex gap-1 mt-1">
                          {[0, 5, 12, 18, 28].map(v => (
                            <button
                              key={v}
                              onClick={() => updateGst(item.id, item.selectedSize, item.selectedColor, v)}
                              className={`flex-1 py-0.5 rounded text-[9px] font-bold transition-colors ${
                                item.gstPercentage === v
                                  ? 'bg-blue-500 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-blue-100'
                              }`}
                            >
                              {v}%
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Pricing Totals Card */}
        <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800/80">
          
          <div className="flex justify-between text-xs text-slate-500">
            <span>Subtotal</span>
            <span className="font-semibold font-sans">₹{totals.subtotal}</span>
          </div>

          <div className="flex justify-between text-xs text-danger">
            <span>Discount</span>
            <span className="font-semibold font-sans">-₹{totals.discountTotal}</span>
          </div>

          <div className="flex justify-between text-xs text-slate-500">
            <span>GST Tax (incl.)</span>
            <span className="font-semibold font-sans">₹{totals.gstTotal}</span>
          </div>

          {/* Coupon Entry */}
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Coupon Code (e.g. WELCOME10)"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value)}
              className="flex-1 px-3 py-1.5 text-[11px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40"
            />
          </div>

          {/* Overall Bill Discount */}
          <div className="p-2 rounded-xl bg-yellow-500/5 border border-yellow-400/20 space-y-1.5">
            <p className="text-[9px] font-bold text-yellow-600 uppercase">Overall Bill Discount</p>
            <div className="flex gap-1.5 items-center">
              <button
                onClick={() => setOverallDiscType('pct')}
                className={`px-2 py-1 rounded text-[9px] font-bold border transition-colors ${
                  overallDiscType === 'pct' ? 'bg-yellow-500 text-white border-yellow-500' : 'border-slate-300 dark:border-slate-700 text-slate-500'
                }`}
              >%</button>
              <button
                onClick={() => setOverallDiscType('flat')}
                className={`px-2 py-1 rounded text-[9px] font-bold border transition-colors ${
                  overallDiscType === 'flat' ? 'bg-yellow-500 text-white border-yellow-500' : 'border-slate-300 dark:border-slate-700 text-slate-500'
                }`}
              >₹ Flat</button>
              <input
                type="number"
                min="0"
                placeholder={overallDiscType === 'pct' ? '0 %' : '0 ₹'}
                value={overallDiscValue}
                onChange={(e) => setOverallDiscValue(e.target.value)}
                className="flex-1 px-2 py-1 text-xs rounded-lg border border-yellow-400/30 bg-white/60 dark:bg-slate-900/60 font-bold text-center focus:outline-none focus:ring-1 focus:ring-yellow-400"
              />
              {overallDiscValue && (
                <button onClick={() => setOverallDiscValue('')} className="text-[10px] text-slate-400 hover:text-danger">✕</button>
              )}
            </div>
            {totals.extraDisc > 0 && (
              <p className="text-[9px] text-yellow-600 font-bold">-₹{totals.extraDisc} extra off applied</p>
            )}
          </div>

          <div className="flex justify-between text-base font-bold pt-2 border-t border-slate-200 dark:border-slate-800">
            <span>Grand Total</span>
            <span className="text-primary font-sans">₹{totals.grandTotal}</span>
          </div>
        </div>

        {/* Hold, Clear, Pay Action Panel */}
        <div className="grid grid-cols-2 gap-2">
          <button 
            type="button" 
            onClick={holdCart}
            disabled={items.length === 0}
            className="py-2.5 bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-600 dark:text-yellow-500 rounded-xl font-bold text-xs flex items-center justify-center gap-1 transition-colors disabled:opacity-50"
          >
            <Bookmark className="w-3.5 h-3.5" /> Hold Bill
          </button>
          <button 
            type="button" 
            onClick={handleClearCart}
            disabled={items.length === 0 && !overallDiscValue}
            className="py-2.5 bg-danger/10 hover:bg-danger/20 text-danger rounded-xl font-bold text-xs flex items-center justify-center gap-1 transition-colors disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear Cart
          </button>
        </div>
        <button 
          type="button" 
          onClick={() => setShowFinalReview(true)}
          disabled={items.length === 0}
          className="w-full py-4 mt-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black uppercase tracking-wider text-xs flex items-center justify-center gap-1.5 transition-all shadow-xl shadow-emerald-600/20 disabled:opacity-50"
        >
          <CreditCard className="w-5 h-5" /> Review &amp; Checkout →
        </button>
      </div>

      {/* Held Carts Peek Drawer (floating bar on bottom-left if held cards exist) */}
      {heldCarts.length > 0 && (
        <div className="absolute bottom-5 left-5 z-20 flex gap-2 overflow-x-auto p-2 bg-slate-900/80 rounded-2xl border border-slate-800 backdrop-blur max-w-sm">
          <span className="text-[10px] text-yellow-500 font-bold shrink-0 self-center pl-1">Held bills:</span>
          {heldCarts.map((h) => (
            <button
              key={h.id}
              onClick={() => resumeCart(h.id)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 text-[10px] text-white flex items-center gap-1 hover:bg-slate-700 font-medium"
            >
              <Play className="w-2.5 h-2.5" /> {h.customer?.name} ({h.holdTime})
            </button>
          ))}
        </div>
      )}

      {/* 3. MODAL overlays: Add Customer */}
      {showAddCustomer && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 flex items-center justify-center p-4">
          <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} className="glass-card max-w-sm w-full p-6 space-y-4">
            <h3 className="font-bold text-lg">Add Loyalty Customer</h3>
            <form onSubmit={handleAddCustomer} className="space-y-4">
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Customer Name</label>
                <input 
                  type="text" 
                  value={newCustomerName} 
                  onChange={(e) => setNewCustomerName(e.target.value)} 
                  className="glass-input" 
                  placeholder="E.g. Vikram Malhotra" 
                  required
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Phone Number</label>
                <input 
                  type="text" 
                  value={newCustomerPhone} 
                  onChange={(e) => setNewCustomerPhone(e.target.value)} 
                  className="glass-input" 
                  placeholder="10-digit number" 
                  required
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowAddCustomer(false)} className="flex-1 glass-btn-secondary">Cancel</button>
                <button type="submit" className="flex-1 glass-btn-primary">Register</button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* MANUAL / CUSTOM ITEM MODAL */}
      {showManualItemModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-30 flex items-center justify-center p-4">
          <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} className="glass-card max-w-md w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-yellow-400/20 pb-3">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  Add Manual Cloth Item
                </h3>
                <p className="text-xs text-slate-400">Enter details for unlisted or custom clothing items</p>
              </div>
              <button 
                onClick={() => setShowManualItemModal(false)}
                className="text-slate-400 hover:text-slate-200 text-xs font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddManualItem} className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Cloth / Item Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Custom Silk Kurta, Designer Blazer..."
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  className="glass-input text-xs"
                  required
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Item Code / SKU</label>
                  <input
                    type="text"
                    placeholder="e.g. CUST-001"
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                    className="glass-input text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Selling Price (₹) *</label>
                  <input
                    type="number"
                    placeholder="e.g. 1500"
                    value={manualPrice}
                    onChange={(e) => setManualPrice(e.target.value)}
                    className="glass-input text-xs font-bold"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">MRP (₹)</label>
                  <input
                    type="number"
                    placeholder="e.g. 1500"
                    value={manualMrp}
                    onChange={(e) => setManualMrp(e.target.value)}
                    className="glass-input text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-yellow-500 dark:text-yellow-400 uppercase block mb-1">Discount (%)</label>
                  <input
                    type="number"
                    placeholder="0"
                    min="0"
                    max="100"
                    value={manualDiscount}
                    onChange={(e) => setManualDiscount(e.target.value)}
                    className="glass-input text-xs font-bold text-yellow-500 border-yellow-400/30"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Size</label>
                  <select
                    value={manualSize}
                    onChange={(e) => setManualSize(e.target.value)}
                    className="glass-input text-xs"
                  >
                    <option value="S">S</option>
                    <option value="M">M</option>
                    <option value="L">L</option>
                    <option value="XL">XL</option>
                    <option value="XXL">XXL</option>
                    <option value="38">38</option>
                    <option value="40">40</option>
                    <option value="42">42</option>
                    <option value="Free Size">Free Size</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">GST Tax (%)</label>
                  <select
                    value={manualGst}
                    onChange={(e) => setManualGst(e.target.value)}
                    className="glass-input text-xs"
                  >
                    <option value="0">0%</option>
                    <option value="5">5%</option>
                    <option value="12">12%</option>
                    <option value="18">18%</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Color / Design</label>
                <input
                  type="text"
                  placeholder="e.g. Navy Blue, Embroidery, Plain..."
                  value={manualColor}
                  onChange={(e) => setManualColor(e.target.value)}
                  className="glass-input text-xs"
                />
              </div>

              <div className="flex gap-2 pt-3 border-t border-slate-200 dark:border-yellow-400/20">
                <button
                  type="button"
                  onClick={() => setShowManualItemModal(false)}
                  className="flex-1 glass-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 glass-btn-primary"
                >
                  Add to Cart
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* ── FINAL BILL REVIEW MODAL ── */}
      {showFinalReview && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-30 flex items-center justify-center p-4 overflow-y-auto">
          <motion.div initial={{ scale: 0.97, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="glass-card max-w-2xl w-full p-6 space-y-5 my-8">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-yellow-400/20 pb-3">
              <div>
                <h3 className="font-black text-lg tracking-tight">📋 Final Bill Review</h3>
                <p className="text-xs text-slate-400">Review &amp; modify before completing payment</p>
              </div>
              <button onClick={() => setShowFinalReview(false)} className="text-slate-400 hover:text-slate-200 font-bold text-sm">✕</button>
            </div>

            {/* Item-by-item list with inline edit */}
            <div className="space-y-3 max-h-[45vh] overflow-y-auto pr-1">
              {items.map((item) => {
                const itemKey = `${item.id}-${item.selectedSize}-${item.selectedColor}`;
                const isExp = expandedItemKey === itemKey;
                const lineTotal = item.price * item.quantity * (1 - item.discountPercentage / 100);
                return (
                  <div key={itemKey} className="border border-slate-100 dark:border-slate-800 rounded-xl p-3 space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm line-clamp-1">{item.name}</p>
                        <p className="text-[10px] text-slate-400">Size: {item.selectedSize} | Color: {item.selectedColor} | Qty: {item.quantity}</p>
                        <p className="text-xs mt-0.5">
                          <span className="font-bold">₹{item.price}</span>
                          {item.discountPercentage > 0 && <span className="text-danger text-[10px] ml-1">- {item.discountPercentage}% off</span>}
                          <span className="text-slate-400 text-[10px] ml-1">GST {item.gstPercentage}%</span>
                          <span className="text-emerald-500 font-bold ml-2">= ₹{lineTotal.toFixed(2)}</span>
                        </p>
                      </div>
                      <div className="flex gap-2 items-center shrink-0">
                        <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-lg">
                          <button onClick={() => updateQuantity(item.id, item.selectedSize, item.selectedColor, item.quantity - 1)} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-l-lg"><Minus className="w-3 h-3" /></button>
                          <span className="w-7 text-center text-xs font-bold">{item.quantity}</span>
                          <button onClick={() => updateQuantity(item.id, item.selectedSize, item.selectedColor, item.quantity + 1)} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-r-lg"><Plus className="w-3 h-3" /></button>
                        </div>
                        <button
                          onClick={() => setExpandedItemKey(isExp ? null : itemKey)}
                          className={`px-2 py-1 rounded text-[9px] font-bold border transition-colors ${
                            isExp ? 'bg-yellow-500/20 border-yellow-400 text-yellow-500' : 'border-slate-300 dark:border-slate-700 text-slate-400'
                          }`}
                        >Edit %</button>
                        <button onClick={() => removeFromCart(item.id, item.selectedSize, item.selectedColor)} className="p-1 text-danger hover:bg-danger/10 rounded"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>

                    {isExp && (
                      <div className="flex gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="flex-1">
                          <label className="text-[9px] font-bold text-yellow-600 uppercase block mb-1">Discount %</label>
                          <div className="flex gap-1 flex-wrap">
                            {[0,5,10,15,20,25,30].map(v => (
                              <button key={v} onClick={() => updateDiscount(item.id, item.selectedSize, item.selectedColor, v)}
                                className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                                  item.discountPercentage === v ? 'bg-yellow-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                                }`}>{v}%</button>
                            ))}
                            <input type="number" min="0" max="100" value={item.discountPercentage}
                              onChange={(e) => updateDiscount(item.id, item.selectedSize, item.selectedColor, parseFloat(e.target.value)||0)}
                              className="w-14 px-2 py-0.5 text-[10px] rounded border border-yellow-400/30 bg-white/60 dark:bg-slate-900/60 text-center font-bold focus:outline-none" />
                          </div>
                        </div>
                        <div className="flex-1">
                          <label className="text-[9px] font-bold text-blue-500 uppercase block mb-1">GST %</label>
                          <div className="flex gap-1 flex-wrap">
                            {[0,5,12,18,28].map(v => (
                              <button key={v} onClick={() => updateGst(item.id, item.selectedSize, item.selectedColor, v)}
                                className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                                  item.gstPercentage === v ? 'bg-blue-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                                }`}>{v}%</button>
                            ))}
                            <input type="number" min="0" max="28" value={item.gstPercentage}
                              onChange={(e) => updateGst(item.id, item.selectedSize, item.selectedColor, parseFloat(e.target.value)||0)}
                              className="w-14 px-2 py-0.5 text-[10px] rounded border border-blue-400/30 bg-white/60 dark:bg-slate-900/60 text-center font-bold focus:outline-none" />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Overall bill discount in review */}
            <div className="p-3 rounded-xl bg-yellow-500/5 border border-yellow-400/20 space-y-2">
              <p className="text-[9px] font-bold text-yellow-600 uppercase">Overall Bill Discount</p>
              <div className="flex gap-1.5 items-center">
                <button onClick={() => setOverallDiscType('pct')} className={`px-2 py-1 rounded text-[9px] font-bold border ${ overallDiscType==='pct' ? 'bg-yellow-500 text-white border-yellow-500' : 'border-slate-300 dark:border-slate-700 text-slate-500' }`}>%</button>
                <button onClick={() => setOverallDiscType('flat')} className={`px-2 py-1 rounded text-[9px] font-bold border ${ overallDiscType==='flat' ? 'bg-yellow-500 text-white border-yellow-500' : 'border-slate-300 dark:border-slate-700 text-slate-500' }`}>₹ Flat</button>
                <input type="number" min="0" placeholder={overallDiscType==='pct'?'e.g. 10':'e.g. 100'} value={overallDiscValue}
                  onChange={(e) => setOverallDiscValue(e.target.value)}
                  className="flex-1 px-2 py-1 text-xs rounded-lg border border-yellow-400/30 bg-white/60 dark:bg-slate-900/60 font-bold text-center focus:outline-none focus:ring-1 focus:ring-yellow-400" />
                {overallDiscValue && <button onClick={() => setOverallDiscValue('')} className="text-[10px] text-slate-400 hover:text-danger">✕</button>}
              </div>
            </div>

            {/* Live totals summary */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-sm">
              <div className="flex justify-between text-slate-500"><span>Subtotal (MRP)</span><span className="font-sans">₹{totals.subtotal}</span></div>
              <div className="flex justify-between text-danger"><span>Total Discount</span><span className="font-sans">-₹{totals.discountTotal}</span></div>
              <div className="flex justify-between text-slate-500"><span>GST (incl.)</span><span className="font-sans">₹{totals.gstTotal}</span></div>
              <div className="flex justify-between font-black text-base border-t border-slate-200 dark:border-slate-700 pt-2">
                <span>Grand Total</span>
                <span className="text-emerald-500 font-sans">₹{totals.grandTotal}</span>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex gap-3">
              <button onClick={() => setShowFinalReview(false)} className="flex-1 glass-btn-secondary flex items-center justify-center gap-1 text-xs">← Modify Bill</button>
              <button
                onClick={() => { setShowFinalReview(false); setShowPayment(true); }}
                className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition-all"
              >
                <CreditCard className="w-4 h-4" /> Proceed to Payment →
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* 4. MODAL overlays: Payment Gateway Screen */}
      {showPayment && (
        <div className="fixed inset-0 bg-black/65 backdrop-blur-sm z-30 flex items-center justify-center p-4">
          <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} className="glass-card max-w-md w-full p-6 space-y-6">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="font-bold text-xl">Payment Checkout</h3>
                <p className="text-xs text-slate-400">Select transaction routing method</p>
              </div>
              <span className="text-2xl font-black text-primary font-sans">₹{totals.grandTotal}</span>
            </div>

            {errorMsg && (
              <div className="p-3 bg-danger/10 border border-danger/20 rounded-lg text-danger text-xs">{errorMsg}</div>
            )}

            {/* Methods Options */}
            <div className="grid grid-cols-5 gap-1.5 text-center text-[10px] font-bold">
              {['CASH', 'CARD', 'UPI', 'WALLET', 'SPLIT'].map((m) => (
                <button
                  key={m}
                  onClick={() => setPaymentMethod(m as any)}
                  className={`py-3 rounded-xl border transition-all ${
                    paymentMethod === m 
                      ? 'border-primary bg-primary/10 text-primary shadow' 
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900/30'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            {/* If Split Payments selected */}
            {paymentMethod === 'SPLIT' && (
              <div className="space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800">
                <p className="text-xs font-bold text-slate-500">Split payment configuration:</p>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-1">Cash</label>
                    <input type="number" placeholder="₹" value={cashPaid} onChange={(e) => setCashPaid(e.target.value)} className="glass-input p-2 text-xs font-bold" />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-1">UPI</label>
                    <input type="number" placeholder="₹" value={upiPaid} onChange={(e) => setUpiPaid(e.target.value)} className="glass-input p-2 text-xs font-bold" />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-1">Card</label>
                    <input type="number" placeholder="₹" value={cardPaid} onChange={(e) => setCardPaid(e.target.value)} className="glass-input p-2 text-xs font-bold" />
                  </div>
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <button disabled={isSubmitting} onClick={() => { setShowPayment(false); setShowFinalReview(true); }} className="flex-1 glass-btn-secondary">
                ← Back
              </button>
              <button
                disabled={isSubmitting}
                onClick={() => setShowConfirm(true)}
                className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs flex items-center justify-center gap-1.5 transition-all"
              >
                <Check className="w-4 h-4" /> Confirm &amp; Complete Sale
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* ── CONFIRMATION DIALOG ── */}
      {showConfirm && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-40 flex items-center justify-center p-4">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="glass-card max-w-sm w-full p-6 space-y-5 text-center">
            <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/10 flex items-center justify-center">
              <Check className="w-8 h-8 text-emerald-500" />
            </div>
            <div>
              <h3 className="font-black text-lg">Confirm Sale?</h3>
              <p className="text-slate-400 text-sm mt-1">This will finalize the bill and cannot be undone.</p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 p-4 text-left space-y-1.5 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">Customer</span><span className="font-semibold">{customer?.name || 'Walk-in'}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Items</span><span className="font-semibold">{items.length} item(s)</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Discount</span><span className="font-semibold text-danger">-₹{totals.discountTotal}</span></div>
              <div className="flex justify-between text-base font-black border-t border-slate-200 dark:border-slate-700 pt-2"><span>Grand Total</span><span className="text-emerald-500 font-sans">₹{totals.grandTotal}</span></div>
              <div className="flex justify-between text-[10px] text-slate-400"><span>Payment</span><span className="font-semibold uppercase">{paymentMethod}</span></div>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setShowConfirm(false)} disabled={isSubmitting} className="flex-1 glass-btn-secondary text-sm">← Go Back</button>
              <button
                onClick={() => { setShowConfirm(false); handlePaymentSubmit(); }}
                disabled={isSubmitting}
                className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-sm flex items-center justify-center gap-2 shadow-lg"
              >
                {isSubmitting ? 'Processing...' : '✓ Complete Sale'}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* 5. PRINT INVOICE MODAL (Post check-out invoice templates) */}
      {invoiceDetails && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-30 flex items-center justify-center p-4 overflow-y-auto">
          <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} className="glass-card max-w-xl w-full p-6 space-y-6 my-8">
            <div className="flex items-center justify-between no-print">
              <div>
                <h3 className="font-bold text-lg">Sale Success! Invoice Ready</h3>
                <p className="text-xs text-slate-400">Choose print layouts</p>
              </div>
              <div className="flex gap-2">
                <button 
                  onClick={() => setPrintFormat('thermal_80mm')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${printFormat === 'thermal_80mm' ? 'bg-primary text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}
                >
                  80mm Thermal
                </button>
                <button 
                  onClick={() => setPrintFormat('a4')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${printFormat === 'a4' ? 'bg-primary text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}
                >
                  A4 Receipt
                </button>
              </div>
            </div>

            {/* Dynamic Receipt Layout container for printing */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-white text-black font-mono overflow-auto max-h-[350px]">
              <div id="print-area" className={printFormat === 'thermal_80mm' ? 'thermal-receipt mx-auto' : 'a4-receipt mx-auto'}>
                
                {/* 80mm Thermal Layout */}
                {printFormat === 'thermal_80mm' && (
                  <div className="text-center space-y-2">
                    <img src="/logo.png" alt="THE RIDERS" className="w-12 h-12 mx-auto object-contain bg-slate-950 rounded-lg p-0.5" />
                    <h2 className="text-lg font-black tracking-tighter">THE RIDERS MENS WEAR</h2>
                    <p className="text-[10px]">NEAR BAJAJ SHOWROOM, VAIYAPAMALAI<br/>RASIPURAM - THITUCHENGODU MAIN ROAD<br/>Insta: @the_riders_mens_wear | Ph: 9942443037</p>
                    <p className="text-[10px]">--------------------------------</p>
                    <div className="text-left text-[10px] space-y-1">
                      <p><b>Bill #</b>: {invoiceDetails.saleNumber}</p>
                      <p><b>Date</b>: {new Date(invoiceDetails.saleDate).toLocaleString()}</p>
                      <p><b>Customer</b>: {invoiceDetails.customer?.name || 'Walk-in'}</p>
                      <p><b>Cashier</b>: {user?.username || 'Terminal'}</p>
                    </div>
                    <p className="text-[10px]">--------------------------------</p>
                    
                    {/* Items table */}
                    <table className="w-full text-left text-[10px] border-collapse">
                      <thead>
                        <tr className="border-b border-dashed border-black">
                          <th>Item</th>
                          <th>Qty</th>
                          <th className="text-right">Price</th>
                        </tr>
                      </thead>
                      <tbody>
                        {invoiceDetails.items?.map((item: any, i: number) => (
                          <tr key={i} className="align-top">
                            <td>{item.product?.name} ({item.product?.size})</td>
                            <td>{item.quantity}</td>
                            <td className="text-right">₹{item.subtotal}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    <p className="text-[10px]">--------------------------------</p>
                    <div className="text-[10px] space-y-1 text-right">
                      <p>Subtotal: ₹{invoiceDetails.subtotal}</p>
                      <p>Discount: -₹{invoiceDetails.discountAmount}</p>
                      <p>GST Tax (incl.): ₹{invoiceDetails.gstAmount}</p>
                      <p className="font-bold text-xs">Total: ₹{invoiceDetails.totalAmount}</p>
                    </div>
                    <p className="text-[10px]">--------------------------------</p>
                    <p className="text-[9px] font-black uppercase tracking-wider text-slate-800">DRESS LIKE A RIDER</p>
                    <p className="text-[8px] font-bold text-slate-500 italic">"We make you look elite!"</p>
                    <p className="text-[8px] leading-tight italic mt-1">Exchange within 7 days. Thank you for shopping with us!</p>
                  </div>
                )}

                {/* A4 Invoice Layout */}
                {printFormat === 'a4' && (
                  <div className="space-y-6 text-xs text-slate-800 bg-white">
                    <div className="flex justify-between items-start border-b pb-4">
                      <div className="flex items-center gap-4">
                        <div className="w-16 h-16 bg-slate-950 rounded-xl flex items-center justify-center overflow-hidden shrink-0 shadow">
                          <img src="/logo.png" alt="THE RIDERS" className="w-full h-full object-contain p-1" />
                        </div>
                        <div>
                          <h2 className="text-2xl font-black tracking-tight text-primary">THE RIDERS MENS WEAR</h2>
                          <p className="text-slate-500 mt-1">NEAR BAJAJ SHOWROOM, VAIYAPAMALAI<br/>RASIPURAM - THITUCHENGODU MAIN ROAD<br/>Instagram: @the_riders_mens_wear | Contact: 9942443037</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <h3 className="text-lg font-bold text-slate-600">INVOICE</h3>
                        <p className="font-semibold text-slate-700"># {invoiceDetails.saleNumber}</p>
                        <p className="text-slate-400 mt-1">Date: {new Date(invoiceDetails.saleDate).toLocaleDateString()}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <h4 className="font-bold text-slate-500 mb-1">BILLED TO:</h4>
                        <p className="font-semibold text-sm">{invoiceDetails.customer?.name || 'Walk-in Customer'}</p>
                        {invoiceDetails.customer?.phone && <p className="text-slate-400">Phone: {invoiceDetails.customer.phone}</p>}
                      </div>
                      <div className="text-right">
                        <h4 className="font-bold text-slate-500 mb-1">TRANSACTION DETAILS:</h4>
                        <p>Payment Mode: <span className="font-semibold">{invoiceDetails.paymentMethod}</span></p>
                        <p>Status: <span className="px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-bold text-[9px]">PAID</span></p>
                      </div>
                    </div>

                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b-2 border-slate-300 text-slate-400 font-bold uppercase text-[10px]">
                          <th className="py-2">Item Description</th>
                          <th className="py-2 text-center">Qty</th>
                          <th className="py-2 text-right">Rate</th>
                          <th className="py-2 text-right">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y text-slate-700">
                        {invoiceDetails.items?.map((item: any, i: number) => (
                          <tr key={i}>
                            <td className="py-3 font-medium">
                              {item.product?.name} 
                              <span className="text-[10px] text-slate-400 block mt-0.5">Size: {item.product?.size} | SKU: {item.product?.sku}</span>
                            </td>
                            <td className="py-3 text-center">{item.quantity}</td>
                            <td className="py-3 text-right">₹{item.unitPrice}</td>
                            <td className="py-3 text-right font-semibold">₹{item.subtotal}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    <div className="flex justify-between items-start pt-4 border-t">
                      <div className="text-slate-400 max-w-sm">
                        <h5 className="font-bold text-[10px] text-slate-500 uppercase mb-1">Terms & Conditions</h5>
                        <p className="text-[9px] leading-relaxed">1. Goods once sold can be exchanged within 7 days with original tag/receipt.<br/>2. No refunds or credit notes will be issued.<br/>3. Disputes subject to Bangalore Jurisdiction.</p>
                        <div className="mt-3 border-t pt-2 border-slate-100">
                          <p className="text-xs font-bold text-slate-700 uppercase tracking-widest">DRESS LIKE A RIDER</p>
                          <p className="text-[10px] text-slate-500 italic">"We make you look elite!"</p>
                        </div>
                      </div>
                      <div className="w-64 text-right space-y-2">
                        <div className="flex justify-between">
                          <span className="text-slate-400">Subtotal:</span>
                          <span className="font-medium font-sans">₹{invoiceDetails.subtotal}</span>
                        </div>
                        <div className="flex justify-between text-danger">
                          <span>Discount Applied:</span>
                          <span className="font-medium font-sans">-₹{invoiceDetails.discountAmount}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">GST Taxes (incl.):</span>
                          <span className="font-medium font-sans">₹{invoiceDetails.gstAmount}</span>
                        </div>
                        <div className="flex justify-between text-sm font-bold border-t pt-2 text-slate-900">
                          <span>Grand Total:</span>
                          <span className="font-sans text-primary">₹{invoiceDetails.totalAmount}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

              </div>
            </div>

            <div className="flex gap-2 no-print">
              <button 
                onClick={() => setInvoiceDetails(null)} 
                className="flex-1 glass-btn-secondary"
              >
                Close
              </button>
              <button 
                onClick={() => handleDownloadPdf(invoiceDetails.id, `invoice-${invoiceDetails.saleNumber}.pdf`)} 
                className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold text-xs flex items-center justify-center gap-1"
              >
                Download PDF
              </button>
              <button 
                onClick={handlePrint} 
                className="flex-1 glass-btn-primary"
              >
                <Printer className="w-4 h-4" /> Print
              </button>
            </div>
          </motion.div>
        </div>
      )}

    </div>
  );
};
export default POSBilling;
