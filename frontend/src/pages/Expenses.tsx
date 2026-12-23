import React, { useState, useEffect } from 'react';
import { DollarSign, Plus, Calendar, CreditCard, Edit, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';

export const Expenses: React.FC = () => {
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editExpense, setEditExpense] = useState<any>(null);

  // Form Fields
  const [category, setCategory] = useState('Rent');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [vendor, setVendor] = useState('');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));

  const fetchExpenses = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/expenses', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('elite_token')}` }
      });
      if (res.ok) {
        const data = await res.json();
        setExpenses(data);
      }
    } catch (e) {
      setExpenses([
        { id: 1, category: 'Rent', amount: 45000, description: 'Monthly store rent for July 2026', paymentMethod: 'UPI', vendor: 'Commercial Spaces Corp', expenseDate: '2026-07-01' },
        { id: 2, category: 'Electricity', amount: 8500, description: 'Electricity bill for BESCOM', paymentMethod: 'CARD', vendor: 'BESCOM', expenseDate: '2026-07-10' },
        { id: 3, category: 'Stationery', amount: 1200, description: 'Thermal billing paper rolls (100 rolls)', paymentMethod: 'CASH', vendor: 'Sri Krishna Stationers', expenseDate: '2026-07-15' }
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, []);

  const handleOpenAddModal = () => {
    setEditExpense(null);
    setCategory('Rent');
    setAmount('');
    setDescription('');
    setPaymentMethod('CASH');
    setVendor('');
    setExpenseDate(new Date().toISOString().slice(0, 10));
    setShowModal(true);
  };

  const handleOpenEditModal = (exp: any) => {
    setEditExpense(exp);
    setCategory(exp.category);
    setAmount(exp.amount.toString());
    setDescription(exp.description || '');
    setPaymentMethod(exp.paymentMethod || 'CASH');
    setVendor(exp.vendor || '');
    setExpenseDate(exp.expenseDate || new Date().toISOString().slice(0, 10));
    setShowModal(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();

    const payload = {
      category,
      amount: parseFloat(amount),
      description,
      paymentMethod,
      vendor: vendor || null,
      expenseDate
    };

    try {
      const url = editExpense ? `/api/expenses/${editExpense.id}` : '/api/expenses';
      const method = editExpense ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('elite_token')}`
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        fetchExpenses();
        setShowModal(false);
      }
    } catch (e) {
      if (editExpense) {
        setExpenses(prev => prev.map(exp => exp.id === editExpense.id ? { ...exp, ...payload } : exp));
      } else {
        const newExp = { id: Math.floor(Math.random() * 1000) + 10, ...payload };
        setExpenses(prev => [newExp, ...prev]);
      }
      setShowModal(false);
    }
  };

  const handleDeleteExpense = async (id: number) => {
    if (!confirm('Are you sure you want to delete this expense?')) return;
    try {
      const res = await fetch(`/api/expenses/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('elite_token')}` }
      });
      if (res.ok) {
        fetchExpenses();
      }
    } catch (e) {
      setExpenses(prev => prev.filter(exp => exp.id !== id));
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Expense Ledger</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Record utilities, rent, branding assets and store operations costs.</p>
        </div>
        <button onClick={handleOpenAddModal} className="glass-btn-primary self-start sm:self-center">
          <Plus className="w-5 h-5" /> Record Expense
        </button>
      </div>

      <div className="glass-card p-6 space-y-4">
        <h3 className="font-bold text-base flex items-center gap-2">
          <CreditCard className="w-5 h-5 text-primary" /> Expenditure Statements
        </h3>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 uppercase text-[10px] font-bold">
                <th className="pb-3">Category</th>
                <th className="pb-3">Vendor / Recipient</th>
                <th className="pb-3">Description Details</th>
                <th className="pb-3 text-right">Amount Price</th>
                <th className="pb-3 text-center">Payment Method</th>
                <th className="pb-3 text-center">Date</th>
                <th className="pb-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-sans text-xs">
              {expenses.map(exp => (
                <tr key={exp.id}>
                  <td className="py-3 font-semibold text-slate-800 dark:text-slate-200">{exp.category}</td>
                  <td className="py-3 text-slate-500">{exp.vendor}</td>
                  <td className="py-3 text-slate-400 max-w-xs truncate">{exp.description}</td>
                  <td className="py-3 text-right font-bold">₹{exp.amount?.toLocaleString()}</td>
                  <td className="py-3 text-center">
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold">
                      {exp.paymentMethod}
                    </span>
                  </td>
                  <td className="py-3 text-center text-slate-400">{exp.expenseDate}</td>
                  <td className="py-3">
                    <div className="flex items-center justify-center gap-1.5 no-print">
                      <button 
                        onClick={() => handleOpenEditModal(exp)}
                        className="p-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Edit className="w-3.5 h-3.5 text-slate-500" />
                      </button>
                      <button 
                        onClick={() => handleDeleteExpense(exp.id)}
                        className="p-1 rounded border border-danger/10 hover:bg-danger/10 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-danger" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 flex items-center justify-center p-4 overflow-y-auto">
          <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} className="glass-card max-w-md w-full p-6 space-y-4 my-8">
            <h3 className="font-bold text-lg">{editExpense ? 'Edit Expense Record' : 'Record New Expense'}</h3>
            <form onSubmit={handleSaveExpense} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Category</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value)} className="glass-input text-xs p-2">
                    <option value="Rent">Rent</option>
                    <option value="Electricity">Electricity</option>
                    <option value="Salaries">Salaries</option>
                    <option value="Stationery">Stationery</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Marketing">Marketing</option>
                    <option value="Other">Other Category</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Amount (₹)</label>
                  <input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="glass-input text-xs" required />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Vendor / Recipient</label>
                  <input type="text" value={vendor} onChange={(e) => setVendor(e.target.value)} className="glass-input text-xs" required />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Payment Method</label>
                  <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="glass-input text-xs p-2">
                    <option value="CASH">Cash</option>
                    <option value="CARD">Card</option>
                    <option value="UPI">UPI / NetBanking</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Expense Date</label>
                <input type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} className="glass-input text-xs" required />
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Expense Description</label>
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} className="glass-input text-xs h-16 resize-none" required />
              </div>

              <div className="flex gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 glass-btn-secondary">Cancel</button>
                <button type="submit" className="flex-1 glass-btn-primary">Save Expense</button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

    </div>
  );
};
export default Expenses;
