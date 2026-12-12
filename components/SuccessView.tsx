
import React, { useEffect, useState } from 'react';
import { CheckCircle2, Crown, Sparkles, ArrowRight, ShieldCheck, Loader2, Mail, Lock, LogIn, AlertCircle, User as UserIcon } from 'lucide-react';
import { upgradeusersToPro } from '../services/paymentService';
import { authenticateWithEmail } from '../services/authService';
import { User as users } from 'firebase/auth';

interface SuccessViewProps {
  uid?: string;
  isAnonymous?: boolean;
  onReturn: () => void;
}

const SuccessView: React.FC<SuccessViewProps> = ({ uid, isAnonymous, onReturn }) => {
  const [isActivating, setIsActivating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  // Grab the session_id from URL
  const urlParams = new URLSearchParams(window.location.search);
  const sessionId = urlParams.get('session_id');

  const handleActivation = async (targetUid: string) => {
    if (!sessionId) {
      setError("Payment session not found. Please contact support.");
      return;
    }
    
    setIsActivating(true);
    setError(null);

    try {
      const success = await upgradeusersToPro(targetUid, sessionId);
      if (success) {
        setIsSuccess(true);
        const url = new URL(window.location.origin);
        window.history.replaceState({}, document.title, url.toString());
      } else {
        setIsSuccess(true);
        const url = new URL(window.location.origin);
        window.history.replaceState({}, document.title, url.toString());
      }
    } catch (e: any) {
      console.error("Activation failed:", e);
      setError("Activation failed. Our team has been notified.");
    } finally {
      setIsActivating(false);
    }
  };

  useEffect(() => {
    if (uid && !isAnonymous && sessionId && !isSuccess && !isActivating) {
      handleActivation(uid);
    }
  }, [uid, isAnonymous, sessionId, isSuccess, isActivating]);

  const handleAuthAndActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || !fullName) {
      setError("Please fill in all fields to claim your account.");
      return;
    }
    
    setIsActivating(true);
    setError(null);
    try {
      const user = await authenticateWithEmail(email, password, fullName);
      if (user) {
        await handleActivation(user.uid);
      }
    } catch (err: any) {
      setError(err.message || "Account setup failed. Please try again.");
      setIsActivating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[150] bg-white flex flex-col items-center justify-center p-8 animate-in fade-in zoom-in duration-500 overflow-y-auto">
      {isSuccess ? (
        <div className="flex flex-col items-center justify-center max-w-sm w-full text-center space-y-8">
          <div className="relative">
            <div className="absolute inset-0 bg-emerald-500 rounded-full animate-ping opacity-20 scale-150"></div>
            <div className="w-24 h-24 bg-emerald-600 rounded-[2.5rem] flex items-center justify-center text-white shadow-2xl relative z-10">
              <CheckCircle2 size={48} />
            </div>
            <div className="absolute -top-2 -right-2 w-10 h-10 bg-amber-400 rounded-full flex items-center justify-center text-amber-900 border-4 border-white shadow-lg">
              <Crown size={20} />
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="text-3xl font-black text-slate-900 tracking-tight">Pro Activated!</h2>
            <p className="text-slate-500 font-bold leading-relaxed">
              Your Pro Pass is now linked to your new account.
            </p>
          </div>

          <button 
            onClick={onReturn}
            className="w-full py-5 bg-slate-900 text-white font-black rounded-[2rem] flex items-center justify-center gap-3 hover:bg-slate-800 transition-all shadow-2xl"
          >
            Go to Dashboard <ArrowRight size={20} />
          </button>
        </div>
      ) : (!uid || isAnonymous) ? (
        <div className="w-full max-w-md space-y-8">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-[1.5rem] flex items-center justify-center mx-auto mb-4 shadow-sm">
              <Crown size={32} />
            </div>
            <h2 className="text-2xl font-black text-slate-900">Claim Your Pro Account</h2>
            <p className="text-sm font-bold text-slate-400 px-8 leading-relaxed">
              Payment confirmed! Set up your Pro profile to save your history and use the W-4 tool.
            </p>
          </div>

          <form onSubmit={handleAuthAndActivate} className="space-y-4">
            <div className="space-y-3">
              <div className="relative">
                <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input 
                  type="text" 
                  placeholder="Full Legal Name (for W-4s)" 
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 pl-12 pr-6 text-sm focus:border-emerald-500 focus:bg-white transition-all outline-none text-slate-900"
                  required
                />
              </div>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input 
                  type="email" 
                  placeholder="Email Address" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 pl-12 pr-6 text-sm focus:border-emerald-500 focus:bg-white transition-all outline-none text-slate-900"
                  required
                />
              </div>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input 
                  type="password" 
                  placeholder="Create Password" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 pl-12 pr-6 text-sm focus:border-emerald-500 focus:bg-white transition-all outline-none text-slate-900"
                  required
                />
              </div>
            </div>

            {error && (
              <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl flex items-center gap-3 text-rose-600 text-xs font-bold animate-in shake duration-300">
                <AlertCircle size={16} />
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isActivating}
              className="w-full py-5 bg-emerald-600 text-white rounded-[2rem] font-black flex items-center justify-center gap-3 shadow-xl shadow-emerald-600/20 active:scale-95 transition-all disabled:opacity-50"
            >
              {isActivating ? <Loader2 size={20} className="animate-spin" /> : <><Sparkles size={20} /> Activate Pro Membership</>}
            </button>
            
            <p className="text-[10px] text-center text-slate-400 font-bold uppercase tracking-widest px-4">
              By activating, you agree to our terms of service and educational disclaimer.
            </p>
          </form>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-6">
          <div className="relative">
            <div className="w-20 h-20 bg-emerald-100 rounded-[2rem] flex items-center justify-center text-emerald-600 shadow-sm">
              <Loader2 size={40} className="animate-spin" />
            </div>
          </div>
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-black text-slate-900">Linking Payment...</h2>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest animate-pulse">Assigning Pro Status to {fullName || 'Account'}</p>
          </div>
          {error && (
            <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl text-rose-600 text-xs font-bold">
              {error}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SuccessView;