import React from 'react';
import { useAuth } from '../context/AuthContext';
import { Dashboard } from '../pages/Dashboard';
import { POSBilling } from '../pages/POSBilling';

export const DashboardRouter: React.FC = () => {
  const { user } = useAuth();
  
  if (user?.role === 'ROLE_MANAGER') {
    return <Dashboard />;
  }
  
  if (user?.role === 'ROLE_CASHIER') {
    return <POSBilling />;
  }

  // Fallback if somehow someone else gets here
  return <Dashboard />;
};
