import React, { useState, useEffect } from 'react';
import { Truck, Phone, Mail, Plus, Edit, Trash2, MapPin } from 'lucide-react';
import { motion } from 'framer-motion';

export const Suppliers: React.FC = () => {
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editSupplier, setEditSupplier] = useState<any>(null);

  // Form Fields
  const [name, setName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [outstandingBalance, setOutstandingBalance] = useState('0');
  const [status, setStatus] = useState('ACTIVE');

  const fetchSuppliers = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/suppliers', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('elite_token')}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSuppliers(data);
      }
    } catch (e) {
      setSuppliers([
        { id: 1, name: 'Elite Apparel Distributors', contactPerson: 'Rajesh Kumar', phone: '9123456789', email: 'rajesh@eliteapparel.com', address: 'Tiruppur, TN', outstandingBalance: 12500, status: 'ACTIVE' },
        { id: 2, name: 'Premium Denim Mills', contactPerson: 'Amit Shah', phone: '9812345670', email: 'contact@premiumdenims.com', address: 'Ahmedabad, GJ', outstandingBalance: 0, status: 'ACTIVE' }
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const handleOpenAddModal = () => {
    setEditSupplier(null);
    setName('');
    setContactPerson('');
    setPhone('');
    setEmail('');
    setAddress('');
    setGstNumber('');
    setOutstandingBalance('0');
    setStatus('ACTIVE');
    setShowModal(true);
  };

  const handleOpenEditModal = (sup: any) => {
    setEditSupplier(sup);
    setName(sup.name);
    setContactPerson(sup.contactPerson || '');
    setPhone(sup.phone);
    setEmail(sup.email || '');
    setAddress(sup.address || '');
    setGstNumber(sup.gstNumber || '');
    setOutstandingBalance(sup.outstandingBalance?.toString() || '0');
    setStatus(sup.status || 'ACTIVE');
    setShowModal(true);
  };

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();

    const payload = {
      name,
      contactPerson,
      phone,
      email: email || null,
      address: address || null,
      gstNumber: gstNumber || null,
      outstandingBalance: parseFloat(outstandingBalance) || 0.0,
      status
    };

    try {
      const url = editSupplier ? `/api/suppliers/${editSupplier.id}` : '/api/suppliers';
      const method = editSupplier ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('elite_token')}`
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        fetchSuppliers();
        setShowModal(false);
      }
    } catch (e) {
      if (editSupplier) {
        setSuppliers(prev => prev.map(s => s.id === editSupplier.id ? { ...s, ...payload } : s));
      } else {
        const newSup = { id: Math.floor(Math.random() * 1000) + 10, ...payload };
        setSuppliers(prev => [newSup, ...prev]);
      }
      setShowModal(false);
    }
  };

  const handleDeleteSupplier = async (id: number) => {
    if (!confirm('Are you sure you want to delete this supplier?')) return;
    try {
      const res = await fetch(`/api/suppliers/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('elite_token')}` }
      });
      if (res.ok) {
        fetchSuppliers();
      }
    } catch (e) {
      setSuppliers(prev => prev.filter(s => s.id !== id));
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Suppliers Directory</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Manage apparel distributors, ledger balances, and purchase orders.</p>
        </div>
        <button onClick={handleOpenAddModal} className="glass-btn-primary self-start sm:self-center">
          <Plus className="w-5 h-5" /> Add Supplier
        </button>
      </div>

      {/* Grid List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {suppliers.map(sup => (
          <div key={sup.id} className="glass-card p-5 space-y-4 border relative">
            
            <div className="flex justify-between items-start">
              <div>
                <h3 className="font-bold text-base flex items-center gap-2 text-slate-800 dark:text-slate-100">
                  <Truck className="w-5 h-5 text-primary" /> {sup.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Contact: {sup.contactPerson}</p>
                <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5"><MapPin className="w-3 h-3" /> {sup.address || 'No address specified'}</p>
                {sup.gstNumber && <p className="text-[9px] text-blue-500 font-bold mt-1">GSTIN: {sup.gstNumber}</p>}
              </div>
              <div className="flex flex-col items-end gap-2">
                <span className="px-2 py-0.5 rounded bg-green-100 text-green-700 text-[10px] font-bold">
                  {sup.status}
                </span>
                
                {/* Action buttons */}
                <div className="flex items-center gap-1.5 no-print">
                  <button 
                    onClick={() => handleOpenEditModal(sup)}
                    className="p-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Edit className="w-3.5 h-3.5 text-slate-500" />
                  </button>
                  <button 
                    onClick={() => handleDeleteSupplier(sup.id)}
                    className="p-1 rounded border border-danger/10 hover:bg-danger/10 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-danger" />
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center text-xs">
              <div className="space-y-1">
                <p className="flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-slate-400" /> {sup.phone}</p>
                <p className="flex items-center gap-1"><Mail className="w-3.5 h-3.5 text-slate-400" /> {sup.email || 'No email'}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-slate-400 uppercase">Outstanding Ledger</p>
                <p className={`font-bold font-sans ${sup.outstandingBalance > 0 ? 'text-danger' : 'text-slate-500'}`}>
                  ₹{sup.outstandingBalance?.toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Edit/Add Modal Overlay */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 flex items-center justify-center p-4 overflow-y-auto">
          <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} className="glass-card max-w-md w-full p-6 space-y-4 my-8">
            <h3 className="font-bold text-lg">{editSupplier ? 'Edit Supplier Ledger' : 'Add Supplier Ledger'}</h3>
            <form onSubmit={handleSaveSupplier} className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Supplier / Firm Name</label>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="glass-input text-xs" required />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Contact Person</label>
                  <input type="text" value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} className="glass-input text-xs" required />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Phone Number</label>
                  <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className="glass-input text-xs" required />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Email Address</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="glass-input text-xs" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">GSTIN Number</label>
                  <input type="text" value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} className="glass-input text-xs" />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Address Details</label>
                <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} className="glass-input text-xs" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Outstanding Balance (₹)</label>
                  <input type="number" step="0.01" value={outstandingBalance} onChange={(e) => setOutstandingBalance(e.target.value)} className="glass-input text-xs" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Supplier Status</label>
                  <select value={status} onChange={(e) => setStatus(e.target.value)} className="glass-input text-xs p-2">
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 glass-btn-secondary">Cancel</button>
                <button type="submit" className="flex-1 glass-btn-primary">Save Supplier</button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

    </div>
  );
};
export default Suppliers;
