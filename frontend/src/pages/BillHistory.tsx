import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search, RefreshCw, Eye, Pencil, Trash2, Download,
  CheckCircle2, ShieldAlert, ChevronDown, ChevronUp,
  Receipt, Calendar, X, Check
} from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────
interface SaleItem {
  id: number;
  product: { id?: number; name: string; sku: string; size: string; color: string };
  quantity: number;
  unitPrice: number;
  mrp: number;
  discountPercentage: number;
  gstPercentage: number;
  subtotal: number;
}

interface Sale {
  id: number;
  saleNumber: string;
  saleDate: string;
  customer: { id: number; name: string; phone: string } | null;
  cashierId: number;
  subtotal: number;
  discountAmount: number;
  gstAmount: number;
  totalAmount: number;
  paidAmount: number;
  paymentStatus: string;
  paymentMethod: string;
  cartNotes: string;
  holdStatus: boolean;
  items: SaleItem[];
}

// ─── Helper ──────────────────────────────────────────────────────────────────
const fmt = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (s: string) => s ? new Date(s).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

const statusColor = (status: string) => {
  switch (status?.toUpperCase()) {
    case 'PAID': return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400';
    case 'REFUNDED': return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400';
    case 'PARTIAL': return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400';
    default: return 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400';
  }
};

const payIcon = (method: string) => {
  switch (method?.toUpperCase()) {
    case 'CASH': return '💵';
    case 'CARD': return '💳';
    case 'UPI': return '📱';
    case 'WALLET': return '👛';
    case 'SPLIT': return '⚡';
    default: return '💰';
  }
};

// ─── Main Component ──────────────────────────────────────────────────────────
export const BillHistory: React.FC = () => {
  const { hasRole } = useAuth();
  const isAdmin = hasRole(['ROLE_ADMIN']);
  const token = localStorage.getItem('elite_token');
  const headers = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

  // State
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterMethod, setFilterMethod] = useState('ALL');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');

  // Modals
  const [viewSale, setViewSale] = useState<Sale | null>(null);
  const [editSale, setEditSale] = useState<Sale | null>(null);
  const [deleteSale, setDeleteSale] = useState<Sale | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Edit form state
  const [editDiscount, setEditDiscount] = useState('');
  const [editPayMethod, setEditPayMethod] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editStatus, setEditStatus] = useState('');

  // ── Fetch ──────────────────────────────────────────────────────────────────
  const fetchSales = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/sales', { headers });
      if (res.ok) {
        const data = await res.json();
        setSales(data);
      }
    } catch {
      // offline fallback
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchSales(); }, [fetchSales]);

  // ── Filter + Sort ──────────────────────────────────────────────────────────
  const filtered = sales
    .filter(s => {
      const q = searchQuery.toLowerCase();
      const matchQ = !q || s.saleNumber.toLowerCase().includes(q)
        || (s.customer?.name?.toLowerCase().includes(q) ?? false)
        || (s.customer?.phone?.includes(q) ?? false);
      const matchSt = filterStatus === 'ALL' || s.paymentStatus?.toUpperCase() === filterStatus;
      const matchM = filterMethod === 'ALL' || s.paymentMethod?.toUpperCase() === filterMethod;
      return matchQ && matchSt && matchM;
    })
    .sort((a, b) => {
      const da = new Date(a.saleDate).getTime();
      const db = new Date(b.saleDate).getTime();
      return sortDir === 'desc' ? db - da : da - db;
    });

  // ── Delete ──────────────────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!deleteSale) return;
    setDeleteLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/sales/${deleteSale.id}`, { method: 'DELETE', headers });
      if (res.ok) {
        setSales(prev => prev.filter(s => s.id !== deleteSale.id));
        setSuccessMsg(`Bill #${deleteSale.saleNumber} deleted successfully.`);
        setDeleteSale(null);
        setTimeout(() => setSuccessMsg(''), 4000);
      } else {
        setErrorMsg('Failed to delete bill. Try again.');
      }
    } catch {
      setErrorMsg('Network error. Could not delete bill.');
    } finally {
      setDeleteLoading(false);
    }
  };

  // ── Edit Submit ─────────────────────────────────────────────────────────────
  const handleEditOpen = (sale: Sale) => {
    setEditSale(sale);
    setEditDiscount(String(sale.discountAmount || 0));
    setEditPayMethod(sale.paymentMethod || 'CASH');
    setEditNotes(sale.cartNotes || '');
    setEditStatus(sale.paymentStatus || 'PAID');
    setErrorMsg('');
  };

  const handleEditSave = async () => {
    if (!editSale) return;
    setEditLoading(true);
    setErrorMsg('');
    try {
      const updatedDiscount = parseFloat(editDiscount) || 0;
      const newTotal = Math.max(0, editSale.subtotal - updatedDiscount);
      const body = {
        ...editSale,
        discountAmount: updatedDiscount,
        totalAmount: newTotal,
        paidAmount: newTotal,
        paymentMethod: editPayMethod,
        paymentStatus: editStatus,
        cartNotes: editNotes,
        customerId: editSale.customer?.id || null,
        cashierId: editSale.cashierId || 1,
        saleNumber: editSale.saleNumber,
        gstAmount: editSale.gstAmount,
        items: editSale.items?.map(i => ({
          productId: i.product?.id ?? i.id,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          mrp: i.mrp,
          discountPercentage: i.discountPercentage,
          gstPercentage: i.gstPercentage,
          subtotal: i.subtotal,
        }))
      };
      const res = await fetch(`/api/sales/${editSale.id}/resume`, {
        method: 'PUT', headers, body: JSON.stringify(body)
      });
      if (res.ok) {
        await fetchSales();
        setSuccessMsg(`Bill #${editSale.saleNumber} updated successfully.`);
        setEditSale(null);
        setTimeout(() => setSuccessMsg(''), 4000);
      } else {
        const txt = await res.text();
        setErrorMsg(txt || 'Failed to update bill.');
      }
    } catch {
      setSales(prev => prev.map(s => s.id === editSale.id ? {
        ...s,
        discountAmount: parseFloat(editDiscount) || s.discountAmount,
        totalAmount: Math.max(0, s.subtotal - (parseFloat(editDiscount) || 0)),
        paymentMethod: editPayMethod,
        paymentStatus: editStatus,
        cartNotes: editNotes,
      } : s));
      setSuccessMsg(`Bill #${editSale.saleNumber} updated (local).`);
      setEditSale(null);
      setTimeout(() => setSuccessMsg(''), 4000);
    } finally {
      setEditLoading(false);
    }
  };

  // ── Invoice Download ────────────────────────────────────────────────────────
  const handleDownloadPdf = async (sale: Sale) => {
    try {
      const res = await fetch(`/api/sales/${sale.id}/invoice/pdf`, { headers });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `invoice-${sale.saleNumber}.pdf`;
        document.body.appendChild(a); a.click(); a.remove();
      }
    } catch { alert('Could not download PDF.'); }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Receipt className="w-7 h-7 text-primary" /> Bill History
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {isAdmin ? 'Admin — full edit & delete access enabled' : 'View-only mode'}
          </p>
        </div>
        <button
          onClick={fetchSales}
          className="flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-primary' : 'text-slate-400'}`} />
          Refresh
        </button>
      </div>

      {/* Success / Banner */}
      <AnimatePresence>
        {successMsg && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 text-sm font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {successMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {!isAdmin && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 text-yellow-700 dark:text-yellow-400 text-xs font-semibold">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          Edit &amp; Delete actions are restricted to Admin users only.
        </div>
      )}

      {/* Filters */}
      <div className="glass-card p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search bill #, customer name or phone..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 font-semibold focus:outline-none">
          <option value="ALL">All Status</option>
          <option value="PAID">Paid</option>
          <option value="REFUNDED">Refunded</option>
          <option value="PARTIAL">Partial</option>
        </select>
        <select value={filterMethod} onChange={e => setFilterMethod(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 font-semibold focus:outline-none">
          <option value="ALL">All Methods</option>
          <option value="CASH">Cash</option>
          <option value="CARD">Card</option>
          <option value="UPI">UPI</option>
          <option value="WALLET">Wallet</option>
          <option value="SPLIT">Split</option>
        </select>
        <button onClick={() => setSortDir(d => d === 'desc' ? 'asc' : 'desc')}
          className="flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          Date {sortDir === 'desc' ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
        </button>
        <span className="text-xs text-slate-400 ml-auto">{filtered.length} bills</span>
      </div>

      {/* Table */}
      <div className="glass-card overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-16">
            <RefreshCw className="w-8 h-8 text-primary animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-slate-400 space-y-2">
            <Receipt className="w-12 h-12 mx-auto stroke-[1.2]" />
            <p className="font-semibold text-sm">No bills found</p>
            <p className="text-xs">Try adjusting search or filters</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-100 dark:border-slate-800/80">
                <tr className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  <th className="px-4 py-3 text-left">Bill #</th>
                  <th className="px-4 py-3 text-left">Date &amp; Time</th>
                  <th className="px-4 py-3 text-left">Customer</th>
                  <th className="px-4 py-3 text-left">Method</th>
                  <th className="px-4 py-3 text-right">Discount</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-slate-800/50">
                {filtered.map((sale) => (
                  <tr key={sale.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/20 transition-colors group">
                    <td className="px-4 py-3 font-mono font-bold text-xs text-primary">{sale.saleNumber}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{fmtDate(sale.saleDate)}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-xs text-slate-800 dark:text-slate-200">{sale.customer?.name || 'Walk-in'}</p>
                      {sale.customer?.phone && <p className="text-[10px] text-slate-400">{sale.customer.phone}</p>}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="flex items-center gap-1">{payIcon(sale.paymentMethod)} {sale.paymentMethod}</span>
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-danger font-semibold font-sans">
                      {sale.discountAmount > 0 ? `-${fmt(sale.discountAmount)}` : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-black text-sm font-sans">{fmt(sale.totalAmount)}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${statusColor(sale.paymentStatus)}`}>
                        {sale.paymentStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => setViewSale(sale)} title="View Bill"
                          className="p-1.5 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/30 text-blue-500 transition-colors">
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => handleDownloadPdf(sale)} title="Download PDF"
                          className="p-1.5 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/30 text-indigo-500 transition-colors">
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        {isAdmin && (
                          <button onClick={() => handleEditOpen(sale)} title="Edit Bill"
                            className="p-1.5 rounded-lg hover:bg-yellow-100 dark:hover:bg-yellow-900/30 text-yellow-500 transition-colors">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {isAdmin && (
                          <button onClick={() => setDeleteSale(sale)} title="Delete Bill"
                            className="p-1.5 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/30 text-red-500 transition-colors">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* VIEW MODAL */}
      {viewSale && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="glass-card max-w-2xl w-full p-6 space-y-5 my-8">
            <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <h3 className="font-black text-xl flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-primary" /> {viewSale.saleNumber}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">{fmtDate(viewSale.saleDate)}</p>
              </div>
              <div className="flex gap-2 items-center">
                <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${statusColor(viewSale.paymentStatus)}`}>
                  {viewSale.paymentStatus}
                </span>
                <button onClick={() => setViewSale(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase text-slate-400">Customer</p>
                <p className="font-semibold">{viewSale.customer?.name || 'Walk-in Customer'}</p>
                {viewSale.customer?.phone && <p className="text-xs text-slate-400">{viewSale.customer.phone}</p>}
              </div>
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase text-slate-400">Payment</p>
                <p className="font-semibold flex items-center gap-1">{payIcon(viewSale.paymentMethod)} {viewSale.paymentMethod}</p>
                {viewSale.cartNotes && <p className="text-xs text-slate-400 italic">"{viewSale.cartNotes}"</p>}
              </div>
            </div>

            <div className="rounded-xl border border-slate-100 dark:border-slate-800 overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/50">
                  <tr className="text-[10px] font-bold uppercase text-slate-400">
                    <th className="px-3 py-2 text-left">Item</th>
                    <th className="px-3 py-2 text-center">Qty</th>
                    <th className="px-3 py-2 text-right">Rate</th>
                    <th className="px-3 py-2 text-right">Disc%</th>
                    <th className="px-3 py-2 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-slate-800/50">
                  {viewSale.items?.map((item, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2">
                        <p className="font-semibold">{item.product?.name}</p>
                        <p className="text-[10px] text-slate-400">Size: {item.product?.size} | {item.product?.sku}</p>
                      </td>
                      <td className="px-3 py-2 text-center font-bold">{item.quantity}</td>
                      <td className="px-3 py-2 text-right font-sans">₹{item.unitPrice}</td>
                      <td className="px-3 py-2 text-right text-danger">{item.discountPercentage}%</td>
                      <td className="px-3 py-2 text-right font-bold font-sans">₹{Number(item.subtotal).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
              <div className="flex justify-between text-sm text-slate-500"><span>Subtotal (MRP)</span><span className="font-sans">{fmt(viewSale.subtotal)}</span></div>
              <div className="flex justify-between text-sm text-danger"><span>Discount</span><span className="font-sans">-{fmt(viewSale.discountAmount)}</span></div>
              <div className="flex justify-between text-sm text-slate-500"><span>GST (incl.)</span><span className="font-sans">{fmt(viewSale.gstAmount)}</span></div>
              <div className="flex justify-between font-black text-lg border-t border-slate-200 dark:border-slate-700 pt-2">
                <span>Grand Total</span>
                <span className="text-emerald-500 font-sans">{fmt(viewSale.totalAmount)}</span>
              </div>
            </div>

            <div className="flex gap-2">
              <button onClick={() => setViewSale(null)} className="flex-1 glass-btn-secondary text-xs">Close</button>
              <button onClick={() => handleDownloadPdf(viewSale)}
                className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1.5">
                <Download className="w-4 h-4" /> Download PDF
              </button>
              {isAdmin && (
                <button onClick={() => { setViewSale(null); handleEditOpen(viewSale); }}
                  className="flex-1 py-2.5 bg-yellow-500 hover:bg-yellow-600 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1.5">
                  <Pencil className="w-4 h-4" /> Edit Bill
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {editSale && isAdmin && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="glass-card max-w-lg w-full p-6 space-y-5 my-8">
            <div className="flex items-center justify-between border-b border-yellow-400/30 pb-3">
              <div>
                <h3 className="font-black text-lg flex items-center gap-2 text-yellow-500">
                  <Pencil className="w-5 h-5" /> Edit Bill
                </h3>
                <p className="text-xs text-slate-400">{editSale.saleNumber} — Admin Override</p>
              </div>
              <button onClick={() => setEditSale(null)} className="text-slate-400 hover:text-slate-200"><X className="w-5 h-5" /></button>
            </div>

            {errorMsg && (
              <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 rounded-xl text-xs">
                {errorMsg}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-yellow-600 uppercase block mb-1">
                  Bill Discount Amount (₹)
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-slate-400 text-sm">₹</span>
                  <input type="number" min="0" value={editDiscount}
                    onChange={e => setEditDiscount(e.target.value)}
                    className="flex-1 glass-input text-sm font-bold text-center" />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  New Total: <strong className="text-emerald-500 font-sans">₹{Math.max(0, editSale.subtotal - (parseFloat(editDiscount) || 0)).toFixed(2)}</strong>
                </p>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Payment Method</label>
                <div className="grid grid-cols-5 gap-1.5">
                  {['CASH', 'CARD', 'UPI', 'WALLET', 'SPLIT'].map(m => (
                    <button key={m} onClick={() => setEditPayMethod(m)}
                      className={`py-2 rounded-xl text-[10px] font-bold border transition-all ${
                        editPayMethod === m
                          ? 'border-yellow-400 bg-yellow-500/10 text-yellow-500'
                          : 'border-slate-200 dark:border-slate-800 text-slate-500'
                      }`}>{m}</button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Payment Status</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {['PAID', 'PARTIAL', 'REFUNDED'].map(st => (
                    <button key={st} onClick={() => setEditStatus(st)}
                      className={`py-2 rounded-xl text-[10px] font-bold border transition-all ${
                        editStatus === st
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-slate-200 dark:border-slate-800 text-slate-500'
                      }`}>{st}</button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Cart / Admin Notes</label>
                <textarea rows={2} value={editNotes} onChange={e => setEditNotes(e.target.value)}
                  placeholder="Add admin notes..."
                  className="glass-input text-xs w-full resize-none" />
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button onClick={() => setEditSale(null)} className="flex-1 glass-btn-secondary text-xs">Cancel</button>
              <button onClick={handleEditSave} disabled={editLoading}
                className="flex-1 py-3 bg-yellow-500 hover:bg-yellow-600 text-white rounded-xl font-black text-xs flex items-center justify-center gap-2 transition-all">
                {editLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                {editLoading ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE MODAL */}
      {deleteSale && isAdmin && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass-card max-w-sm w-full p-6 space-y-5 text-center">
            <div className="w-16 h-16 mx-auto rounded-full bg-red-500/10 flex items-center justify-center">
              <Trash2 className="w-8 h-8 text-red-500" />
            </div>
            <div>
              <h3 className="font-black text-lg text-red-500">Delete Bill?</h3>
              <p className="text-slate-400 text-sm mt-1">This action is permanent and cannot be undone.</p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-red-200 dark:border-red-900/30 p-4 text-left space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">Bill #</span><span className="font-bold text-red-500">{deleteSale.saleNumber}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Customer</span><span className="font-semibold">{deleteSale.customer?.name || 'Walk-in'}</span></div>
              <div className="flex justify-between font-black text-base border-t pt-2"><span>Total</span><span className="text-red-500 font-sans">{fmt(deleteSale.totalAmount)}</span></div>
            </div>
            {errorMsg && <p className="text-xs text-red-500">{errorMsg}</p>}
            <div className="flex gap-3">
              <button onClick={() => { setDeleteSale(null); setErrorMsg(''); }} disabled={deleteLoading}
                className="flex-1 glass-btn-secondary text-sm">Cancel</button>
              <button onClick={handleDelete} disabled={deleteLoading}
                className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl font-black text-sm flex items-center justify-center gap-2 transition-all">
                {deleteLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                {deleteLoading ? 'Yes, Delete' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BillHistory;
