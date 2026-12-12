
import React, { useEffect, useRef, useState } from 'react';
import { liveVoice } from '../services/liveService';
import { submitFeedback } from '../services/feedbackService';
import { Camera, Sparkles, AudioWaveform as Waveform, X, ListChecks, Zap, ShieldCheck, DollarSign, Target, Save, CheckCircle } from 'lucide-react';

interface ProDashboardProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  transcript: string;
  insights: string[];
  onExit: () => void;
}

interface TaxBreakdown {
  grossPay: string;
  fedTax: string;
  stateTax: string;
}

const ProDashboard: React.FC<ProDashboardProps> = ({ videoRef, transcript, insights, onExit }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(null);

  // Local state for extracted modules
  const [clarityScore, setClarityScore] = useState(0);
  const [taxData, setTaxData] = useState<TaxBreakdown>({ grossPay: '--', fedTax: '--', stateTax: '--' });
  const [proTip, setProTip] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Audio Visualization Logic
  useEffect(() => {
    const analyser = liveVoice.getAnalyser();
    if (!analyser || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const animate = () => {
      analyser.getByteFrequencyData(dataArray);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      const barWidth = (canvas.width / bufferLength) * 2.5;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        const barHeight = (dataArray[i] / 255) * canvas.height;
        ctx.fillStyle = `rgba(16, 185, 129, ${dataArray[i] / 255})`;
        ctx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);
        x += barWidth + 1;
      }
      requestRef.current = requestAnimationFrame(animate);
    };

    animate();
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  // Parse insights into structured dashboard modules
  useEffect(() => {
    if (insights.length === 0) return;

    // We look for structured strings in the insight stream
    insights.forEach(item => {
      const lower = item.toLowerCase();
      
      // 1. Clarity Extraction
      const clarityMatch = item.match(/Clarity:\s*(\d+)%/i);
      if (clarityMatch) setClarityScore(parseInt(clarityMatch[1]));

      // 2. Tax Breakdown Extraction
      const grossMatch = item.match(/Gross:\s*(\$?\d+[,.]?\d*)/i);
      if (grossMatch) setTaxData(prev => ({ ...prev, grossPay: grossMatch[1] }));
      
      const fedMatch = item.match(/Federal:\s*(\$?\d+[,.]?\d*)/i);
      if (fedMatch) setTaxData(prev => ({ ...prev, fedTax: fedMatch[1] }));
      
      const stateMatch = item.match(/State:\s*(\$?\d+[,.]?\d*)/i);
      if (stateMatch) setTaxData(prev => ({ ...prev, stateTax: stateMatch[1] }));

      // 3. Pro Tip Extraction
      if (lower.includes('tip:') || lower.includes('advice:')) {
        setProTip(item.split(/Tip:|Advice:/i)[1].trim());
      }
    });
  }, [insights]);

  const handleSaveAnalysis = async () => {
    setIsSaving(true);
    const success = await submitFeedback({
      category: 'Pro Vision Analysis',
      taxData,
      clarityScore,
      proTip,
      sessionTranscript: transcript
    });
    setIsSaving(false);
    if (success) {
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col md:flex-row animate-in fade-in duration-500 overflow-hidden">
      {/* Main Camera Area */}
      <div className="relative flex-1 bg-black flex items-center justify-center">
        <video 
          ref={videoRef} 
          autoPlay 
          playsInline 
          muted 
          className="w-full h-full object-cover opacity-80" 
        />
        
        {/* AR Scan Effect */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="w-full h-1 bg-emerald-500/20 absolute animate-scan shadow-[0_0_15px_rgba(16,185,129,0.5)]"></div>
        </div>
        
        {/* Overlay UI */}
        <div className="absolute inset-0 flex flex-col pointer-events-none p-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 bg-black/60 backdrop-blur-xl px-5 py-2.5 rounded-2xl border border-white/10 shadow-2xl">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse ring-4 ring-emerald-500/20" />
              <span className="text-white text-[11px] font-black uppercase tracking-widest">Vision Analysis Active</span>
            </div>
            <button 
              onClick={onExit}
              className="pointer-events-auto p-3.5 bg-white/10 backdrop-blur-xl rounded-full text-white hover:bg-rose-500 hover:scale-110 transition-all active:scale-95"
            >
              <X size={20} />
            </button>
          </div>

          <div className="mt-auto space-y-4 max-w-lg">
            <div className="bg-black/60 backdrop-blur-xl p-8 rounded-[2.5rem] border border-white/10 shadow-2xl">
              <div className="flex items-center gap-4 mb-4">
                <div className="bg-emerald-500/10 p-2 rounded-xl border border-emerald-500/20">
                  <canvas ref={canvasRef} className="w-20 h-10" width={100} height={50} />
                </div>
                <span className="text-emerald-400 font-black text-[10px] uppercase tracking-widest">AI Response Stream</span>
              </div>
              <p className="text-white text-xl font-bold leading-relaxed italic">
                {transcript || "Hold your pay stub steady..."}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Insights Sidebar */}
      <aside className="w-full md:w-96 bg-slate-900 border-l border-white/10 flex flex-col overflow-hidden">
        <div className="p-8 border-b border-white/10 bg-slate-900/50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-600 rounded-xl text-white shadow-lg shadow-emerald-600/20">
              <ListChecks size={20} />
            </div>
            <div>
              <h3 className="text-white font-bold text-sm">Detected Insights</h3>
              <p className="text-slate-500 text-[10px] font-bold uppercase tracking-wider">Pro Dashboard</p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-8 space-y-8 scrollbar-hide">
          {/* Confidence Meter */}
          <section className="space-y-4">
            <div className="flex justify-between items-center">
              <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <Target size={14} className="text-slate-500" /> Scanning Clarity
              </h4>
              <span className={`text-[10px] font-black ${clarityScore > 80 ? 'text-emerald-400' : 'text-amber-400'}`}>
                {clarityScore}%
              </span>
            </div>
            <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
              <div 
                className={`h-full transition-all duration-1000 ease-out rounded-full ${clarityScore > 80 ? 'bg-emerald-500' : 'bg-amber-500'}`}
                style={{ width: `${clarityScore}%` }}
              />
            </div>
          </section>

          {/* Real-time Breakdown */}
          <section className="space-y-4">
            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <DollarSign size={14} className="text-slate-500" /> Tax Breakdown
            </h4>
            <div className="grid grid-cols-1 gap-3">
              {[
                { label: 'Gross Pay', value: taxData.grossPay, color: 'text-white' },
                { label: 'Federal Tax', value: taxData.fedTax, color: 'text-rose-400' },
                { label: 'State Tax', value: taxData.stateTax, color: 'text-amber-400' }
              ].map((item, i) => (
                <div key={i} className="flex items-center justify-between p-4 bg-white/5 border border-white/5 rounded-2xl">
                  <span className="text-xs font-bold text-slate-400">{item.label}</span>
                  <span className={`text-sm font-black ${item.color}`}>{item.value}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Pro Tip Alert */}
          {proTip && (
            <section className="animate-in slide-in-from-bottom-4 duration-500">
              <div className="p-5 bg-emerald-600/10 border border-emerald-500/20 rounded-[2rem] relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-110 transition-transform">
                  <Sparkles size={40} className="text-emerald-500" />
                </div>
                <h4 className="text-[10px] font-black text-emerald-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                  <Zap size={12} fill="currentColor" /> Taxly Pro Tip
                </h4>
                <p className="text-white text-xs leading-relaxed font-bold">
                  {proTip}
                </p>
              </div>
            </section>
          )}

          {/* Raw Insight Stream (Minimized) */}
          <section className="pt-4 opacity-40">
            <h4 className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-3">Live Feed Log</h4>
            <div className="space-y-2">
              {insights.slice(0, 3).map((insight, idx) => (
                <p key={idx} className="text-[10px] text-slate-400 truncate font-medium">
                  {insight}
                </p>
              ))}
            </div>
          </section>
        </div>

        {/* Action Footer */}
        <div className="p-8 bg-black/20 border-t border-white/10 space-y-4">
          <button 
            onClick={handleSaveAnalysis}
            disabled={isSaving || saveSuccess || taxData.grossPay === '--'}
            className={`w-full py-4 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50 ${
              saveSuccess ? 'bg-emerald-500 text-white' : 'bg-white text-slate-900 hover:bg-emerald-50'
            }`}
          >
            {isSaving ? (
              <div className="w-5 h-5 border-2 border-slate-900/30 border-t-slate-900 rounded-full animate-spin" />
            ) : saveSuccess ? (
              <><CheckCircle size={18} /> Analysis Saved</>
            ) : (
              <><Save size={18} /> Save Analysis</>
            )}
          </button>
          
          <div className="flex items-center gap-3 px-2">
            <ShieldCheck size={14} className="text-slate-500" />
            <p className="text-[9px] text-slate-500 font-bold uppercase tracking-tight leading-relaxed">
              Database writes are efficient. Analysis is only stored locally until saved.
            </p>
          </div>
        </div>
      </aside>

      <style>{`
        @keyframes scan {
          0% { top: 0; }
          100% { top: 100%; }
        }
        .animate-scan {
          animation: scan 3s linear infinite;
        }
      `}</style>
    </div>
  );
};

export default ProDashboard;
