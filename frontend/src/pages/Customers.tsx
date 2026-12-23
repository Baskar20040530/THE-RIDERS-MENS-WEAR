import React, { useState, useEffect } from 'react';
import { Users, Search, Award, Wallet, Plus, Edit, Trash2, Calendar } from 'lucide-react';
import { motion } from 'framer-motion';

export const Customers: React.FC = () => {
  const [customers, setCustomers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editCustomer, setEditCustomer] = useState<any>(null);

  // Form fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [birthday, setBirthday] = useState('');
  const [anniversary, setAnniversary] = useState('');
  const [loyaltyPoints, setLoyaltyPoints] = useState('0');
  const [walletBalance, setWalletBalance] = useState('0');
  const [outstandingBalance, setOutstandingBalance] = useState('0');
  const [notes, setNotes] = useState('');
  const [membershipStatus, setMembershipStatus] = useState('SILVER');

  const fetchCustomers = async (q = '') => {
    setLoading(true);
    try {
      let url = '/api/customers';
      if (q.trim() !== '') {
        // If query is digits, we can look up by phone or search locally
        url = `/api/customers`;
      }
      const res = await fetch(url, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('elite_token')}` }
      });
      if (res.ok) {
        const data = await res.json();
        if (q.trim() !== '') {
          setCustomers(data.filter((c: any) => 
            c.name.toLowerCase().includes(q.toLowerCase()) || 
            c.phone.includes(q)
          ));
        } else {
          setCustomers(data);
        }
      }
    } catch (e) {
      const mockList = [
        { id: 2, name: 'Aditya Sharma', phone: '9876543219', email: 'aditya.sharma@gmail.com', address: 'Bangalore', loyaltyPoints: 250, membershipStatus: 'GOLD', walletBalance: 120.00, outstandingBalance: 0.00, birthday: '1990-08-15' },
        { id: 3, name: 'Vikram Malhotra', phone: '9988776655', email: 'vikram.m@corporates.com', address: 'Bangalore', loyaltyPoints: 1200, membershipStatus: 'PLATINUM', walletBalance: 500.00, outstandingBalance: 0.00, birthday: '1985-05-12' }
      ];
      setCustomers(mockList.filter(c => c.name.toLowerCase().includes(q.toLowerCase()) || c.phone.includes(q)));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchCustomers(search);
  };

  const handleOpenAddModal = () => {
    setEditCustomer(null);
    setName('');
    setPhone('');
    setEmail('');
    setAddress('');
    setGstNumber('');
    setBirthday('');
    setAnniversary('');
    setLoyaltyPoints('0');
    setWalletBalance('0');
    setOutstandingBalance('0');
    setNotes('');
    setMembershipStatus('SILVER');
    setShowModal(true);
  };

  const handleOpenEditModal = (c: any) => {
    setEditCustomer(c);
    setName(c.name);
    setPhone(c.phone);
    setEmail(c.email || '');
    setAddress(c.address || '');
    setGstNumber(c.gstNumber || '');
    setBirthday(c.birthday || '');
    setAnniversary(c.anniversary || '');
    setLoyaltyPoints(c.loyaltyPoints?.toString() || '0');
    setWalletBalance(c.walletBalance?.toString() || '0');
    setOutstandingBalance(c.outstandingBalance?.toString() || '0');
    setNotes(c.notes || '');
    setMembershipStatus(c.membershipStatus || 'SILVER');
    setShowModal(true);
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();

    const payload = {
      name,
      phone,
      email: email || null,
      address: address || null,
      gstNumber: gstNumber || null,
      birthday: birthday || null,
      anniversary: anniversary || null,
      loyaltyPoints: parseInt(loyaltyPoints) || 0,
      walletBalance: parseFloat(walletBalance) || 0.0,
      outstandingBalance: parseFloat(outstandingBalance) || 0.0,
      notes: notes || null,
      membershipStatus
    };

    try {
      const url = editCustomer ? `/api/customers/${editCustomer.id}` : '/api/customers';
      const method = editCustomer ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('elite_token')}`
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        fetchCustomers();
        setShowModal(false);
      } else {
        throw new Error();
      }
    } catch (e) {
      // Local Fallback Mock Saving
      if (editCustomer) {
        setCustomers(prev => prev.map(c => c.id === editCustomer.id ? { ...c, ...payload } : c));
      } else {
        const newC = { id: Math.floor(Math.random() * 1000) + 10, ...payload };
        setCustomers(prev => [newC, ...prev]);
      }
      setShowModal(false);
    }
  };

  const handleDeleteCustomer = async (id: number) => {
    if (!confirm('Are you sure you want to delete this customer?')) return;
    try {
      const res = await fetch(`/api/customers/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('elite_token')}` }
      });
      if (res.ok) {
        fetchCustomers();
      }
    } catch (e) {
      setCustomers(prev => prev.filter(c => c.id !== id));
    }
  };

  // Birthday reminder check
  const isBirthdayToday = (dobStr: string) => {
    if (!dobStr) return false;
    try {
      const dob = new Date(dobStr);
      const today = new Date();
      return dob.getDate() === today.getDate() && dob.getMonth() === today.getMonth();
    } catch (e) {
      return false;
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Customer Relationship Management (CRM)</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Track membership levels, loyalty balances, and purchases.</p>
        </div>
        <button onClick={handleOpenAddModal} className="glass-btn-primary self-start sm:self-center">
          <Plus className="w-5 h-5" /> Add Customer
        </button>
      </div>

      {/* CRM Search Bar */}
      <div className="glass-card p-4">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-3 w-5 h-5 text-slate-400" />
            <input
              type="text"
              placeholder="Search customers by name or mobile number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-12 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>
          <button type="submit" className="glass-btn-primary">Search</button>
        </form>
      </div>

      {/* Grid displays */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {customers.map((c) => {
          const birthdayToday = isBirthdayToday(c.birthday);
          return (
            <motion.div 
              key={c.id} 
              whileHover={{ y: -1 }} 
              className="glass-card p-5 space-y-4 border hover:border-slate-300 dark:hover:border-slate-700 relative"
            >
              {birthdayToday && (
                <div className="absolute top-3 right-3 px-2 py-0.5 rounded bg-yellow-400 text-black text-[9px] font-black uppercase flex items-center gap-1 shadow animate-pulse">
                  🎂 Birthday Today!
                </div>
              )}
              
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-bold text-base">{c.name}</h3>
                  <p className="text-xs text-slate-400">{c.phone} | {c.email || 'No email provided'}</p>
                  <p className="text-[10px] text-slate-400 mt-1">{c.address || 'Address not listed'}</p>
                  {c.gstNumber && <p className="text-[9px] text-blue-500 font-bold mt-1">GST: {c.gstNumber}</p>}
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    c.membershipStatus === 'PLATINUM' 
                      ? 'bg-purple-100 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400' 
                      : c.membershipStatus === 'GOLD' 
                        ? 'bg-yellow-100 dark:bg-yellow-950/30 text-yellow-600 dark:text-yellow-400' 
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                  }`}>
                    {c.membershipStatus} MEMBER
                  </span>
                  
                  {/* Action buttons */}
                  <div className="flex items-center gap-1.5 no-print">
                    <button 
                      onClick={() => handleOpenEditModal(c)}
                      className="p-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Edit className="w-3.5 h-3.5 text-slate-500" />
                    </button>
                    {c.id !== 1 && (
                      <button 
                        onClick={() => handleDeleteCustomer(c.id)}
                        className="p-1 rounded border border-danger/10 hover:bg-danger/10 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-danger" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div className="flex items-center gap-1.5">
                  <div className="w-7 h-7 rounded-lg bg-yellow-500/10 text-yellow-500 flex items-center justify-center shrink-0">
                    <Award className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[9px] text-slate-400 uppercase">Loyalty</p>
                    <p className="font-bold font-sans">{c.loyaltyPoints} PTS</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="w-7 h-7 rounded-lg bg-green-500/10 text-green-500 flex items-center justify-center shrink-0">
                    <Wallet className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[9px] text-slate-400 uppercase">Wallet</p>
                    <p className="font-bold font-sans">₹{c.walletBalance}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="w-7 h-7 rounded-lg bg-red-500/10 text-red-500 flex items-center justify-center shrink-0">
                    <Trash2 className="w-4 h-4 text-red-400" />
                  </div>
                  <div>
                    <p className="text-[9px] text-slate-400 uppercase">Due Ledger</p>
                    <p className={`font-bold font-sans ${c.outstandingBalance > 0 ? 'text-danger' : 'text-slate-500'}`}>
                      ₹{c.outstandingBalance}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Edit/Add Modal Overlay */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 flex items-center justify-center p-4 overflow-y-auto">
          <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} className="glass-card max-w-lg w-full p-6 space-y-4 my-8">
            <h3 className="font-bold text-lg">{editCustomer ? 'Edit Customer Profile' : 'Add Customer Profile'}</h3>
            <form onSubmit={handleSaveCustomer} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Customer Name</label>
                  <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="glass-input text-xs" required />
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
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">GSTIN (Optional)</label>
                  <input type="text" value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} className="glass-input text-xs" />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Address Details</label>
                <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} className="glass-input text-xs" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Birthday Date</label>
                  <input type="date" value={birthday} onChange={(e) => setBirthday(e.target.value)} className="glass-input text-xs" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Anniversary Date</label>
                  <input type="date" value={anniversary} onChange={(e) => setAnniversary(e.target.value)} className="glass-input text-xs" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <div>
                  <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Loyalty Points</label>
                  <input type="number" value={loyaltyPoints} onChange={(e) => setLoyaltyPoints(e.target.value)} className="glass-input text-xs" />
                </div>
                <div>
                  <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Wallet Balance</label>
                  <input type="number" step="0.01" value={walletBalance} onChange={(e) => setWalletBalance(e.target.value)} className="glass-input text-xs" />
                </div>
                <div>
                  <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Outstanding Balance</label>
                  <input type="number" step="0.01" value={outstandingBalance} onChange={(e) => setOutstandingBalance(e.target.value)} className="glass-input text-xs" />
                </div>
                <div>
                  <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Membership</label>
                  <select value={membershipStatus} onChange={(e) => setMembershipStatus(e.target.value)} className="glass-input text-xs p-2">
                    <option value="SILVER">Silver</option>
                    <option value="GOLD">Gold</option>
                    <option value="PLATINUM">Platinum</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Special Notes</label>
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="glass-input text-xs h-16 resize-none" />
              </div>

              <div className="flex gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 glass-btn-secondary">Cancel</button>
                <button type="submit" className="flex-1 glass-btn-primary">Save Profile</button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

    </div>
  );
};
export default Customers;
