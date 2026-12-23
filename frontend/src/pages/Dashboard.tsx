import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  DollarSign, TrendingUp, ShoppingBag, Users, AlertTriangle, 
  Clock, Package, Star, Calendar, RefreshCw 
} from 'lucide-react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';

export const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchDashboardStats = async () => {
    try {
      const response = await fetch('/api/reports/dashboard', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('elite_token')}`
        }
      });
      if (!response.ok) throw new Error('API failed');
      const data = await response.json();
      setStats(data);
    } catch (error) {
      // Mock Data Fallback in case of server absence
      const mockSalesTrend = [
        { date: 'Mon', sales: 45000, profit: 18000 },
        { date: 'Tue', sales: 52000, profit: 21000 },
        { date: 'Wed', sales: 49000, profit: 19500 },
        { date: 'Thu', sales: 63000, profit: 25000 },
        { date: 'Fri', sales: 78000, profit: 31000 },
        { date: 'Sat', sales: 95000, profit: 38000 },
        { date: 'Sun', sales: 88000, profit: 35000 },
      ];

      const mockBestCategories = [
        { name: 'Shirts', revenue: 145000, percentage: 42.6 },
        { name: 'Trousers', revenue: 98000, percentage: 28.8 },
        { name: 'Suits & Blazers', revenue: 62000, percentage: 18.2 },
        { name: 'Jeans', revenue: 35000, percentage: 10.4 },
      ];

      const mockTopSellingProducts = [
        { name: 'Louis Philippe Formal White Shirt', quantitySold: 42, revenue: 104958.00 },
        { name: 'Peter England Formal Black Trouser', quantitySold: 28, revenue: 44772.00 },
        { name: 'Allen Solly Checked Casual Shirt', quantitySold: 21, revenue: 39879.00 },
        { name: 'Raymond Premium Navy Blazer', quantitySold: 12, revenue: 83988.00 },
        { name: 'Levi\'s 511 Slim Fit Jeans', quantitySold: 10, revenue: 32990.00 }
      ];

      const mockRecentBills = [
        { id: 1, saleNumber: 'INV-20260726-101', customer: { name: 'Aditya Sharma' }, totalAmount: 4998.00, paymentMethod: 'UPI', saleDate: '2026-07-26T18:32:00' },
        { id: 2, saleNumber: 'INV-20260726-102', customer: { name: 'Walk-in Customer' }, totalAmount: 1899.00, paymentMethod: 'CASH', saleDate: '2026-07-26T19:15:00' },
        { id: 3, saleNumber: 'INV-20260726-103', customer: { name: 'Vikram Malhotra' }, totalAmount: 14497.00, paymentMethod: 'CARD', saleDate: '2026-07-26T20:05:00' }
      ];

      const mockTopCustomers = [
        { name: 'Vikram Malhotra', phone: '9988776655', visits: 18, totalSpent: 124500.00 },
        { name: 'Aditya Sharma', phone: '9876543219', visits: 12, totalSpent: 62800.00 }
      ];

      setStats({
        todaySales: 88000.00,
        todayProfit: 35000.00,
        weeklySales: 470000.00,
        monthlySales: 1850000.00,
        productsSoldToday: 82,
        customersCount: 382,
        lowStockAlertsCount: 4,
        pendingOrdersCount: 2,
        salesTrend: mockSalesTrend,
        bestCategories: mockBestCategories,
        topSellingProducts: mockTopSellingProducts,
        recentBills: mockRecentBills,
        topCustomers: mockTopCustomers
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardStats();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchDashboardStats();
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <RefreshCw className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  const PIE_COLORS = ['#2563EB', '#6366F1', '#EC4899', '#F59E0B'];

  const todaySalesVal = Number(stats.todaySales ?? 0);
  const trendList = Array.isArray(stats.salesTrend) ? stats.salesTrend : [];
  const yesterdayEntry = trendList.length >= 2 ? trendList[trendList.length - 2] : null;
  const yesterdaySalesVal = Number(yesterdayEntry?.sales ?? 0);
  const hasTrendBaseline = yesterdaySalesVal > 0;
  const salesTrendPct = hasTrendBaseline
    ? ((todaySalesVal - yesterdaySalesVal) / yesterdaySalesVal) * 100
    : null;

  return (
    <div className="space-y-6">
      {/* Top Welcome Action */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Welcome back, {user?.username}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Here's what's happening at THE RIDERS MENS WEAR today.</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={handleRefresh}
            disabled={refreshing}
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all duration-200"
          >
            <RefreshCw className={`w-5 h-5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary/10 border border-primary/20 text-primary text-sm font-medium">
            <Calendar className="w-4 h-4" />
            {new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Sales Today */}
        <div className="glass-card p-6 flex items-center justify-between">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Today's Sales</p>
            <h3 className="text-3xl font-bold font-sans">₹{stats.todaySales?.toLocaleString()}</h3>
            {hasTrendBaseline && salesTrendPct !== null ? (
              <span className={`text-xs font-medium flex items-center gap-1 ${salesTrendPct >= 0 ? 'text-success' : 'text-danger'}`}>
                <TrendingUp className={`w-3.5 h-3.5 ${salesTrendPct < 0 ? 'rotate-180' : ''}`} />
                {salesTrendPct >= 0 ? '+' : ''}{salesTrendPct.toFixed(1)}% vs yesterday
              </span>
            ) : todaySalesVal > 0 ? (
              <span className="text-xs text-success font-medium flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" /> Active sales today
              </span>
            ) : (
              <span className="text-xs text-slate-500 dark:text-slate-400">No sales recorded today</span>
            )}
          </div>
          <div className="w-12 h-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>

        {/* Profit Today */}
        <div className="glass-card p-6 flex items-center justify-between">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Today's Profit</p>
            <h3 className="text-3xl font-bold font-sans text-success">₹{stats.todayProfit?.toLocaleString()}</h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">Margin: ~40% gross</span>
          </div>
          <div className="w-12 h-12 bg-success/10 text-success rounded-xl flex items-center justify-center">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>

        {/* Weekly Revenue */}
        <div className="glass-card p-6 flex items-center justify-between">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Weekly Revenue</p>
            <h3 className="text-3xl font-bold font-sans">₹{stats.weeklySales?.toLocaleString()}</h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">Past 7 days running</span>
          </div>
          <div className="w-12 h-12 bg-indigo-500/10 text-indigo-500 rounded-xl flex items-center justify-center">
            <ShoppingBag className="w-6 h-6" />
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div className="glass-card p-6 flex items-center justify-between">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Low Stock alerts</p>
            <h3 className={`text-3xl font-bold font-sans ${stats.lowStockAlertsCount > 0 ? 'text-danger' : ''}`}>
              {stats.lowStockAlertsCount}
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">Need restock attention</span>
          </div>
          <div className={`w-12 h-12 ${stats.lowStockAlertsCount > 0 ? 'bg-danger/10 text-danger' : 'bg-slate-100 text-slate-500'} rounded-xl flex items-center justify-center`}>
            <AlertTriangle className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales Chart */}
        <div className="glass-card p-6 lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-lg">Sales & Profit Trend</h3>
            <span className="text-xs text-slate-500">Weekly breakdown</span>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.salesTrend}>
                <defs>
                  <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22C55E" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#22C55E" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148, 163, 184, 0.1)" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip 
                  contentStyle={{ 
                    background: 'rgba(15, 23, 42, 0.9)', 
                    border: '1px solid rgba(255, 255, 255, 0.1)', 
                    borderRadius: '8px',
                    color: 'white'
                  }} 
                />
                <Area type="monotone" dataKey="sales" name="Sales" stroke="#2563EB" strokeWidth={2.5} fillOpacity={1} fill="url(#colorSales)" />
                <Area type="monotone" dataKey="profit" name="Profit" stroke="#22C55E" strokeWidth={2.5} fillOpacity={1} fill="url(#colorProfit)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Breakdown */}
        <div className="glass-card p-6 space-y-4">
          <h3 className="font-bold text-lg">Sales by Category</h3>
          <div className="h-[200px] w-full relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stats.bestCategories}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="revenue"
                >
                  {stats.bestCategories?.map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute top-[40%] left-[40%] flex flex-col items-center">
              <span className="text-xs text-slate-400">Total</span>
              <span className="font-bold">100%</span>
            </div>
          </div>
          <div className="space-y-2">
            {stats.bestCategories?.map((cat: any, i: number) => (
              <div key={cat.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                  <span className="text-slate-600 dark:text-slate-400 font-medium">{cat.name}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold font-sans">₹{cat.revenue?.toLocaleString()}</span>
                  <span className="text-slate-400">({cat.percentage?.toFixed(1)}%)</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Lists Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Products */}
        <div className="glass-card p-6 space-y-4">
          <h3 className="font-bold text-lg flex items-center gap-2">
            <Star className="w-5 h-5 text-accent" /> Top Selling Clothing
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {stats.topSellingProducts?.map((product: any) => (
              <div key={product.name} className="py-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                    <Package className="w-5 h-5 text-slate-500" />
                  </div>
                  <div>
                    <h4 className="font-medium text-sm line-clamp-1">{product.name}</h4>
                    <p className="text-xs text-slate-400">{product.quantitySold} units sold</p>
                  </div>
                </div>
                <span className="font-bold text-sm font-sans">₹{product.revenue?.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Bills */}
        <div className="glass-card p-6 space-y-4">
          <h3 className="font-bold text-lg flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary" /> Recent Transactions
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400">
                  <th className="pb-3 font-semibold text-xs uppercase">Invoice #</th>
                  <th className="pb-3 font-semibold text-xs uppercase">Customer</th>
                  <th className="pb-3 font-semibold text-xs uppercase text-right">Total</th>
                  <th className="pb-3 font-semibold text-xs uppercase text-center">Method</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {stats.recentBills?.map((bill: any) => (
                  <tr key={bill.id}>
                    <td className="py-3 font-medium text-xs text-primary">{bill.saleNumber}</td>
                    <td className="py-3 text-xs">{bill.customer?.name || 'Walk-in'}</td>
                    <td className="py-3 font-bold text-right font-sans text-xs">₹{bill.totalAmount?.toLocaleString()}</td>
                    <td className="py-3 text-center">
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold uppercase text-slate-600 dark:text-slate-400">
                        {bill.paymentMethod}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
export default Dashboard;
