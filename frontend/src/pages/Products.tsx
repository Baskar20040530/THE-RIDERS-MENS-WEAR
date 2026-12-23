import React, { useState, useEffect } from 'react';
import { Plus, Search, Edit, Trash2, ShieldAlert, RefreshCw, Download, Upload, QrCode } from 'lucide-react';
import { motion } from 'framer-motion';

export const Products: React.FC = () => {
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editProduct, setEditProduct] = useState<any>(null);
  
  // Barcode & QR Modal states
  const [showCodesModal, setShowCodesModal] = useState(false);
  const [selectedProductCodes, setSelectedProductCodes] = useState<any>(null);
  const [barcodePreviewUrl, setBarcodePreviewUrl] = useState<string>('');
  const [qrPreviewUrl, setQrPreviewUrl] = useState<string>('');
  const [codesLoading, setCodesLoading] = useState(false);
  const [codesError, setCodesError] = useState('');

  // Form Fields
  const [name, setName] = useState('');
  const [barcode, setBarcode] = useState('');
  const [sku, setSku] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [mrp, setMrp] = useState('');
  const [stock, setStock] = useState('');
  const [minimumStock, setMinimumStock] = useState('');
  const [size, setSize] = useState('M');
  const [color, setColor] = useState('Blue');

  const fetchProducts = async (q = '') => {
    setLoading(true);
    try {
      const token = localStorage.getItem('elite_token');
      const res = await fetch(`/api/products?search=${encodeURIComponent(q)}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setProducts(data);
      } else {
        console.error('Products fetch failed:', res.status);
      }
    } catch (e) {
      console.error('Products fetch error:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleExportExcel = async () => {
    try {
      const res = await fetch('/api/products/export', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('elite_token')}` }
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'products-catalog.xlsx';
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    } catch (e) {
      alert('Error exporting products catalog Excel sheet.');
    }
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await fetch('/api/products/import', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('elite_token')}` },
        body: formData
      });
      if (res.ok) {
        alert('Products sheet imported and catalog refreshed successfully.');
        fetchProducts();
      } else {
        const txt = await res.text();
        alert('Spreadsheet import failed: ' + txt);
      }
    } catch (err) {
      alert('Network error compiling spreadsheet import request.');
    }
  };

  const handleShowCodes = async (p: any) => {
    if (barcodePreviewUrl) URL.revokeObjectURL(barcodePreviewUrl);
    if (qrPreviewUrl) URL.revokeObjectURL(qrPreviewUrl);
    setBarcodePreviewUrl('');
    setQrPreviewUrl('');
    setCodesError('');
    setCodesLoading(true);
    setSelectedProductCodes(p);
    setShowCodesModal(true);

    const headers = { 'Authorization': `Bearer ${localStorage.getItem('elite_token')}` };
    try {
      const [bcRes, qrRes] = await Promise.all([
        fetch(`/api/products/${p.id}/barcode`, { headers }),
        fetch(`/api/products/${p.id}/qrcode`, { headers })
      ]);
      if (bcRes.ok) {
        const bcBlob = await bcRes.blob();
        setBarcodePreviewUrl(URL.createObjectURL(new Blob([bcBlob], { type: 'image/png' })));
      }
      if (qrRes.ok) {
        const qrBlob = await qrRes.blob();
        setQrPreviewUrl(URL.createObjectURL(new Blob([qrBlob], { type: 'image/png' })));
      }
      if (!bcRes.ok && !qrRes.ok) {
        setCodesError('Unable to generate barcode/QR preview from server.');
      }
    } catch (e) {
      console.error('Failed to load barcode/QR previews:', e);
      setCodesError('Unable to load barcode/QR previews.');
    } finally {
      setCodesLoading(false);
    }
  };

  const handleCloseCodesModal = () => {
    setShowCodesModal(false);
    if (barcodePreviewUrl) URL.revokeObjectURL(barcodePreviewUrl);
    if (qrPreviewUrl) URL.revokeObjectURL(qrPreviewUrl);
    setBarcodePreviewUrl('');
    setQrPreviewUrl('');
    setCodesError('');
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchProducts(search);
  };

  const handleOpenAddModal = () => {
    setEditProduct(null);
    setName('');
    setBarcode('');
    setSku('');
    setSellingPrice('');
    setPurchasePrice('');
    setMrp('');
    setStock('');
    setMinimumStock('');
    setSize('M');
    setColor('Blue');
    setShowModal(true);
  };

  const handleOpenEditModal = (p: any) => {
    setEditProduct(p);
    setName(p.name);
    setBarcode(p.barcode || '');
    setSku(p.sku || '');
    setSellingPrice(p.sellingPrice.toString());
    setPurchasePrice(p.purchasePrice.toString());
    setMrp(p.mrp.toString());
    setStock(p.stock.toString());
    setMinimumStock(p.minimumStock.toString());
    setSize(p.size || 'M');
    setColor(p.color || 'Blue');
    setShowModal(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();

    const payload = {
      name,
      barcode,
      sku,
      sellingPrice: parseFloat(sellingPrice),
      purchasePrice: parseFloat(purchasePrice),
      mrp: parseFloat(mrp),
      stock: parseInt(stock),
      minimumStock: parseInt(minimumStock),
      size,
      color,
      status: 'ACTIVE'
    };

    try {
      const url = editProduct ? `/api/products/${editProduct.id}` : '/api/products';
      const method = editProduct ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('elite_token')}`
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error();
      fetchProducts();
      setShowModal(false);
    } catch (e) {
      // Local mockup save
      if (editProduct) {
        setProducts(prev => prev.map(p => p.id === editProduct.id ? { ...p, ...payload } : p));
      } else {
        const newProd = {
          id: Math.floor(Math.random() * 1000) + 10,
          ...payload
        };
        setProducts(prev => [newProd, ...prev]);
      }
      setShowModal(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this product?')) return;
    try {
      const res = await fetch(`/api/products/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('elite_token')}`
        }
      });
      if (res.ok) {
        fetchProducts();
      }
    } catch (e) {
      setProducts(prev => prev.filter(p => p.id !== id));
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Product Catalog</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">View and update active items, sizes, colors and purchase orders.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
          <input type="file" id="excel-file-import" accept=".xlsx" className="hidden" onChange={handleImportExcel} />
          <label htmlFor="excel-file-import" className="glass-btn-secondary py-2.5 cursor-pointer text-xs flex items-center gap-1">
            <Upload className="w-4 h-4" /> Import Excel
          </label>
          <button onClick={handleExportExcel} className="glass-btn-secondary py-2.5 text-xs flex items-center gap-1">
            <Download className="w-4 h-4" /> Export Excel
          </button>
          <button onClick={handleOpenAddModal} className="glass-btn-primary py-2.5 text-xs flex items-center gap-1">
            <Plus className="w-4 h-4" /> Add Product
          </button>
        </div>
      </div>

      {/* Search Grid */}
      <div className="glass-card p-4">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-3 w-5 h-5 text-slate-400" />
            <input
              type="text"
              placeholder="Search products by barcode, SKU, name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-12 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-yellow-400/20 bg-white/40 dark:bg-black/60 focus:outline-none focus:ring-2 focus:ring-primary/50 dark:text-slate-100"
            />
          </div>
          <button type="submit" className="glass-btn-primary">Search</button>
          <button
            type="button"
            onClick={() => { setSearch(''); fetchProducts(''); }}
            title="Refresh & clear search"
            className="glass-btn-secondary px-3"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </form>
      </div>

      {/* Catalog Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 uppercase text-xs font-semibold">
                <th className="p-4">SKU / Barcode</th>
                <th className="p-4">Clothing Description</th>
                <th className="p-4">Size & Color</th>
                <th className="p-4 text-right">Selling Price</th>
                <th className="p-4 text-right">MRP</th>
                <th className="p-4 text-center">Stock</th>
                <th className="p-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-yellow-400/10">
              {loading && (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-slate-400 text-sm">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2" />
                    Loading products...
                  </td>
                </tr>
              )}
              {!loading && products.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-12 text-center">
                    <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">No products found</p>
                    <p className="text-slate-400 dark:text-slate-600 text-xs mt-1">Add your first product using the button above</p>
                    <button onClick={handleOpenAddModal} className="mt-4 glass-btn-primary text-xs py-2 px-4 mx-auto">
                      <Plus className="w-3.5 h-3.5" /> Add Product
                    </button>
                  </td>
                </tr>
              )}
              {products.map((product) => {
                const isLowStock = product.stock <= product.minimumStock;
                return (
                  <tr key={product.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/10">
                    <td className="p-4">
                      <p className="font-bold text-xs text-primary">{product.sku}</p>
                      <p className="text-[10px] text-slate-400">{product.barcode}</p>
                    </td>
                    <td className="p-4 font-semibold text-xs">{product.name}</td>
                    <td className="p-4 text-xs text-slate-600 dark:text-slate-400 font-medium">
                      Size: {product.size} / Color: {product.color}
                    </td>
                    <td className="p-4 text-right font-sans font-bold text-xs">₹{product.sellingPrice}</td>
                    <td className="p-4 text-right font-sans text-slate-400 text-xs">₹{product.mrp}</td>
                    <td className="p-4">
                      <div className="flex flex-col items-center">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isLowStock 
                            ? 'bg-danger/10 text-danger' 
                            : 'bg-green-100 dark:bg-green-950/30 text-green-600 dark:text-green-400'
                        }`}>
                          {product.stock} units
                        </span>
                        {isLowStock && (
                          <span className="text-[8px] text-danger font-medium flex items-center gap-0.5 mt-1">
                            <ShieldAlert className="w-2.5 h-2.5" /> Reorder
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-center gap-2">
                        <button 
                          onClick={() => handleShowCodes(product)} 
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title="Generate Barcode / QR Code"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          onClick={() => handleOpenEditModal(product)} 
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          onClick={() => handleDelete(product.id)}
                          className="p-1.5 rounded-lg border border-danger/20 text-danger hover:bg-danger/10 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit/Add Modal Overlay */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 flex items-center justify-center p-4 overflow-y-auto">
          <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} className="glass-card max-w-lg w-full p-6 space-y-4 my-8">
            <h3 className="font-bold text-lg">{editProduct ? 'Edit Catalog Product' : 'Add Catalog Product'}</h3>
            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Product Name</label>
                  <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="glass-input text-xs" required />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">SKU Code</label>
                  <input type="text" value={sku} onChange={(e) => setSku(e.target.value)} className="glass-input text-xs" required />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Barcode Code</label>
                  <input type="text" value={barcode} onChange={(e) => setBarcode(e.target.value)} className="glass-input text-xs" required />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Size</label>
                    <input type="text" value={size} onChange={(e) => setSize(e.target.value)} className="glass-input text-xs" required />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Color</label>
                    <input type="text" value={color} onChange={(e) => setColor(e.target.value)} className="glass-input text-xs" required />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Purchase Cost (₹)</label>
                  <input type="number" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} className="glass-input text-xs" required />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Selling Rate (₹)</label>
                  <input type="number" value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} className="glass-input text-xs" required />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">MRP Value (₹)</label>
                  <input type="number" value={mrp} onChange={(e) => setMrp(e.target.value)} className="glass-input text-xs" required />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Stock Level</label>
                  <input type="number" value={stock} onChange={(e) => setStock(e.target.value)} className="glass-input text-xs" required />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Low Stock Alert Min</label>
                  <input type="number" value={minimumStock} onChange={(e) => setMinimumStock(e.target.value)} className="glass-input text-xs" required />
                </div>
              </div>

              <div className="flex gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 glass-btn-secondary">Cancel</button>
                <button type="submit" className="flex-1 glass-btn-primary">Save Product</button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Codes Modal Overlay */}
      {showCodesModal && selectedProductCodes && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 flex items-center justify-center p-4">
          <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} className="glass-card max-w-sm w-full p-6 space-y-6">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">{selectedProductCodes.name}</h3>
                <p className="text-xs text-slate-400">SKU: {selectedProductCodes.sku}</p>
              </div>
              <button onClick={handleCloseCodesModal} className="text-xs font-bold text-slate-400 hover:text-slate-200">Close</button>
            </div>
            
            <div className="flex flex-col items-center gap-6 py-4 bg-white rounded-2xl p-4 text-black">
              {codesError && (
                <p className="text-xs text-red-600 font-medium text-center">{codesError}</p>
              )}
              {/* Barcode Section */}
              <div className="text-center space-y-2 w-full border-b border-slate-100 pb-4">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Standard Barcode (Code128)</span>
                <div className="h-16 flex items-center justify-center">
                  {codesLoading ? (
                    <RefreshCw className="w-5 h-5 text-slate-400 animate-spin" />
                  ) : barcodePreviewUrl ? (
                    <img
                      src={barcodePreviewUrl}
                      alt={`Barcode for ${selectedProductCodes.name}`}
                      className="mx-auto max-h-16 w-auto object-contain"
                    />
                  ) : (
                    <span className="text-xs text-slate-400">Preview unavailable</span>
                  )}
                </div>
                <span className="font-mono text-xs font-bold text-black block">{selectedProductCodes.barcode || selectedProductCodes.sku}</span>
                <button
                  onClick={async () => {
                    try {
                      const res = await fetch(`/api/products/${selectedProductCodes.id}/barcode`, {
                        headers: { 'Authorization': `Bearer ${localStorage.getItem('elite_token')}` }
                      });
                      const blob = await res.blob();
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `barcode-${selectedProductCodes.sku}.png`;
                      document.body.appendChild(a);
                      a.click();
                      a.remove();
                    } catch {
                      alert('Could not download barcode PNG.');
                    }
                  }}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-colors shadow flex items-center justify-center gap-1 mx-auto mt-1"
                >
                  📥 Download Barcode PNG
                </button>
              </div>

              {/* QR Code Section */}
              <div className="text-center space-y-2 w-full">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Dynamic QR Code</span>
                <div className="h-32 flex items-center justify-center">
                  {codesLoading ? (
                    <RefreshCw className="w-6 h-6 text-slate-400 animate-spin" />
                  ) : qrPreviewUrl ? (
                    <img
                      src={qrPreviewUrl}
                      alt={`QR Code for ${selectedProductCodes.name}`}
                      className="mx-auto w-32 h-32 object-contain"
                    />
                  ) : (
                    <span className="text-xs text-slate-400">Preview unavailable</span>
                  )}
                </div>
                <button
                  onClick={async () => {
                    try {
                      const res = await fetch(`/api/products/${selectedProductCodes.id}/qrcode`, {
                        headers: { 'Authorization': `Bearer ${localStorage.getItem('elite_token')}` }
                      });
                      const blob = await res.blob();
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `qrcode-${selectedProductCodes.sku}.png`;
                      document.body.appendChild(a);
                      a.click();
                      a.remove();
                    } catch {
                      alert('Could not download QR code PNG.');
                    }
                  }}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors shadow flex items-center justify-center gap-1 mx-auto mt-1"
                >
                  📥 Download QR Code PNG
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

    </div>
  );
};
export default Products;
