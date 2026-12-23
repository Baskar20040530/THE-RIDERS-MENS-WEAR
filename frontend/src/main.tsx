import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { Toaster } from 'react-hot-toast';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
    <Toaster 
      position="top-right" 
      toastOptions={{ 
        className: 'bg-slate-900 text-slate-100 border border-slate-800',
        style: { background: '#0f172a', color: '#f1f5f9', border: '1px solid #1e293b' }
      }} 
    />
  </React.StrictMode>
);
