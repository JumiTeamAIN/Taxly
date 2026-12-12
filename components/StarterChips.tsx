
import React from 'react';
import { Sparkles } from 'lucide-react';

interface StarterChipsProps {
  chips: string[];
  onChipClick: (text: string) => void;
}

const StarterChips: React.FC<StarterChipsProps> = ({ chips, onChipClick }) => {
  return (
    <div className="flex gap-2 overflow-x-auto pb-3 px-1 scrollbar-hide no-scrollbar">
      {chips.map((chip, index) => (
        <button
          key={index}
          onClick={() => onChipClick(chip)}
          className="flex-shrink-0 flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-full text-xs font-semibold text-slate-700 hover:border-emerald-500 hover:text-emerald-700 hover:bg-emerald-50 transition-all active:scale-95 shadow-sm"
        >
          <Sparkles size={12} className="text-emerald-500" />
          {chip}
        </button>
      ))}
    </div>
  );
};

export default StarterChips;
