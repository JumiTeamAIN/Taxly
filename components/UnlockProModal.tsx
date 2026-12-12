
import React, { useState, useEffect } from 'react';
import { X, Zap, Camera, Sparkles, CreditCard, ShieldCheck, Mail, Lock, LogIn, AlertCircle, ChevronLeft, Loader2, CheckCircle, RefreshCw, Check, Files, FileSignature } from 'lucide-react';
import { authenticateWithEmail, checkProStatus } from '../services/authService';
import { User as users } from 'firebase/auth';

interface UnlockProModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialView?: 'stripe' | 'login';
  isPro?: boolean;
  user: users | null;
}

const UnlockProModal: React.FC<UnlockProModalProps> = ({ isOpen, onClose, initialView = 'stripe', isPro, user }) => {
  const [view, setView] = useState<'stripe' | 'login'>(initialView);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isVerified, setIsVerified] = useState(false);
  const [showRefresh, setShowRefresh] = useState(false);

  useEffect(() => {
    if (isOpen && isPro) {
      onClose();
    }
  }, [isOpen, isPro, onClose]);

  useEffect(() => {
    if (isOpen) {
      setView(initialView);
      setError(null);
      setEmail('');
      setPassword('');
      setIsVerified(false);
      setShowRefresh(false);
    }
  }, [isOpen, initialView]);

  if (!isOpen || isPro) return null;

  const STRIPE_BASE_URL = "https://buy.stripe.com/8x214mh1pglpbV56uH8k803";

  // Auth-First Construction: Injects the user UID so Stripe knows who is paying.
  const getCheckoutUrl = () => {
    if (!user) return null;
    const url = new URL(STRIPE_BASE_URL);
    url.searchParams.append('client_reference_id', user.uid);
    if (user.email) {
      url.searchParams.append('prefilled_email', user.email);
    }
    return url.toString();
  };

  const handleUpgradeClick = (e: React.MouseEvent) => {
    if (!user || user.isAnonymous) {
      e.preventDefault();
      setView('login');
      return;
    }
    // If user is authenticated, the standard <a> href will trigger.
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsProcessing(true);
    setShowRefresh(false);

    try {
      const loggedUser = await authenticateWithEmail(email, password);
      
      if (loggedUser) {
        try {
          const pro = await checkProStatus(loggedUser);
          if (pro) {
            setIsVerified(true);
            setTimeout(() => onClose(), 800);
          } else {
            // Once logged in, show the Stripe pricing view
            setView('stripe');
          }
        } catch (statusError: any) {
          if (statusError.message?.includes('permissions') || statusError.code === 'permission-denied') {
            setShowRefresh(true);
            setError("Connection sync pending. Please refresh your session.");
          } else {
            setView('stripe');
          }
        }
      }
    } catch (err: any) {
      setError(err.message || "Login failed. Check your details.");
    } finally {
      setIsProcessing(false);
    }
  };

  const proBenefits = [
    { 
      title: 'Smart Vision Scanning', 
      desc: 'Upload or paste paystubs & tax forms instantly.',
      icon: <Camera size={14} /> 
    },
    { 
      title: 'Batch Processing', 
      desc: 'Analyze up to 5 documents at once (W-2s, 1099s).',
      icon: <Files size={14} /> 
    },
    { 
      title: 'Live Expert Voice', 
      desc: 'Real-time, human-like tax conversations.',
      icon: <Zap size={14} /> 
    },
    { 
      title: 'Auto-Filled W-4', 
      desc: 'Generate a ready-to-sign PDF for your employer.',
      icon: <FileSignature size={14} /> 
    }
  ];

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden relative border border-slate-100 animate-in zoom-in-95 duration-300">
        <button onClick={onClose} className="absolute top-6 right-6 p-2 text-slate-400 hover:bg-slate-50 rounded-full transition-all z-10">
          <X size={24} />
        </button>

        {isVerified ? (
          <div className="p-12 text-center space-y-6 animate-in zoom-in duration-300">
            <div className="relative">
              <div className="absolute inset-0 bg-emerald-500 rounded-full animate-ping opacity-20"></div>
              <div className="w-20 h-20 bg-emerald-600 text-white rounded-full flex items-center justify-center mx-auto relative z-10">
                <CheckCircle size={40} />
              </div>
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-black text-slate-900">Success!</h2>
              <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Your session is now active.</p>
            </div>
          </div>
        ) : view === 'stripe' ? (
          <div className="animate-in slide-in-from-right-4 duration-300">
            <div className="bg-emerald-600 p-10 text-center text-white">
              <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-4 backdrop-blur-md">
                <Sparkles size={32} className="text-white" />
              </div>
              <h2 className="text-2xl font-black italic uppercase tracking-tight">Stop Overpaying Taxes</h2>
              <p className="text-emerald-50 text-sm mt-2 opacity-90 font-medium">Professional toolset for multi-job earners.</p>
            </div>

            <div className="p-8 space-y-6">
              <div className="space-y-3">
                {proBenefits.map((benefit, i) => (
                  <div key={i} className="flex items-center gap-4 p-4 rounded-3xl bg-slate-50 border border-slate-100 group hover:border-emerald-200 transition-colors">
                    <div className="shrink-0 w-8 h-8 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Check size={16} strokeWidth={3} />
                    </div>
                    <div className="flex-1">
                      <h4 className="text-xs font-black text-slate-900 leading-none">{benefit.title}</h4>
                      <p className="text-[10px] font-bold text-slate-400 mt-1.5 leading-tight">{benefit.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              {error && (
                <div className="p-4 bg-amber-50 border border-amber-100 rounded-2xl flex flex-col gap-2 text-amber-700 text-[10px] font-black uppercase tracking-tight">
                  <div className="flex items-center gap-2">
                    <AlertCircle size={16} />
                    {error}
                  </div>
                  {showRefresh && (
                    <button onClick={() => window.location.reload()} className="flex items-center gap-2 bg-amber-600 text-white px-3 py-2 rounded-lg mt-1 hover:bg-amber-700 transition-all self-start">
                      <RefreshCw size={12} /> Refresh Connection
                    </button>
                  )}
                </div>
              )}

              <div className="space-y-4">
                <div className="text-center">
                  <span className="inline-block px-4 py-1.5 bg-slate-50 border border-slate-100 rounded-full text-[9px] font-black text-slate-500 uppercase tracking-widest">
                    ONE-TIME PAYMENT • NO AUTO-RENEWAL • FOR EDUCATIONAL PURPOSES ONLY • NOT TAX ADVICE
                  </span>
                </div>

                <a
                  href={getCheckoutUrl() || '#'}
                  onClick={handleUpgradeClick}
                  className="w-full py-5 bg-slate-900 text-white rounded-[1.5rem] font-black flex items-center justify-center gap-3 hover:bg-slate-800 transition-all active:scale-95 shadow-xl shadow-slate-900/20 group"
                >
                  <CreditCard size={20} className="group-hover:rotate-12 transition-transform" />
                  {!user || user.isAnonymous ? "Sign In to Upgrade" : "Get 1-Year Beta Pass — $19.99"}
                </a>
                
                <div className="text-center">
                  <button 
                    onClick={() => setView('login')}
                    className="text-xs font-black text-slate-400 uppercase tracking-widest hover:text-emerald-600 transition-colors py-2"
                  >
                    Already have an account? <span className="underline underline-offset-4 decoration-slate-200">Sign In</span>
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-50">
                 <p className="text-[9px] text-center text-slate-400 font-bold uppercase tracking-widest flex items-center justify-center gap-2">
                  <ShieldCheck size={12} className="text-emerald-500" /> Powered by Stripe Security
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-8 space-y-6 animate-in slide-in-from-left-4 duration-300">
            <button 
              onClick={() => setView('stripe')}
              className="flex items-center gap-2 text-slate-400 hover:text-slate-900 transition-colors"
            >
              <ChevronLeft size={20} />
              <span className="text-xs font-black uppercase tracking-widest">Back to Upgrade</span>
            </button>

            <div className="space-y-2 text-center">
              <h2 className="text-2xl font-black text-slate-900 tracking-tight">Welcome Back</h2>
              <p className="text-sm font-bold text-slate-400">Sign in to access your Pro features.</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input 
                    type="email" 
                    placeholder="Email Address" 
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 pl-12 pr-6 text-sm focus:outline-none focus:border-emerald-500 transition-all text-slate-900"
                    autoFocus
                    required
                  />
                </div>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input 
                    type="password" 
                    placeholder="Password" 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 pl-12 pr-6 text-sm focus:outline-none focus:border-emerald-500 transition-all text-slate-900"
                    required
                  />
                </div>
              </div>

              {error && (
                <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl flex flex-col gap-2 text-rose-600 text-xs font-bold">
                  <div className="flex items-center gap-2">
                    <AlertCircle size={16} />
                    {error}
                  </div>
                  {showRefresh && (
                    <button onClick={() => window.location.reload()} className="flex items-center gap-2 bg-rose-600 text-white px-3 py-2 rounded-lg mt-1 hover:bg-amber-700 transition-all self-start">
                      <RefreshCw size={12} /> Force Re-sync
                    </button>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={isProcessing}
                className="w-full py-5 bg-emerald-600 text-white rounded-[1.5rem] font-black flex items-center justify-center gap-3 shadow-xl disabled:opacity-50"
              >
                {isProcessing ? <Loader2 size={20} className="animate-spin" /> : <><LogIn size={20} /> Access Pro Account</>}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

export default UnlockProModal;