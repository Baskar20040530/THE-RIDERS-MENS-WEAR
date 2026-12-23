import React, { useState, useEffect } from 'react';
import { Store, ShieldCheck, Printer, Save, RefreshCw, Database } from 'lucide-react';
import { motion } from 'framer-motion';

export const Settings: React.FC = () => {
  const [settings, setSettings] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  
  // States mapping keys
  const [shopName, setShopName] = useState('THE RIDERS MENS WEAR');
  const [shopAddress, setShopAddress] = useState('NEAR BAJAJ SHOWROOM, VAIYAPAMALAI, RASIPURAM - THITUCHENGODU MAIN ROAD');
  const [shopPhone, setShopPhone] = useState('9942443037');
  const [ownerPhone, setOwnerPhone] = useState('9942443037');
  const [shopEmail, setShopEmail] = useState('billing@theriders.com');
  const [shopGstin, setShopGstin] = useState('29ABCDE1234F1Z5');
  const [currencySymbol, setCurrencySymbol] = useState('₹');
  const [isSaved, setIsSaved] = useState(false);

  const fetchSettings = async () => {
    try {
      const res = await fetch('/api/settings', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('elite_token')}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSettings(data);
        
        // Find and set
        const nameSet = data.find((s: any) => s.settingKey === 'shop_name');
        if (nameSet) setShopName(nameSet.settingValue);
        const addrSet = data.find((s: any) => s.settingKey === 'shop_address');
        if (addrSet) setShopAddress(addrSet.settingValue);
        const phSet = data.find((s: any) => s.settingKey === 'shop_phone');
        if (phSet) setShopPhone(phSet.settingValue);
        const ownerPhSet = data.find((s: any) => s.settingKey === 'owner_phone_number');
        if (ownerPhSet) setOwnerPhone(ownerPhSet.settingValue);
        const emSet = data.find((s: any) => s.settingKey === 'shop_email');
        if (emSet) setShopEmail(emSet.settingValue);
        const gstSet = data.find((s: any) => s.settingKey === 'shop_gstin');
        if (gstSet) setShopGstin(gstSet.settingValue);
        const curSet = data.find((s: any) => s.settingKey === 'currency_symbol');
        if (curSet) setCurrencySymbol(curSet.settingValue);
      }
    } catch (e) {
      // offline default
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setIsSaved(false);

    const payload = [
      { settingKey: 'shop_name', settingValue: shopName },
      { settingKey: 'shop_address', settingValue: shopAddress },
      { settingKey: 'shop_phone', settingValue: shopPhone },
      { settingKey: 'owner_phone_number', settingValue: ownerPhone },
      { settingKey: 'shop_email', settingValue: shopEmail },
      { settingKey: 'shop_gstin', settingValue: shopGstin },
      { settingKey: 'currency_symbol', settingValue: currencySymbol },
    ];

    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('elite_token')}`
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        setIsSaved(true);
      } else {
        const errorText = await res.text();
        alert("Failed to save: " + res.status + " - " + errorText);
      }
    } catch (err: any) {
      alert("Network error: " + err.message);
      console.error(err);
    } finally {
      setLoading(false);
      setTimeout(() => setIsSaved(false), 3000);
    }
  };

  const handleBackupDb = async () => {
    try {
      const res = await fetch('/api/settings/backup', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('elite_token')}` }
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'elitewear-pos-backup.sql';
        document.body.appendChild(a);
        a.click();
        a.remove();
        alert("Database backup SQL script downloaded successfully!");
      }
    } catch (e) {
      alert("Error generating database backup file.");
    }
  };

  const handleRestoreDb = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!confirm("WARNING: Restoring the database will overwrite current tables and configurations. Are you sure you want to proceed?")) {
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/settings/restore', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('elite_token')}` },
        body: formData
      });
      if (res.ok) {
        alert("Database schema and tables restored successfully!");
        fetchSettings();
      } else {
        const txt = await res.text();
        alert("Failed to restore database: " + txt);
      }
    } catch (err) {
      alert("Network error executing database restoration");
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">System Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Configure receipt formatting, business identities and GSTIN rates.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Side: General Profile Settings */}
        <div className="lg:col-span-2 glass-card p-6 space-y-6">
          <h3 className="font-bold text-base flex items-center gap-2">
            <Store className="w-5 h-5 text-primary" /> General Shop Profile
          </h3>
          
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Shop Name</label>
                <input type="text" value={shopName} onChange={(e) => setShopName(e.target.value)} className="glass-input text-xs font-semibold" required />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">GSTIN Number</label>
                <input type="text" value={shopGstin} onChange={(e) => setShopGstin(e.target.value)} className="glass-input text-xs font-semibold" required />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Address Layout</label>
              <input type="text" value={shopAddress} onChange={(e) => setShopAddress(e.target.value)} className="glass-input text-xs font-semibold" required />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Contact Phone</label>
                <input type="text" value={shopPhone} onChange={(e) => setShopPhone(e.target.value)} className="glass-input text-xs font-semibold" required />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Owner Phone (Alerts)</label>
                <input type="text" value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} className="glass-input text-xs font-semibold" required />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Contact Email</label>
                <input type="email" value={shopEmail} onChange={(e) => setShopEmail(e.target.value)} className="glass-input text-xs font-semibold" required />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Currency Symbol</label>
                <input type="text" value={currencySymbol} onChange={(e) => setCurrencySymbol(e.target.value)} className="glass-input text-xs font-semibold" required />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button type="submit" disabled={loading} className="glass-btn-primary py-2 text-xs">
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save configurations
              </button>
              {isSaved && (
                <span className="text-xs text-success font-semibold flex items-center gap-1">
                  <ShieldCheck className="w-4 h-4" /> Profiles synchronized successfully.
                </span>
              )}
            </div>
          </form>
        </div>

        {/* Right Side: Print Config & DB Operations */}
        <div className="space-y-6">
          <div className="glass-card p-6 space-y-6">
            <h3 className="font-bold text-base flex items-center gap-2">
              <Printer className="w-5 h-5 text-accent" /> Receipt Template Layout
            </h3>
            <div className="space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800/80">
                <p className="font-semibold mb-1">Active Format: 80mm Thermal</p>
                <p className="text-[10px] text-slate-400">Compatible with Epson TM-T88, TVS RP3200, Star Micronics and major thermal units.</p>
              </div>
              
              <div className="space-y-1.5">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Paper Width</span>
                <p className="font-bold text-xs">80 Millimeters (Auto wrap)</p>
              </div>

              <div className="space-y-1.5">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Receipt Footer Exchange Rule</span>
                <p className="text-[10px] text-slate-400 italic">"Goods once sold can be exchanged within 7 days in brand-new condition with original tags."</p>
              </div>
            </div>
          </div>

          <div className="glass-card p-6 space-y-4">
            <h3 className="font-bold text-base flex items-center gap-2">
              <Database className="w-5 h-5 text-success" /> Database Operations
            </h3>
            <div className="space-y-4 text-xs">
              <p className="text-slate-450 dark:text-slate-400 text-[10px] leading-relaxed">
                Back up the entire store database schema, settings, and records. Restore from a previously generated backup.
              </p>
              
              <div className="flex flex-col gap-2 pt-2">
                <button 
                  onClick={handleBackupDb} 
                  className="w-full bg-primary hover:bg-blue-600 text-white font-bold py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-colors shadow text-xs"
                >
                  Download SQL Backup
                </button>
                
                <div className="border-t border-dashed border-slate-200 dark:border-slate-800 pt-3">
                  <input 
                    type="file" 
                    id="db-restore-file" 
                    accept=".sql" 
                    className="hidden" 
                    onChange={handleRestoreDb} 
                  />
                  <label 
                    htmlFor="db-restore-file" 
                    className="w-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-850 dark:text-slate-200 font-bold py-2.5 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer text-center block text-xs"
                  >
                    Upload & Restore SQL
                  </label>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
};
export default Settings;
