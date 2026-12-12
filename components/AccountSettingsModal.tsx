
import React, { useState } from 'react';
import { X, Calendar, ShieldCheck, Crown, AlertTriangle, Loader2, RotateCcw, Clock, ShieldAlert, Infinity, LogOut } from 'lucide-react';
import { toggleSubscriptionCancellation } from '../services/usageService';
import { logout } from '../services/authService';

interface AccountSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  proData: {
    expiresAt?: string;
    cancelAtPeriodEnd?: boolean;
    isPro: boolean;
  };
}

const AccountSettingsModal: React.FC<AccountSettingsModalProps> = ({ isOpen, onClose, user, proData }) => {
  const [isUpdating, setIsUpdating] = useState(false);

  if (!isOpen) return null;

  // Robust Date Calculation
  const getDaysRemaining = () => {
    if (!proData.isPro) return 0;
    
    // If we have an explicit expiration date
    if (proData.expiresAt) {
      const expirationDate = new Date(proData.expiresAt);
      const now = new Date();
      const diffTime = expirationDate.getTime() - now.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      // Ensure we don't show 0 if it's technically still active today
      return Math.max(1, diffDays);
    }
    
    // Fallback for Pro users without an explicit date (Legacy or Beta Pass defaults)
    // We show 365 as the full term for the Beta Pass
    return 365;
  };

  const daysRemaining = getDaysRemaining();
  const hasExpiryDate = !!proData.expiresAt;
  const formattedDate = proData.expiresAt ? new Date(proData.expiresAt).toLocaleDateString() : 'Active Session';

  const handleToggleCancel = async () => {
    if (!user) return;
    setIsUpdating(true);
    const targetState = !proData.cancelAtPeriodEnd;
    await toggleSubscriptionCancellation(user.uid, targetState);
    setIsUpdating(false);
  };

  const handleLogout = async () => {
    await logout();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-300">
      <div className="bg-white w-full max-w-sm rounded-[2.5rem] shadow-2xl relative border border-slate-100 overflow-hidden flex flex-col animate-in zoom-in-95 duration-300">
        <div className="p-8 pb-4 flex justify-between items-center">
          <h2 className="text-xl font-black text-slate-900 tracking-tight">Account Settings</h2>
          <button onClick={onClose} className="p-2 text-slate-400 hover:bg-slate-50 rounded-full transition-all"><X size={20} /></button>
        </div>

        <div className="px-8 pb-8 space-y-6">
          {/* User Profile Info */}
          <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-3xl border border-slate-100">
            <div className="w-12 h-12 bg-emerald-600 rounded-2xl flex items-center justify-center text-white text-lg font-black uppercase shadow-sm">
              {user?.displayName?.charAt(0) || user?.email?.charAt(0) || 'U'}
            </div>
            <div className="flex-1 overflow-hidden">
              <p className="text-sm font-black text-slate-900 truncate">{user?.displayName || 'Taxly User'}</p>
              <p className="text-[10px] font-bold text-slate-400 truncate">{user?.email}</p>
            </div>
          </div>

          {/* Subscription Card */}
          <div className="space-y-3">
            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Plan Management</h3>
            
            {proData.isPro ? (
              <div className="relative overflow-hidden p-6 rounded-[2rem] bg-slate-900 text-white shadow-xl group">
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-110 transition-transform">
                  <Crown size={64} />
                </div>
                
                <div className="relative z-10 space-y-4">
                  <div className="flex items-center gap-2">
                    <div className="px-2 py-0.5 bg-amber-400 text-amber-900 text-[8px] font-black rounded uppercase tracking-tighter">Pro Beta Pass</div>
                    {proData.cancelAtPeriodEnd && (
                       <div className="px-2 py-0.5 bg-rose-500 text-white text-[8px] font-black rounded uppercase tracking-tighter">Cancelling</div>
                    )}
                  </div>

                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-black tabular-nums">{daysRemaining}</span>
                    <span className="text-xs font-bold text-slate-400 uppercase">days left</span>
                  </div>

                  <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400">
                    <Calendar size={12} />
                    <span>{hasExpiryDate ? `Valid until ${formattedDate}` : '365-day access active'}</span>
                  </div>

                  <div className="pt-2 border-t border-white/10">
                    {proData.cancelAtPeriodEnd ? (
                      <div className="space-y-3">
                        <p className="text-[10px] leading-relaxed text-amber-200 font-medium">
                          Renewal is off. You will lose Pro access once the timer reaches zero.
                        </p>
                        <button 
                          onClick={handleToggleCancel}
                          disabled={isUpdating}
                          className="w-full py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 active:scale-95"
                        >
                          {isUpdating ? <Loader2 size={12} className="animate-spin" /> : <><RotateCcw size={12} /> Resume Renewal</>}
                        </button>
                      </div>
                    ) : (
                      <button 
                        onClick={handleToggleCancel}
                        disabled={isUpdating}
                        className="w-full py-3 bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 active:scale-95"
                      >
                        {isUpdating ? <Loader2 size={12} className="animate-spin" /> : 'Cancel Pass Renewal'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-8 rounded-[2rem] bg-slate-50 border border-dashed border-slate-200 text-center space-y-4">
                <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center mx-auto text-slate-300 border border-slate-100 shadow-sm">
                  <ShieldAlert size={24} />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-black text-slate-900">Standard Tier</p>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Limited access active</p>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-4">
             <button 
                onClick={handleLogout}
                className="w-full py-4 border border-slate-200 text-slate-500 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-100 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 active:scale-95 shadow-sm"
              >
                <LogOut size={16} /> Sign Out
              </button>

              <div className="pt-2 flex items-start gap-3 border-t border-slate-50 opacity-60">
                <ShieldCheck size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tight leading-normal">
                  Subscription status is synced with Stripe. Access remains active until the full term expires regardless of cancellation.
                </p>
              </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AccountSettingsModal;
