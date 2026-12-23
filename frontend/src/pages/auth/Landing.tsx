import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const bgImages = [
  'https://images.unsplash.com/photo-1594938291221-94f18cbb5660?auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1598808503746-f34c53b9323e?auto=format&fit=crop&q=80'
];

export const Landing: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const [currentBg, setCurrentBg] = useState(0);

  // Auto redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.role === 'ROLE_ADMIN') {
        navigate('/admin/dashboard', { replace: true });
      } else {
        navigate('/employee/dashboard', { replace: true });
      }
    }
  }, [isAuthenticated, user, navigate]);

  // Background slider effect
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentBg((prev) => (prev + 1) % bgImages.length);
    }, 6000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="relative min-h-screen w-full overflow-y-auto overflow-x-hidden bg-slate-950 font-sans flex items-center justify-center py-24">
      
      {/* Background Slider */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentBg}
          initial={{ opacity: 0, scale: 1.05 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.5, ease: "easeInOut" }}
          className="absolute inset-0 z-0"
        >
          <img 
            src={bgImages[currentBg]} 
            alt="Luxury Fashion" 
            className="w-full h-full object-cover opacity-40"
          />
          {/* Gradient Overlay for luxury dark feel */}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/80 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/60 to-transparent" />
        </motion.div>
      </AnimatePresence>

      {/* Animated Particles & Glow Effects */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-600/10 rounded-full blur-[140px] animate-pulse pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-amber-500/10 rounded-full blur-[140px] animate-pulse pointer-events-none" style={{ animationDelay: '2s' }} />

      {/* Content */}
      <div className="relative z-10 w-full max-w-5xl mx-auto px-6 flex flex-col items-center text-center">
        
        {/* Logo and Brand */}
        <motion.div 
          initial={{ y: -30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="mb-8 flex flex-col items-center"
        >
          <div className="w-24 h-24 mb-6 rounded-3xl bg-black/50 backdrop-blur-xl border border-amber-500/30 flex items-center justify-center shadow-[0_0_40px_rgba(245,158,11,0.2)]">
            <img src="/logo.png" alt="Logo" className="w-16 h-16 object-contain drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]" />
          </div>
          
          <h1 style={{ fontFamily: "'Bebas Neue', sans-serif" }} className="text-5xl md:text-7xl font-normal tracking-[0.08em] uppercase text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-amber-600 drop-shadow-2xl mb-4">
            THE RIDERS MENS WEAR
          </h1>
          
          <h2 className="text-xl md:text-2xl font-light text-slate-300 tracking-wide max-w-2xl leading-relaxed">
            Premium Men's Fashion & <br />
            <span className="text-amber-400/90 font-medium">Smart POS Management System</span>
          </h2>
          
          <p className="mt-6 text-sm md:text-base text-slate-400 max-w-xl mx-auto font-light leading-relaxed">
            Experience the next generation of retail management. Tailored exclusively for luxury boutiques and premium men's wear outlets, offering seamless billing, inventory, and analytics.
          </p>
        </motion.div>

        {/* Action Buttons */}
        <motion.div 
          initial={{ y: 30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.5 }}
          className="flex flex-col sm:flex-row gap-6 mt-10 w-full justify-center max-w-2xl mx-auto"
        >
          {/* Admin Login Button */}
          <button
            onClick={() => navigate('/admin/login')}
            className="group relative flex-1 overflow-hidden rounded-2xl bg-slate-900/60 backdrop-blur-md border border-amber-500/20 px-8 py-5 transition-all hover:bg-slate-900 hover:border-amber-500/50 hover:shadow-[0_0_30px_rgba(245,158,11,0.15)] flex items-center justify-center gap-4"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-amber-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="w-12 h-12 rounded-full bg-amber-500/10 flex items-center justify-center border border-amber-500/20 group-hover:scale-110 transition-transform">
              <Shield className="w-6 h-6 text-amber-400" />
            </div>
            <div className="text-left">
              <span className="block text-sm text-amber-500/80 font-bold tracking-widest uppercase mb-1">Secure Access</span>
              <span className="block text-xl text-slate-100 font-medium">Login as Admin</span>
            </div>
          </button>

          {/* Employee Login Button */}
          <button
            onClick={() => navigate('/employee')}
            className="group relative flex-1 overflow-hidden rounded-2xl bg-slate-900/60 backdrop-blur-md border border-blue-500/20 px-8 py-5 transition-all hover:bg-slate-900 hover:border-blue-500/50 hover:shadow-[0_0_30px_rgba(59,130,246,0.15)] flex items-center justify-center gap-4"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="w-12 h-12 rounded-full bg-blue-500/10 flex items-center justify-center border border-blue-500/20 group-hover:scale-110 transition-transform">
              <Users className="w-6 h-6 text-blue-400" />
            </div>
            <div className="text-left">
              <span className="block text-sm text-blue-500/80 font-bold tracking-widest uppercase mb-1">Staff Portal</span>
              <span className="block text-xl text-slate-100 font-medium">Login as Employee</span>
            </div>
          </button>
        </motion.div>

      </div>

      {/* Footer */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1, delay: 1 }}
        className="absolute bottom-8 left-0 right-0 text-center z-10"
      >
        <p className="text-xs text-slate-600 tracking-widest uppercase">
          © 2026 THE RIDERS MENS WEAR · Premium Enterprise POS
        </p>
      </motion.div>
    </div>
  );
};
