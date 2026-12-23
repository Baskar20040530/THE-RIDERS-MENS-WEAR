import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Users, ShoppingCart, Briefcase, ChevronRight } from 'lucide-react';

export const EmployeeSelect: React.FC = () => {
  const navigate = useNavigate();

  const roles = [
    {
      id: 'manager',
      title: 'Store Manager',
      icon: Briefcase,
      color: 'from-blue-500 to-indigo-600',
      shadow: 'shadow-blue-500/20',
      border: 'hover:border-blue-500/50',
      bgHover: 'hover:bg-blue-900/20'
    },
    {
      id: 'sales',
      title: 'Sales Executive',
      icon: Users,
      color: 'from-emerald-500 to-teal-600',
      shadow: 'shadow-emerald-500/20',
      border: 'hover:border-emerald-500/50',
      bgHover: 'hover:bg-emerald-900/20'
    },
    {
      id: 'cashier',
      title: 'Cashier',
      icon: ShoppingCart,
      color: 'from-purple-500 to-fuchsia-600',
      shadow: 'shadow-purple-500/20',
      border: 'hover:border-purple-500/50',
      bgHover: 'hover:bg-purple-900/20'
    }
  ];

  const handleSelectRole = (roleTitle: string) => {
    navigate('/employee/login', { state: { role: roleTitle } });
  };

  return (
    <div className="min-h-screen w-full bg-slate-950 flex flex-col font-sans relative overflow-hidden">
      
      {/* Background Ornaments */}
      <div className="absolute top-[20%] left-[-10%] w-[50%] h-[50%] bg-blue-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] bg-indigo-600/10 rounded-full blur-[150px] pointer-events-none" />

      {/* Top Bar */}
      <div className="w-full p-6 flex justify-between items-center relative z-10">
        <button onClick={() => navigate('/')} className="text-slate-400 hover:text-blue-400 text-sm tracking-widest uppercase font-bold transition-colors">
          ← Back to Home
        </button>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center relative z-10 px-4 pb-20">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <h2 className="text-3xl md:text-4xl font-semibold text-slate-100 tracking-wide mb-3">Choose Your Role</h2>
          <p className="text-slate-400 font-light">Select your employee position to continue to the portal</p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-5xl mx-auto">
          {roles.map((role, index) => {
            const Icon = role.icon;
            return (
              <motion.button
                key={role.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                onClick={() => handleSelectRole(role.title)}
                className={`group relative bg-slate-900/60 backdrop-blur-xl border border-slate-800 rounded-3xl p-8 flex flex-col items-center text-center transition-all duration-300 ${role.border} ${role.bgHover} hover:-translate-y-2`}
              >
                <div className={`w-20 h-20 rounded-2xl bg-gradient-to-br ${role.color} flex items-center justify-center mb-6 shadow-lg ${role.shadow} group-hover:scale-110 transition-transform duration-300`}>
                  <Icon className="w-10 h-10 text-white" />
                </div>
                
                <h3 className="text-xl font-medium text-slate-100 mb-2">{role.title}</h3>
                
                <div className="mt-auto pt-6 flex items-center gap-2 text-sm text-slate-500 group-hover:text-slate-300 transition-colors">
                  Login <ChevronRight className="w-4 h-4" />
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
