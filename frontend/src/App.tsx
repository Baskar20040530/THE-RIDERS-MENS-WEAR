import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation, Navigate, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { Landing } from './pages/auth/Landing';
import { AdminLogin } from './pages/auth/AdminLogin';
import { EmployeeSelect } from './pages/auth/EmployeeSelect';
import { EmployeeLogin } from './pages/auth/EmployeeLogin';
import { Dashboard } from './pages/Dashboard';
import { POSBilling } from './pages/POSBilling';
import { Products } from './pages/Products';
import { Customers } from './pages/Customers';
import { Suppliers } from './pages/Suppliers';
import { Reports } from './pages/Reports';
import { Employees } from './pages/Employees';
import { Expenses } from './pages/Expenses';
import { Settings } from './pages/Settings';
import { BillHistory } from './pages/BillHistory';
import { DashboardRouter } from './components/DashboardRouter';
import { 
  LayoutDashboard, ShoppingCart, Shirt, Users2, Truck, 
  BarChart3, Settings2, LogOut, Sun, Moon, Sparkles, User, HelpCircle, Users, CreditCard, Receipt
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// Inner shell containing context triggers
const AppShell: React.FC = () => {
  const { isAuthenticated, logout, user } = useAuth();
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('theme') === 'dark');

  useEffect(() => {
    const root = window.document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);

  // Unauthenticated routes
  if (!isAuthenticated) {
    return (
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/employee" element={<EmployeeSelect />} />
        <Route path="/employee/login" element={<EmployeeLogin />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  // Authenticated shell
  return (
    <RouterShell darkMode={darkMode} setDarkMode={setDarkMode} user={user} logout={logout} />
  );
};

interface RouterShellProps {
  darkMode: boolean;
  setDarkMode: React.Dispatch<React.SetStateAction<boolean>>;
  user: any;
  logout: () => void;
}

const RouterShell: React.FC<RouterShellProps> = ({ darkMode, setDarkMode, user, logout }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const navigationItems = [
    { name: 'Dashboard', path: user?.role === 'ROLE_ADMIN' ? '/admin/dashboard' : '/employee/dashboard', icon: LayoutDashboard, roles: ['ROLE_ADMIN', 'ROLE_MANAGER', 'ROLE_CASHIER'] },
    { name: 'POS Terminal', path: '/pos', icon: ShoppingCart, roles: ['ROLE_ADMIN', 'ROLE_MANAGER', 'ROLE_CASHIER'] },
    { name: 'Bill History', path: '/bill-history', icon: Receipt, roles: ['ROLE_ADMIN', 'ROLE_MANAGER', 'ROLE_CASHIER'] },
    { name: 'Clothing Stock', path: '/products', icon: Shirt, roles: ['ROLE_ADMIN', 'ROLE_MANAGER'] },
    { name: 'CRM Customers', path: '/customers', icon: Users2, roles: ['ROLE_ADMIN', 'ROLE_MANAGER', 'ROLE_CASHIER'] },
    { name: 'Suppliers', path: '/suppliers', icon: Truck, roles: ['ROLE_ADMIN', 'ROLE_MANAGER'] },
    { name: 'HR Employees', path: '/employees', icon: Users, roles: ['ROLE_ADMIN'] },
    { name: 'Expenses', path: '/expenses', icon: CreditCard, roles: ['ROLE_ADMIN', 'ROLE_MANAGER'] },
    { name: 'Reports', path: '/reports', icon: BarChart3, roles: ['ROLE_ADMIN', 'ROLE_MANAGER'] },
    { name: 'Settings', path: '/settings', icon: Settings2, roles: ['ROLE_ADMIN'] },
  ];

  const handleLogoutClick = () => {
    logout();
    navigate('/');
  };

  // Filter routes based on user role authorization boundaries
  const userRole = user?.role || 'ROLE_CASHIER';
  const allowedItems = navigationItems.filter(item => item.roles.includes(userRole));
  const defaultPath = userRole === 'ROLE_ADMIN' ? '/admin/dashboard' : '/employee/dashboard';

  const requireRole = (roles: string[], element: React.ReactElement) =>
    roles.includes(userRole) ? element : <Navigate to={defaultPath} replace />;

  return (
    <div className="min-h-screen w-full flex flex-col bg-brandBg dark:bg-black transition-colors duration-200">
      
      {/* Top Banner Wrapper: matches page theme, blurred background */}
      <div className="w-full bg-slate-100/40 dark:bg-black backdrop-blur-md px-6 py-4 flex items-center justify-center border-b border-slate-200 dark:border-yellow-400/15 no-print z-30 shadow-sm">
        {/* Floating Capsule: Black background, Yellow text, logo on left, custom font name on right */}
        <div className="flex items-center gap-5 bg-black border border-yellow-400/35 px-8 py-3 rounded-2xl shadow-xl shadow-yellow-400/5 transition-all hover:scale-[1.01] hover:border-yellow-400/50">
          <div className="w-16 h-16 bg-slate-900 rounded-xl flex items-center justify-center overflow-hidden border border-yellow-400/30 shadow-md shrink-0">
            <img src="/logo.png" alt="THE RIDERS" className="w-full h-full object-contain p-1" />
          </div>
          <h1 
            style={{ fontFamily: "'Bebas Neue', sans-serif" }} 
            className="text-3xl md:text-5xl font-normal tracking-[0.08em] uppercase text-[#FFC61A] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] leading-none pt-1"
          >
            THE RIDERS MENS WEAR
          </h1>
        </div>
      </div>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* 1. SIDEBAR */}
        <aside className="hidden lg:flex flex-col justify-between w-64 border-r border-slate-200 dark:border-yellow-400/20 bg-white/60 dark:bg-black backdrop-blur-xl shrink-0 p-5 z-20">
          <div className="space-y-6">
            {/* Sidebar Branding Title */}
            <div className="px-2 pb-2 border-b border-slate-100 dark:border-slate-800/80">
              <span className="text-[10px] text-slate-400 font-bold tracking-wider uppercase">Navigation Menu</span>
            </div>

            {/* Navigation Links */}
            <nav className="space-y-1">
              {allowedItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path || 
                                 (item.path.includes('dashboard') && location.pathname === '/');
                return (
                  <Link
                    key={item.name}
                    to={item.path}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-semibold tracking-wide transition-all ${
                      isActive 
                        ? 'bg-primary text-white shadow-lg shadow-blue-500/10' 
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.name}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* User Card Drawer */}
          <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800/80">
            <div className="flex items-center gap-3 px-2">
              <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                <User className="w-4 h-4 text-slate-500" />
              </div>
              <div className="truncate">
                <h4 className="font-bold text-xs leading-none text-slate-800 dark:text-slate-100">{user?.username}</h4>
                <span className="text-[9px] text-slate-400 font-bold block mt-1 uppercase">{user?.role?.replace('ROLE_', '')}</span>
              </div>
            </div>
            <button 
              onClick={handleLogoutClick}
              className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold text-danger hover:bg-danger/10 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </aside>

        {/* 2. MAIN LAYOUT SHELL */}
        <div className="flex-1 flex flex-col min-w-0">
          
          {/* Top Header */}
          <header className="h-16 px-6 border-b border-slate-200 dark:border-yellow-400/15 bg-white/40 dark:bg-black backdrop-blur-xl flex items-center justify-between no-print relative z-10">
            <div className="flex items-center gap-4">
              <span className="text-[10px] uppercase font-bold tracking-widest px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-lg">
                Term: LP-IND-01
              </span>
            </div>

            <div className="flex items-center gap-4">
              {/* Dark Mode toggle */}
              <button
                onClick={() => setDarkMode(!darkMode)}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                {darkMode ? <Sun className="w-4 h-4 text-yellow-500" /> : <Moon className="w-4 h-4 text-slate-600" />}
              </button>
            </div>
          </header>

          {/* Content Area */}
          <main className="flex-1 p-6 overflow-y-auto bg-brandBg dark:bg-black">
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.15 }}
                className="h-full"
              >
                <Routes>
                  {/* Redirect root to dashboard based on role */}
                  <Route path="/" element={<Navigate to={defaultPath} replace />} />
                  <Route path="/admin/dashboard" element={requireRole(['ROLE_ADMIN'], <Dashboard />)} />
                  <Route path="/employee/dashboard" element={requireRole(['ROLE_ADMIN', 'ROLE_MANAGER', 'ROLE_CASHIER'], <DashboardRouter />)} />
                  <Route path="/pos" element={requireRole(['ROLE_ADMIN', 'ROLE_MANAGER', 'ROLE_CASHIER'], <POSBilling />)} />
                  <Route path="/bill-history" element={requireRole(['ROLE_ADMIN', 'ROLE_MANAGER', 'ROLE_CASHIER'], <BillHistory />)} />
                  <Route path="/products" element={requireRole(['ROLE_ADMIN', 'ROLE_MANAGER'], <Products />)} />
                  <Route path="/customers" element={requireRole(['ROLE_ADMIN', 'ROLE_MANAGER', 'ROLE_CASHIER'], <Customers />)} />
                  <Route path="/suppliers" element={requireRole(['ROLE_ADMIN', 'ROLE_MANAGER'], <Suppliers />)} />
                  <Route path="/employees" element={requireRole(['ROLE_ADMIN'], <Employees />)} />
                  <Route path="/expenses" element={requireRole(['ROLE_ADMIN', 'ROLE_MANAGER'], <Expenses />)} />
                  <Route path="/reports" element={requireRole(['ROLE_ADMIN', 'ROLE_MANAGER'], <Reports />)} />
                  <Route path="/settings" element={requireRole(['ROLE_ADMIN'], <Settings />)} />
                  <Route path="*" element={<Navigate to={defaultPath} replace />} />
                </Routes>
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>

    </div>
  );
};

export const App: React.FC = () => {
  return (
    <Router>
      <AuthProvider>
        <CartProvider>
          <AppShell />
        </CartProvider>
      </AuthProvider>
    </Router>
  );
};
export default App;
