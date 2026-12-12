
import React, { useState } from 'react';
import { TaxResults, usersTier } from '../types';
import { AlertCircle, CheckCircle2, Sparkles, Crown, ShieldCheck, Info, RefreshCw, ClipboardCheck, FileText, Download, Loader2, Heart } from 'lucide-react';
import { submitFeedback } from '../services/feedbackService';
import { generateW4PDF } from '../services/pdfService';
import { User as users } from 'firebase/auth';

interface ResultsViewProps {
  results: TaxResults;
  onRestart: () => void;
  tier: usersTier;
  onShowUpgrade: () => void;
  currentusers?: users | null;
  onShowReviews?: () => void;
}

const ResultsView: React.FC<ResultsViewProps> = ({ results, onRestart, tier, onShowUpgrade, currentusers, onShowReviews }) => {
  const [showInfo, setShowInfo] = useState(false);
  const [sessionRating, setSessionRating] = useState<number | null>(null);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const isOwed = results.estimatedBalance > 50;

  const confidenceColors = {
    low: 'bg-slate-100 text-slate-500',
    medium: 'bg-amber-100 text-amber-700',
    high: 'bg-emerald-100 text-emerald-700'
  };

  const handleSessionRating = async (score: number) => {
    setSessionRating(score);
    await submitFeedback({ sessionHelpfulness: score, results: results });
  };

  const handleDownloadW4 = async () => {
    setIsGeneratingPDF(true);
    const nameParts = (currentusers?.displayName || 'Taxly User').split(' ');
    const firstName = nameParts[0] || 'Taxly';
    const lastName = nameParts.slice(1).join(' ') || 'User';
    
    await generateW4PDF({ 
      fullName: `${firstName} ${lastName}`, 
      amount: results.recommendationPerPaycheck, 
      field: 'step4c' 
    });
    setIsGeneratingPDF(false);
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20 text-slate-900">
      {/* Main Summary Block */}
      <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-xl shadow-slate-200/50 overflow-hidden relative">
        <div className={`p-8 ${isOwed ? 'bg-amber-50/40' : 'bg-emerald-50/40'} border-b border-slate-100`}>
          <div className="flex items-center justify-between mb-6">
            <div className={`px-4 py-1.5 rounded-full text-[10px] font-black tracking-widest uppercase flex items-center gap-2 ${confidenceColors[results.confidence]}`}>
              <div className={`w-1.5 h-1.5 rounded-full ${results.confidence === 'high' ? 'bg-emerald-500' : results.confidence === 'medium' ? 'bg-amber-500' : 'bg-slate-400'}`} />
              {results.confidence} Confidence
            </div>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter">Beta Output</p>
          </div>

          <div className="flex items-start gap-4 mb-6">
            <div className={`w-14 h-14 rounded-2xl flex-shrink-0 flex items-center justify-center ${isOwed ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'}`}>
              {isOwed ? <AlertCircle size={32} /> : <CheckCircle2 size={32} />}
            </div>
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Planning Summary</p>
              <h2 className="text-2xl font-black text-slate-900 leading-tight">
                {isOwed ? "You may be under" : "You're likely on track"}
              </h2>
            </div>
          </div>

          <div className="bg-white/90 backdrop-blur-sm p-6 rounded-3xl border border-white shadow-sm">
            <p className="text-slate-600 text-lg leading-relaxed font-medium">
              We estimate you'll finish the year with 
              <span className={`font-black mx-1.5 ${isOwed ? 'text-amber-700' : 'text-emerald-700'}`}>
                ${Math.abs(Math.round(results.estimatedBalance)).toLocaleString()}
              </span> 
              {isOwed ? 'remaining to cover.' : 'as a potential refund.'}
            </p>
          </div>
        </div>

        <div className="p-8 space-y-8">
          {/* Why Section */}
          <div className="space-y-3">
            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
              <Info size={14} className="text-slate-300" /> The "Why"
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              When you have multiple jobs, each employer withholds taxes as if that's your entire income. Combined, you land in a higher bracket than either job realizes.
            </p>
          </div>

          {/* Action Section */}
          <div className={`p-6 rounded-[2rem] ${isOwed ? 'bg-slate-900 text-white' : 'bg-emerald-600 text-white'}`}>
            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] mb-3 flex items-center gap-2 opacity-80">
              <Sparkles size={14} /> Consider this
            </h3>
            <p className="text-sm leading-relaxed mb-4 font-medium text-inherit">
              {isOwed 
                ? `To stay balanced, you might consider withholding an extra $${results.recommendationPerPaycheck} per paycheck at your main job.`
                : "Your current withholding appears to cover your estimated tax bill. No major changes suggested right now!"}
            </p>
            {isOwed && (
              <div className="flex flex-col gap-3">
                <div className="flex items-start gap-3 p-3 bg-white/10 rounded-xl border border-white/10">
                  <ClipboardCheck size={16} className="text-emerald-400 mt-0.5" />
                  <p className="text-[11px] text-slate-200 font-medium leading-normal">
                    You can usually do this by adding that amount to <span className="text-white font-bold underline underline-offset-4 decoration-emerald-500/50">W-4 Step 4(c)</span>.
                  </p>
                </div>
                
                {tier === 'pro' && (
                  <button
                    onClick={handleDownloadW4}
                    disabled={isGeneratingPDF}
                    className="w-full py-3.5 bg-white text-slate-900 rounded-xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-emerald-50 transition-all active:scale-95"
                  >
                    {isGeneratingPDF ? <Loader2 size={14} className="animate-spin" /> : <><Download size={14} /> Download Filled W-4</>}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Post-Task Survey */}
          <div className="pt-6 border-t border-slate-100 flex flex-col items-center gap-4">
            {!sessionRating ? (
              <>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">On a scale of 1-5, how helpful was this session?</p>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((score) => (
                    <button
                      key={score}
                      onClick={() => handleSessionRating(score)}
                      className="w-10 h-10 bg-slate-50 hover:bg-emerald-50 hover:text-emerald-600 rounded-xl flex items-center justify-center font-black text-slate-400 transition-all active:scale-90 border border-transparent hover:border-emerald-200"
                      aria-label={`Rate ${score} out of 5 helpfulness`}
                    >
                      {score}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-center space-y-3 animate-in fade-in">
                <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">
                  Rating recorded—thanks for helping us improve!
                </p>
                <button 
                  onClick={onShowReviews}
                  className="px-6 py-2 bg-rose-50 text-rose-600 rounded-full text-[10px] font-black uppercase tracking-widest flex items-center gap-2 mx-auto hover:bg-rose-100 transition-colors"
                >
                  <Heart size={12} className="fill-rose-600" /> Share a public review?
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="px-4 space-y-4">
        {tier === 'free' && (
          <button 
            onClick={onShowUpgrade}
            className="w-full py-4 bg-amber-50 text-amber-700 text-xs font-black rounded-[1.5rem] border border-amber-100 flex items-center justify-center gap-2 hover:bg-amber-100 transition-all"
          >
            <Crown size={14} /> Auto-fill your W-4 adjustment? Upgrade to Pro
          </button>
        )}

        <button
          onClick={onRestart}
          className="w-full py-5 bg-slate-900 text-white font-black rounded-[2rem] flex items-center justify-center gap-3 hover:bg-slate-800 transition-all active:scale-95 shadow-xl shadow-slate-900/20"
        >
          <RefreshCw size={18} /> New Session
        </button>

        <div className="p-5 bg-slate-50 rounded-3xl border border-slate-100 flex items-start gap-3">
          <ShieldCheck size={18} className="text-slate-400 mt-0.5" />
          <p className="text-[10px] text-slate-500 leading-relaxed italic font-medium">
            Disclaimer: Taxly estimates are for educational and planning purposes only and do not constitute legal or tax advice. Tax laws are complex and subject to change; please consult a qualified professional before final filing.
          </p>
        </div>
      </div>
    </div>
  );
};

export default ResultsView;
