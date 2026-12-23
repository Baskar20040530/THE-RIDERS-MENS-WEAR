import React, { useState, useEffect } from 'react';
import { 
  FileText, Download, TrendingUp, DollarSign, Calendar, BarChart2 
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer 
} from 'recharts';

export const Reports: React.FC = () => {
  const [reportType, setReportType] = useState<'sales' | 'inventory' | 'gst' | 'expenses'>('sales');
  const [dateRange, setDateRange] = useState('monthly');
  const [reportData, setReportData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchReportData = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/reports/data?type=${reportType}&dateRange=${dateRange}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('elite_token')}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setReportData(data);
      }
    } catch (e) {
      // offline fallback
      if (reportType === 'sales') {
        setReportData([
          { date: '2026-07-01', invoice_no: 'INV-001', customer: 'Aditya Sharma', subtotal: 2499, discount: 249, tax: 112, total: 2362, payment_method: 'UPI' },
          { date: '2026-07-05', invoice_no: 'INV-002', customer: 'Walk-in Customer', subtotal: 1899, discount: 0, tax: 95, total: 1994, payment_method: 'CASH' },
          { date: '2026-07-10', invoice_no: 'INV-003', customer: 'Vikram Malhotra', subtotal: 14497, discount: 2000, tax: 1499, total: 13996, payment_method: 'CARD' }
        ]);
      } else if (reportType === 'gst') {
        setReportData([
          { gst_rate: '5%', taxable_amount: 240000, cgst: 6000, sgst: 6000, total_gst: 12000 },
          { gst_rate: '12%', taxable_amount: 100000, cgst: 6000, sgst: 6000, total_gst: 12000 }
        ]);
      } else if (reportType === 'inventory') {
        setReportData([
          { sku: 'LP-FS-WHT-38', name: 'Louis Philippe Formal White Shirt', barcode: '8901234560012', size: '38', color: 'White', stock: 25, min_stock: 5, purchase_price: 1200, selling_price: 2499, valuation: 30000, status: 'ACTIVE' },
          { sku: 'LV-JN-511-32', name: "Levi's 511 Slim Fit Jeans", barcode: '8901234560043', size: '32', color: 'Indigo', stock: 4, min_stock: 6, purchase_price: 1500, selling_price: 3299, valuation: 6000, status: 'ACTIVE' }
        ]);
      } else {
        setReportData([
          { date: '2026-07-01', category: 'Rent', vendor: 'Commercial Spaces Corp', description: 'Rent', amount: 45000, payment_method: 'UPI' },
          { date: '2026-07-10', category: 'Electricity', vendor: 'BESCOM', description: 'Power bill', amount: 8500, payment_method: 'CARD' }
        ]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportData();
  }, [reportType, dateRange]);

  const handleExport = async (format: 'pdf' | 'excel') => {
    try {
      const url = `/api/reports/export/${format}?type=${reportType}&dateRange=${dateRange}`;
      const token = localStorage.getItem('elite_token');
      const res = await fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const blob = await res.blob();
        const downloadUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = `${reportType}-report-${dateRange}.${format === 'pdf' ? 'pdf' : 'xlsx'}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      } else {
        alert("Failed to export report document");
      }
    } catch (e) {
      alert("Network error connecting to file export endpoint.");
    }
  };

  // Pre-mapping data for Recharts display
  const getChartData = () => {
    if (reportType === 'sales') {
      return reportData.map(item => ({
        name: item.date || item.invoice_no,
        sales: item.total || 0,
        profit: (item.total || 0) * 0.4
      }));
    }
    return [];
  };

  const getHeaders = () => {
    if (reportData.length === 0) return [];
    return Object.keys(reportData[0]);
  };

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Financial Reports & Analytics</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Generate gross sales, net margins, and GST reports.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => handleExport('excel')} className="glass-btn-secondary py-2 text-xs flex items-center gap-1">
            <Download className="w-4 h-4" /> Export Excel
          </button>
          <button onClick={() => handleExport('pdf')} className="glass-btn-primary py-2 text-xs flex items-center gap-1">
            <FileText className="w-4 h-4" /> Download PDF
          </button>
        </div>
      </div>

      {/* Selector Panels */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {['sales', 'inventory', 'gst', 'expenses'].map((type) => (
          <button
            key={type}
            onClick={() => setReportType(type as any)}
            className={`py-3 rounded-xl border font-semibold uppercase text-xs tracking-wider transition-all ${
              reportType === type 
                ? 'border-primary bg-primary/10 text-primary shadow' 
                : 'border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/30 hover:bg-slate-50 dark:hover:bg-slate-850'
            }`}
          >
            {type} Reports
          </button>
        ))}
      </div>

      {/* Main Report View Card */}
      <div className="glass-card p-6 space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h3 className="font-bold text-lg capitalize">{reportType} Breakdown</h3>
            <p className="text-xs text-slate-400">Current selection: {dateRange} view</p>
          </div>
          <select 
            value={dateRange} 
            onChange={(e) => setDateRange(e.target.value)} 
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 text-xs font-semibold"
          >
            <option value="daily">Today</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </select>
        </div>

        {/* Charts visual for Sales */}
        {reportType === 'sales' && reportData.length > 0 && (
          <div className="space-y-4">
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={getChartData()}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148, 163, 184, 0.1)" />
                  <XAxis dataKey="name" stroke="#94a3b8" tickLine={false} axisLine={false} fontSize={10} />
                  <YAxis stroke="#94a3b8" tickLine={false} axisLine={false} fontSize={10} />
                  <Tooltip contentStyle={{ background: 'rgba(15, 23, 42, 0.9)', color: 'white', borderRadius: '8px' }} />
                  <Legend />
                  <Bar dataKey="sales" name="Gross Revenue" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="profit" name="Est. Margin" fill="#22C55E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Dynamic Table ledger */}
        <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <h4 className="font-bold text-xs uppercase tracking-wider text-slate-400">Statement Ledger</h4>
          {loading ? (
            <div className="h-[200px] flex items-center justify-center text-slate-400 text-sm">
              <BarChart2 className="w-5 h-5 mr-2 animate-bounce" /> Loading reports...
            </div>
          ) : reportData.length === 0 ? (
            <div className="h-[200px] flex items-center justify-center text-slate-400 text-sm">
              No statement entries found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-bold uppercase text-[10px]">
                    {getHeaders().map(header => (
                      <th key={header} className="pb-3 px-2">{header.replace('_', ' ')}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-sans">
                  {reportData.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/10">
                      {getHeaders().map(header => (
                        <td key={header} className="py-2.5 px-2 font-medium">
                          {typeof row[header] === 'number' && header.includes('price') || header.includes('amount') || header.includes('total') || header.includes('valuation')
                            ? `₹${row[header].toLocaleString()}`
                            : String(row[header] || '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

    </div>
  );
};
export default Reports;
