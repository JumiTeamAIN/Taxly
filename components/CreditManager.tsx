
import React from 'react';
import { Zap, PlusCircle } from 'lucide-react';

interface CreditManagerProps {
  credits: number;
  onRefill: () => void;
  isPro: boolean;
}

const CreditManager: React.FC<CreditManagerProps> = ({ credits, onRefill, isPro }) => {
  if (!isPro) return null;

  return (
    <div className="flex items-center gap-2 bg-slate-900 rounded-full pl-3 pr-1 py-1 border border-white/10 shadow-lg animate-in fade-in zoom-in duration-500">
      <div className="flex items-center gap-1.5">
        <Zap size={13} className={credits > 0 ? "text-amber-400 fill-amber-400" : "text-slate-500"} />
        <span className="text-[10px] font-black text-white uppercase tracking-tighter tabular-nums">
          {credits} <span className="text-slate-500 ml-0.5 font-bold">Credits</span>
        </span>
      </div>
      <button 
        onClick={onRefill}
        className="p-1 text-emerald-400 hover:text-emerald-300 transition-all active:scale-90"
        title="Refill Credits"
      >
        <PlusCircle size={18} />
      </button>
    </div>
  );
};

export default CreditManager;
