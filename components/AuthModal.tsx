import React, { useState, useEffect } from 'react';
import { X, ShieldCheck, Crown, Zap, Camera, Sparkles, LogIn, CreditCard, Mail, Lock, ChevronLeft, AlertCircle, ShoppingCart } from 'lucide-react';
import { loginWithGoogle, authenticateWithEmail, redirectToStripe } from '../services/authService';
import { grantCredits } from '../services/usageService';
import { User as users } from 'firebase/auth';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthSuccess: (user: users) => void;
  user: users | null;
  mode?: 'auth' | 'refill';
}

type AuthView = 'options' | 'email' | 'pricing';

const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, onAuthSuccess, user, mode = 'auth' }) => {
  const [view, setView] = useState<AuthView>(mode === 'refill' ? 'pricing' : 'options');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setView(mode === 'refill' ? 'pricing' : 'options');
    }
  }, [isOpen, mode]);

  if (!isOpen) return null;

  const handleGoogleLogin = async () => {
    setIsSubmitting(true);
    setError(null);
    const loggedInUser = await loginWithGoogle();
    setIsSubmitting(false);
    if (loggedInUser) {
      onAuthSuccess(loggedInUser);
      redirectToStripe(loggedInUser.email || undefined);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const loggedInUser = await authenticateWithEmail(email, password);
      setIsSubmitting(false);
      if (loggedInUser) {
        onAuthSuccess(loggedInUser);
        redirectToStripe(loggedInUser.email || undefined);
      }
    } catch (err: any) {
      setIsSubmitting(false);
      setError(err.message || "Authentication failed.");
    }
  };

  const handleUpgradeRedirect = () => {
    if (user) {
      redirectToStripe(user.email || undefined);
    } else {
      handleGoogleLogin();
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-300">
      <div className="bg-white w-full max-w-md rounded-[3rem] shadow-2xl relative border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        <div className="h-24 shrink-0 bg-gradient-to-r from-emerald-600 to-emerald-800 relative">
          <button 
            onClick={onClose} 
            className="absolute top-6 right-6 p-2 bg-white/10 hover:bg-white/20 text-white rounded-full transition-colors"
          >
            <X size={20} />
          </button>
          <div className="absolute -bottom-10 left-8">
            <div className="w-20 h-20 bg-white rounded-3xl shadow-xl flex items-center justify-center border border-slate-50">
              {mode === 'refill' ? <ShoppingCart className="text-emerald-600" size={40} /> : <Crown className="text-emerald-600" size={40} />}
            </div>
          </div>
        </div>

        <div className="p-8 pt-14 space-y-6 overflow-y-auto">
          {view === 'options' ? (
            <>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-2xl font-black text-slate-900 tracking-tight">Unlock Taxly Pro</h2>
                  <span className="px-2 py-0.5 bg-amber-100 text-amber-700 text-[9px] font-black uppercase rounded-md tracking-widest">Premium</span>
                </div>
                <p className="text-sm font-bold text-slate-400">Advanced AI features for complex tax scenarios.</p>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {[
                  { icon: <Zap className="text-amber-500" size={16} />, title: 'Live Voice Assistance', desc: '1 Credit per session' },
                  { icon: <Camera className="text-emerald-500" size={16} />, title: 'Pro Vision Scanning', desc: '1 Credit per document' },
                ].map((f, i) => (
                  <div key={i} className="flex items-start gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <div className="p-2 bg-white rounded-xl shadow-sm border border-slate-100">{f.icon}</div>
                    <div>
                      <h4 className="text-xs font-black text-slate-900 mb-0.5">{f.title}</h4>
                      <p className="text-[10px] font-bold text-slate-400">{f.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3 pt-2">
                {(!user || user.isAnonymous) ? (
                  <>
                    <button
                      onClick={handleGoogleLogin}
                      disabled={isSubmitting}
                      className="w-full py-4.5 bg-slate-900 text-white rounded-2xl font-black flex items-center justify-center gap-3 hover:bg-slate-800 active:scale-[0.98] transition-all shadow-xl shadow-slate-900/10"
                    >
                      {isSubmitting ? (
                         <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <><LogIn size={18} /> Sign in with Google</>
                      )}
                    </button>
                    <button 
                      onClick={() => setView('email')}
                      className="w-full text-[11px] font-black text-slate-400 uppercase tracking-widest text-center hover:text-emerald-600 transition-colors py-2"
                    >
                      More sign-in options
                    </button>
                  </>
                ) : (
                  <button
                    onClick={handleUpgradeRedirect}
                    className="w-full py-5 bg-emerald-600 text-white rounded-2xl font-black flex items-center justify-center gap-3 hover:bg-emerald-700 active:scale-[0.98] transition-all shadow-xl shadow-emerald-600/30"
                  >
                    <CreditCard size={20} /> Upgrade via Stripe
                  </button>
                )}
              </div>
            </>
          ) : view === 'email' ? (
            <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
              <button onClick={() => setView('options')} className="flex items-center gap-2 text-slate-400 hover:text-slate-900 transition-colors">
                <ChevronLeft size={20} />
                <span className="text-xs font-black uppercase tracking-widest">Back</span>
              </button>
              <form onSubmit={handleEmailAuth} className="space-y-4">
                <input 
                  type="email" required placeholder="Email Address" 
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 px-6 text-sm focus:outline-none focus:border-emerald-500"
                  value={email} onChange={(e) => setEmail(e.target.value)}
                />
                <input 
                  type="password" required placeholder="Password" 
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 px-6 text-sm focus:outline-none focus:border-emerald-500"
                  value={password} onChange={(e) => setPassword(e.target.value)}
                />
                <button type="submit" disabled={isSubmitting} className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-black">
                   {isSubmitting ? "Processing..." : (isRegistering ? "Sign Up" : "Sign In")}
                </button>
              </form>
              <button onClick={() => setIsRegistering(!isRegistering)} className="w-full text-xs font-bold text-slate-400 text-center">
                {isRegistering ? "Already have an account? Sign in" : "Don't have an account? Sign up"}
              </button>
            </div>
          ) : (
            <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
               <div className="space-y-2">
                <h2 className="text-2xl font-black text-slate-900 tracking-tight">Refill Credits</h2>
                <p className="text-sm font-bold text-slate-400 italic">Fast document analysis.</p>
              </div>

              <div className="space-y-3">
                {[
                  { id: 'taxly_10', credits: 10, price: '$4.99', popular: false },
                  { id: 'taxly_50', credits: 50, price: '$19.99', popular: true }
                ].map((plan) => (
                  <button
                    key={plan.id}
                    onClick={handleUpgradeRedirect}
                    className={`w-full p-6 rounded-3xl border-2 flex items-center justify-between transition-all active:scale-[0.98] ${
                      plan.popular ? 'border-emerald-500 bg-emerald-50/50' : 'border-slate-100 bg-white hover:border-slate-200'
                    }`}
                  >
                    <div className="text-left">
                      <div className="flex items-center gap-2">
                        <span className="text-xl font-black text-slate-900">{plan.credits} Credits</span>
                        {plan.popular && <span className="px-2 py-0.5 bg-emerald-600 text-white text-[8px] font-black uppercase rounded-full tracking-widest">Popular</span>}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-lg font-black text-emerald-600">{plan.price}</span>
                    </div>
                  </button>
                ))}
              </div>

              <p className="text-[10px] text-center text-slate-400 font-bold uppercase tracking-widest">
                Redirecting to Secure Payment Portal
              </p>
            </div>
          )}

          <div className="pt-4 flex items-center justify-center gap-3 border-t border-slate-50">
            <ShieldCheck size={16} className="text-emerald-500" />
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-tighter">Powered by Stripe</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthModal;