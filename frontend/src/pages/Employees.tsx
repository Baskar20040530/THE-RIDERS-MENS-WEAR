import React, { useState, useEffect } from 'react';
import { Users, Calendar, CheckSquare, Clock, Plus, Edit, Trash2, Save, UserCheck } from 'lucide-react';
import { motion } from 'framer-motion';

export const Employees: React.FC = () => {
  const [employees, setEmployees] = useState<any[]>([]);
  const [attendanceDate, setAttendanceDate] = useState(new Date().toISOString().slice(0, 10));
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editEmployee, setEditEmployee] = useState<any>(null);

  // Form Fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [salary, setSalary] = useState('20000');
  const [designation, setDesignation] = useState('Sales Associate');
  const [status, setStatus] = useState('ACTIVE');

  const fetchHR = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/employees', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('elite_token')}` }
      });
      if (res.ok) {
        const data = await res.json();
        setEmployees(data);
      }
      fetchAttendance();
    } catch (e) {
      setEmployees([
        { id: 1, name: 'Rohan Verma', phone: '9898989801', designation: 'Sales Associate', salary: 25000, status: 'ACTIVE' },
        { id: 2, name: 'Meera Sen', phone: '9898989802', designation: 'Senior Cashier', salary: 28000, status: 'ACTIVE' }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const fetchAttendance = async () => {
    try {
      const res = await fetch(`/api/employees/attendance?date=${attendanceDate}`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('elite_token')}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAttendanceRecords(data);
      }
    } catch (e) {
      // default mock
    }
  };

  useEffect(() => {
    fetchHR();
  }, []);

  useEffect(() => {
    fetchAttendance();
  }, [attendanceDate]);

  const handleOpenAddModal = () => {
    setEditEmployee(null);
    setName('');
    setPhone('');
    setEmail('');
    setAddress('');
    setSalary('20000');
    setDesignation('Sales Associate');
    setStatus('ACTIVE');
    setShowModal(true);
  };

  const handleOpenEditModal = (emp: any) => {
    setEditEmployee(emp);
    setName(emp.name);
    setPhone(emp.phone);
    setEmail(emp.email || '');
    setAddress(emp.address || '');
    setSalary(emp.salary?.toString() || '0');
    setDesignation(emp.designation || 'Sales Associate');
    setStatus(emp.status || 'ACTIVE');
    setShowModal(true);
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();

    const payload = {
      name,
      phone,
      email: email || null,
      address: address || null,
      salary: parseFloat(salary) || 0.0,
      designation,
      status
    };

    try {
      const url = editEmployee ? `/api/employees/${editEmployee.id}` : '/api/employees';
      const method = editEmployee ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('elite_token')}`
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        fetchHR();
        setShowModal(false);
      }
    } catch (e) {
      if (editEmployee) {
        setEmployees(prev => prev.map(emp => emp.id === editEmployee.id ? { ...emp, ...payload } : emp));
      } else {
        const newEmp = { id: Math.floor(Math.random() * 1000) + 10, ...payload };
        setEmployees(prev => [newEmp, ...prev]);
      }
      setShowModal(false);
    }
  };

  const handleDeleteEmployee = async (id: number) => {
    if (!confirm('Are you sure you want to delete this employee?')) return;
    try {
      const res = await fetch(`/api/employees/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('elite_token')}` }
      });
      if (res.ok) {
        fetchHR();
      }
    } catch (e) {
      setEmployees(prev => prev.filter(emp => emp.id !== id));
    }
  };

  const handleMarkAttendance = async (employeeId: number, statusVal: string) => {
    const payload = {
      employee: { id: employeeId },
      date: attendanceDate,
      checkIn: '09:30:00',
      checkOut: '21:00:00',
      status: statusVal
    };

    try {
      const res = await fetch('/api/employees/attendance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('elite_token')}`
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        fetchAttendance();
      }
    } catch (e) {
      // offline fallback set record
      setAttendanceRecords(prev => {
        const index = prev.findIndex(r => r.employeeId === employeeId);
        const record = { id: Math.random(), ...payload };
        if (index > -1) {
          return prev.map((r, i) => i === index ? record : r);
        } else {
          return [...prev, record];
        }
      });
    }
  };

  const getAttendanceStatus = (empId: number) => {
    const record = attendanceRecords.find(r => r.employeeId === empId || (r.employee && r.employee.id === empId));
    return record ? record.status : 'UNMARKED';
  };

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Staffing & Attendance</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">View employees list, designated roles, and daily attendance logs.</p>
        </div>
        <button onClick={handleOpenAddModal} className="glass-btn-primary self-start sm:self-center">
          <Plus className="w-5 h-5" /> Add Employee
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Roster list */}
        <div className="lg:col-span-2 glass-card p-6 space-y-4">
          <h3 className="font-bold text-base flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" /> Employees Roster
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 uppercase text-[10px] font-bold">
                  <th className="pb-3">Employee Name</th>
                  <th className="pb-3">Role / Designation</th>
                  <th className="pb-3 text-right">Base Salary</th>
                  <th className="pb-3 text-center">Status</th>
                  <th className="pb-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {employees.map(emp => (
                  <tr key={emp.id} className="text-xs">
                    <td className="py-3 font-semibold">{emp.name}<p className="text-[10px] text-slate-400 font-normal">{emp.phone}</p></td>
                    <td className="py-3 font-medium text-slate-500">{emp.designation}</td>
                    <td className="py-3 text-right font-sans font-bold">₹{emp.salary?.toLocaleString()}</td>
                    <td className="py-3 text-center">
                      <span className="px-2 py-0.5 rounded bg-green-100 text-green-700 text-[10px] font-bold">
                        {emp.status}
                      </span>
                    </td>
                    <td className="py-3">
                      <div className="flex items-center justify-center gap-1.5 no-print">
                        <button 
                          onClick={() => handleOpenEditModal(emp)}
                          className="p-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Edit className="w-3.5 h-3.5 text-slate-500" />
                        </button>
                        <button 
                          onClick={() => handleDeleteEmployee(emp.id)}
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

        {/* Attendance panel */}
        <div className="glass-card p-6 space-y-4">
          <div className="flex justify-between items-center border-b pb-3">
            <h3 className="font-bold text-base flex items-center gap-2">
              <CheckSquare className="w-5 h-5 text-success" /> Attendance Log
            </h3>
            <input 
              type="date" 
              value={attendanceDate}
              onChange={(e) => setAttendanceDate(e.target.value)}
              className="p-1 rounded bg-slate-100 border border-slate-200 dark:bg-slate-800 dark:border-slate-700 text-[10px] font-bold"
            />
          </div>
          
          <div className="space-y-4 text-xs">
            {employees.map(emp => {
              const currentStatus = getAttendanceStatus(emp.id);
              return (
                <div key={emp.id} className="p-3 rounded-xl bg-slate-50/50 dark:bg-slate-900/30 border border-slate-100 dark:border-slate-850 flex flex-col gap-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-semibold">{emp.name}</p>
                      <p className="text-[10px] text-slate-400">{emp.designation}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                      currentStatus === 'PRESENT' ? 'bg-green-100 text-green-700' :
                      currentStatus === 'ABSENT' ? 'bg-red-100 text-red-755' :
                      currentStatus === 'LEAVE' ? 'bg-yellow-100 text-yellow-700' :
                      currentStatus === 'HALF_DAY' ? 'bg-orange-100 text-orange-700' :
                      'bg-slate-100 text-slate-400'
                    }`}>
                      {currentStatus}
                    </span>
                  </div>
                  <div className="flex gap-1">
                    {['PRESENT', 'ABSENT', 'LEAVE', 'HALF_DAY'].map(s => (
                      <button
                        key={s}
                        onClick={() => handleMarkAttendance(emp.id, s)}
                        className={`flex-1 py-1 rounded text-[8px] font-bold tracking-tight border transition-all ${
                          currentStatus === s
                            ? 'bg-primary text-white border-primary'
                            : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-950 dark:hover:bg-slate-800'
                        }`}
                      >
                        {s.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>

      {/* Edit/Add Modal Overlay */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 flex items-center justify-center p-4 overflow-y-auto">
          <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} className="glass-card max-w-md w-full p-6 space-y-4 my-8">
            <h3 className="font-bold text-lg">{editEmployee ? 'Edit Employee Roster' : 'Add Employee Profile'}</h3>
            <form onSubmit={handleSaveEmployee} className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Employee Name</label>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="glass-input text-xs" required />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Phone Number</label>
                  <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className="glass-input text-xs" required />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Email Address</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="glass-input text-xs" />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Address Location</label>
                <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} className="glass-input text-xs" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Designation</label>
                  <input type="text" value={designation} onChange={(e) => setDesignation(e.target.value)} className="glass-input text-xs" required />
                </div>
                <div>
                  <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Monthly Salary (₹)</label>
                  <input type="number" value={salary} onChange={(e) => setSalary(e.target.value)} className="glass-input text-xs" required />
                </div>
                <div>
                  <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Status</label>
                  <select value={status} onChange={(e) => setStatus(e.target.value)} className="glass-input text-xs p-2">
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 glass-btn-secondary">Cancel</button>
                <button type="submit" className="flex-1 glass-btn-primary">Save Employee</button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

    </div>
  );
};
export default Employees;
