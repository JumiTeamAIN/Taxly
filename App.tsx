
import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { ChatMessage, Job, LocationInfo, PayFrequency, TaxResults } from './types';
import { processUserMessage, getSystemInstruction } from './services/geminiService';
import { liveVoice } from './services/liveService';
import { resumeAudio } from './services/audioService';
import { onAuthChange, logout, clearAuthCache } from './services/authService';
import { subscribeTousersDoc, deductCredit } from './services/usageService';
import { saveMessage, loadChatHistory, clearChatHistory } from './services/chatService';
import { calculateTax } from './utils/taxEngine';
import { getTranslation, Language } from './utils/i18n';
import { generateW4PDF } from './services/pdfService';
import ChatBubble from './components/ChatBubble';
import ResultsView from './components/ResultsView';
import StarterChips from './components/StarterChips';
import FeedbackModal from './components/FeedbackModal';
import UnlockProModal from './components/UnlockProModal';
import CreditManager from './components/CreditManager';
import SuccessView from './components/SuccessView';
import AccountSettingsModal from './components/AccountSettingsModal';
import ReviewWall from './components/ReviewWall';
import { User as users } from 'firebase/auth';
import { Mic, Send, ShieldCheck, MessageCircle, FileText, Crown, X, ScanLine, Zap, Camera, LogOut, Loader2, Zap as Lightning, AlertCircle, RefreshCw as ResetIcon, Skull, Trash2, Terminal, AudioWaveform, Paperclip, CheckCircle2, PlusCircle, RotateCcw, User as UserIcon, Settings, Heart } from 'lucide-react';

const ProDashboard = lazy(() => import('./components/ProDashboard'));

const App: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<{ data: string; type: string; name: string }[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [isLiveActive, setIsLiveActive] = useState(false);
  const [isVisionEnabled, setIsVisionEnabled] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [insights, setInsights] = useState<string[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [location, setLocation] = useState<LocationInfo>({ residenceState: 'NY', workState: 'NY' });
  const [results, setResults] = useState<TaxResults | null>(null);
  const [lang, setLang] = useState<Language>('en');
  
  // Auth & Sync States
  const [currentusers, setCurrentusers] = useState<users | null>(null);
  const [isPro, setIsPro] = useState(false);
  const [credits, setCredits] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isStatusDetermined, setIsStatusDetermined] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [showProToast, setShowProToast] = useState(false);
  const [showSignOutToast, setShowSignOutToast] = useState(false);
  const [showResetToast, setShowResetToast] = useState(false);
  const [isSessionPoisoned, setIsSessionPoisoned] = useState(false);

  // Pro Subscription Info
  const [proMeta, setProMeta] = useState<{ expiresAt?: string; cancelAtPeriodEnd?: boolean }>({});

  // Modal States
  const [isUnlockModalOpen, setIsUnlockModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'stripe' | 'login'>('stripe');
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false);
  const [isReviewWallOpen, setIsReviewWallOpen] = useState(false);
  const [reviewWallAutoOpen, setReviewWallAutoOpen] = useState(false);
  const [showPaymentSuccess, setShowPaymentSuccess] = useState(false);
  const [showDebug, setShowDebug] = useState(false);
  
  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const prevUserRef = useRef<users | null>(null);
  const historyLoadedFor = useRef<string | null>(null);

  const t = getTranslation(lang);

  // Handle global paste events for images
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf("image") !== -1) {
          const blob = items[i].getAsFile();
          if (blob) {
            const reader = new FileReader();
            reader.onload = (event) => {
              if (event.target?.result) {
                const base64Data = (event.target.result as string).split(',')[1];
                setAttachedFiles(prev => [...prev, {
                  data: base64Data,
                  type: blob.type,
                  name: `pasted_img_${Date.now()}.png`
                }].slice(0, 5));
              }
            };
            reader.readAsDataURL(blob);
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, []);

  // Handle detection of successful payment redirect
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hasSessionId = params.get('session_id');
    const isSuccessPath = window.location.pathname.includes('/success');
    if (hasSessionId || isSuccessPath) {
      setShowPaymentSuccess(true);
    }
  }, []);

  useEffect(() => {
    let docUnsub: (() => void) | null = null;

    const authUnsub = onAuthChange(async (user) => {
      if (docUnsub) {
        docUnsub();
        docUnsub = null;
      }
      
      if (!user) {
        if (prevUserRef.current) {
          setShowSignOutToast(true);
          setTimeout(() => setShowSignOutToast(false), 3000);
          setMessages([]);
          setAttachedFiles([]);
          setInputValue('');
          setShowResults(false);
          setIsLiveActive(false);
          setIsVisionEnabled(false);
          liveVoice.stop();
        }
        setCurrentusers(null);
        setIsPro(false);
        setCredits(0);
        setIsStatusDetermined(true);
        setIsSyncing(false);
        setIsSessionPoisoned(false);
        historyLoadedFor.current = null;
      } else {
        setCurrentusers(user);
        
        if (user.uid.startsWith("W6Way")) {
            setIsStatusDetermined(true);
            setIsSyncing(false);
            return;
        }

        docUnsub = subscribeTousersDoc(
          user.uid,
          async (data) => {
            if (data.isPro && !isPro) {
              setShowProToast(true);
              setTimeout(() => setShowProToast(false), 4000);
            }
            
            if (data.isPro && historyLoadedFor.current !== user.uid) {
              const cloudHistory = await loadChatHistory(user.uid);
              if (cloudHistory.length > 0) setMessages(cloudHistory);
              historyLoadedFor.current = user.uid;
            }

            setIsPro(data.isPro);
            setCredits(data.credits);
            setProMeta({ expiresAt: data.expiresAt, cancelAtPeriodEnd: data.cancelAtPeriodEnd });
            setIsStatusDetermined(true);
            setIsSyncing(false);
            if (data.isPro) setIsUnlockModalOpen(false);
          },
          (err) => {
            if (err.message === 'verifying' || err.code === 'permission-denied') {
              setIsSessionPoisoned(true);
            }
            setIsStatusDetermined(true);
            setIsSyncing(false);
          }
        );
      }
      prevUserRef.current = user;
    });

    return () => {
      authUnsub();
      if (docUnsub) docUnsub();
    };
  }, [isPro]);

  useEffect(() => {
    if (messages.length === 0 && isStatusDetermined) {
      setMessages([{
        id: '1', role: 'assistant', content: t.welcome_message, timestamp: new Date()
      }]);
    }
  }, [lang, messages.length, isStatusDetermined]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping, liveTranscript]);

  const handleNewChat = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    if (currentusers && isPro) {
      await clearChatHistory(currentusers.uid);
    }
    setMessages([{ id: Date.now().toString(), role: 'assistant', content: t.welcome_message, timestamp: new Date() }]);
    setShowResults(false);
    setAttachedFiles([]);
    setInputValue('');
    setShowResetToast(true);
    setIsSyncing(false);
    setTimeout(() => setShowResetToast(false), 3000);
  };

  const handleSend = async (overrideContent?: string) => {
    setError(null);
    const content = overrideContent || inputValue;
    const finalFiles = attachedFiles;
    if (!content.trim() && finalFiles.length === 0) return;

    const firstImage = finalFiles.find(f => f.type.startsWith('image/'))?.data;
    const userMsg: ChatMessage = { id: Date.now().toString(), role: 'user', content, timestamp: new Date(), image: firstImage };

    setMessages(prev => [...prev, userMsg]);
    if (isPro && currentusers) saveMessage(currentusers.uid, userMsg);
    setInputValue('');
    setAttachedFiles([]);
    setIsTyping(true);

    try {
      const { text } = await processUserMessage(
        messages.map(m => ({ role: m.role, content: m.content })).concat({ role: 'user', content }),
        content, isPro ? 'pro' : 'free', lang, finalFiles.map(f => ({ data: f.data, type: f.type })), false
      );

      const aiMsg: ChatMessage = { id: (Date.now() + 2).toString(), role: 'assistant', content: text, timestamp: new Date() };
      setMessages(prev => [...prev, aiMsg]);
      if (isPro && currentusers) saveMessage(currentusers.uid, aiMsg);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Unable to reach Taxly right now. Please try again.';
      setError(errMsg);
    } finally {
      setIsTyping(false);
    }
  };

  const toggleLiveVoice = async (visionRequested = false) => {
    if (isLiveActive) {
      liveVoice.stop();
      setIsLiveActive(false);
      setIsVisionEnabled(false);
      return;
    }

    if (!isPro || credits <= 0) {
      setModalMode('stripe');
      setIsUnlockModalOpen(true);
      return;
    }

    try {
      await resumeAudio();
      const deducted = await deductCredit(currentusers!.uid);
      if (deducted) {
        setIsLiveActive(true);
        setIsVisionEnabled(visionRequested);
        
        const baseInstruction = getSystemInstruction(isPro ? 'pro' : 'free', lang);
        
        await liveVoice.start(
          baseInstruction,
          {
            onUserSpeak: (text) => setLiveTranscript(text),
            onInsight: (insight) => setInsights(prev => [insight.trim(), ...prev].slice(0, 15)),
            onMessage: async (content, role) => {
              const msg: ChatMessage = { id: Date.now().toString(), role, content, timestamp: new Date() };
              setMessages(prev => [...prev, msg]);
              if (isPro && currentusers) saveMessage(currentusers.uid, msg);
              setLiveTranscript('');
            },
            onInterrupted: () => {
              setIsTyping(false);
              setLiveTranscript('');
            },
            onError: (err) => {
              const errMsg = err instanceof Error ? err.message : 'Live session error.';
              setError(errMsg);
            },
            onClose: () => {
              setIsLiveActive(false);
              setIsVisionEnabled(false);
              setLiveTranscript('');
              setInsights([]);
            },
          },
          visionRequested ? videoRef.current || undefined : undefined
        );
      }
    } catch (err) {
      setIsLiveActive(false);
      setIsVisionEnabled(false);
      const errMsg = err instanceof Error && err.message ? err.message : 'Live session failed. Check microphone permissions.';
      setError(errMsg);
    }
  };

  const openReviewWall = (autoOpen = false) => {
    setReviewWallAutoOpen(autoOpen);
    setIsReviewWallOpen(true);
  };

  if (isSessionPoisoned) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-slate-900 text-white p-10 text-center">
         <Skull size={48} className="text-rose-500 mb-4" />
         <h1 className="text-2xl font-black mb-2">Session Error</h1>
         <button onClick={async () => { await clearAuthCache(); window.location.reload(); }} className="px-6 py-3 bg-white text-slate-900 font-bold rounded-xl">Reset Session</button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen max-w-md mx-auto bg-[#FDFDFD] text-slate-900 relative overflow-hidden font-sans border-x border-slate-100 shadow-2xl">
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={async (e) => {
          const files = Array.from(e.target.files || []);
          const results = await Promise.all(files.map(file => new Promise<{data:string, type:string, name:string}>(res => {
              const r = new FileReader(); r.onloadend = () => res({ data: (r.result as string).split(',')[1], type: file.type, name: file.name }); r.readAsDataURL(file);
          })));
          setAttachedFiles(prev => [...prev, ...results as any].slice(0, 5));
        }} 
        className="hidden" 
        multiple 
        accept=".pdf,image/*" 
      />

      {showPaymentSuccess && (
        <SuccessView 
          uid={currentusers?.uid} 
          isAnonymous={currentusers?.isAnonymous} 
          onReturn={() => { setShowPaymentSuccess(false); window.location.reload(); }} 
        />
      )}

      {showResetToast && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-[100] bg-slate-900 text-white px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest animate-in slide-in-from-top-4 shadow-xl">
           Session Reset
        </div>
      )}

      {isLiveActive && isVisionEnabled && (
        <Suspense fallback={<div className="fixed inset-0 z-50 bg-slate-900 flex items-center justify-center text-white">Starting Vision...</div>}>
          <ProDashboard videoRef={videoRef} transcript={liveTranscript} insights={insights} onExit={() => toggleLiveVoice(true)} />
        </Suspense>
      )}

      <header className="bg-white/95 backdrop-blur-md border-b border-slate-100 px-6 py-4 flex items-center justify-between sticky top-0 z-50 h-20">
        <div 
          className="flex items-center gap-3 cursor-pointer" 
          onClick={() => currentusers && setIsSettingsModalOpen(true)}
        >
          <div className="w-10 h-10 bg-emerald-600 rounded-2xl flex items-center justify-center shadow-lg">
            <ShieldCheck className="text-white" size={24} />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold text-slate-900 leading-none">{t.app_name}</h1>
              {isPro && <div className="px-2 py-0.5 bg-amber-400 text-amber-900 text-[8px] font-black rounded-md">PRO</div>}
            </div>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">{t.beta_label}</p>
          </div>
        </div>
        
        <div className="flex gap-2 items-center">
          <button 
            onClick={handleNewChat}
            disabled={isSyncing}
            className="p-2.5 rounded-2xl bg-slate-50 border border-slate-100 text-slate-400 hover:text-emerald-600 transition-colors disabled:opacity-50"
            title="Reset Chat"
          >
            {isSyncing ? <Loader2 size={18} className="animate-spin text-emerald-500" /> : <RotateCcw size={18} />}
          </button>
          {currentusers && (
            <div className="flex items-center gap-2">
              {isPro && <CreditManager credits={credits} onRefill={() => { setModalMode('stripe'); setIsUnlockModalOpen(true); }} isPro={isPro} />}
              <button 
                onClick={() => setIsSettingsModalOpen(true)}
                className="p-2.5 rounded-2xl bg-slate-50 border border-slate-100 text-slate-400 hover:text-emerald-600 transition-colors"
              >
                <Settings size={20} />
              </button>
            </div>
          )}
          {(!currentusers || currentusers.isAnonymous) ? (
            <button onClick={() => { setModalMode('login'); setIsUnlockModalOpen(true); }} className="px-4 py-2.5 bg-emerald-600 text-white text-[10px] font-black uppercase rounded-full">Sign In</button>
          ) : (
            !isPro && <button onClick={() => { setModalMode('stripe'); setIsUnlockModalOpen(true); }} className="px-4 py-2.5 bg-amber-600 text-white text-[10px] font-black uppercase rounded-full shadow-md">GET BETA PASS</button>
          )}
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/30">
        {error && (
          <div className="flex items-start justify-between gap-3 p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl text-xs font-semibold shadow-sm">
            <div className="flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
            <button onClick={() => setError(null)} className="p-0.5 text-rose-500 hover:text-rose-700" aria-label="Dismiss error">
              <X size={14} />
            </button>
          </div>
        )}
        {attachedFiles.length > 0 && (
          <div className="flex flex-wrap gap-2 p-3 bg-white border border-slate-100 rounded-2xl shadow-sm mb-2 animate-in slide-in-from-bottom-2">
            {attachedFiles.map((file, i) => (
              <div key={i} className="relative w-16 h-16 rounded-lg overflow-hidden border border-slate-200 group">
                {file.type.startsWith('image/') ? (
                  <img src={`data:${file.type};base64,${file.data}`} alt="Preview" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-slate-50 flex items-center justify-center"><FileText size={20} className="text-slate-400" /></div>
                )}
                <button 
                  onClick={() => setAttachedFiles(prev => prev.filter((_, idx) => idx !== i))}
                  className="absolute top-1 right-1 p-0.5 bg-black/50 text-white rounded-full hover:bg-black transition-colors"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        {!isPro && isStatusDetermined && (
          <div className="p-5 bg-gradient-to-br from-amber-50 to-amber-100/50 rounded-3xl border border-amber-200 shadow-sm animate-in slide-in-from-top-4">
            <div className="flex gap-4 items-center">
              <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-amber-600 shadow-sm">
                <Crown size={24} />
              </div>
              <div className="flex-1">
                <h3 className="text-xs font-black text-amber-900 uppercase tracking-widest">GET BETA PASS</h3>
                <p className="text-[10px] font-bold text-amber-700/80">Persistent History & Voice.</p>
              </div>
              <button onClick={() => { setModalMode('stripe'); setIsUnlockModalOpen(true); }} className="px-4 py-2.5 bg-amber-600 text-white text-[10px] font-black uppercase rounded-xl">Upgrade</button>
            </div>
          </div>
        )}

        {isLiveActive && !isVisionEnabled && (
          <div className="flex flex-col items-center justify-center py-6 space-y-4 animate-in fade-in zoom-in duration-500 sticky top-0 z-10 bg-white/80 backdrop-blur-xl rounded-[2.5rem] border border-white shadow-xl mb-4 overflow-hidden">
            <div className="relative w-32 h-32 flex items-center justify-center rounded-full bg-slate-100 border-4 border-white">
              <div className="absolute inset-0 bg-emerald-400 rounded-full animate-ping opacity-20"></div>
              <AudioWaveform className="text-emerald-600 relative z-10 animate-pulse" size={40} />
            </div>
            <div className="text-center px-8">
              <h3 className="text-emerald-700 font-black text-[10px] uppercase tracking-[0.2em]">Live Voice Active</h3>
              <p className="text-sm font-bold text-slate-800 h-12 flex items-center justify-center line-clamp-2 italic text-slate-900">{liveTranscript || "Go ahead, I'm listening..."}</p>
            </div>
            <button onClick={() => toggleLiveVoice(false)} className="px-8 py-3 bg-slate-900 text-white text-[10px] font-black uppercase rounded-full">End Session</button>
          </div>
        )}
        
        {showResults && results ? (
          <ResultsView 
            results={results} 
            onRestart={() => setShowResults(false)} 
            tier={isPro ? 'pro' : 'free'} 
            onShowUpgrade={() => { setModalMode('stripe'); setIsUnlockModalOpen(true); }}
            currentusers={currentusers}
            onShowReviews={() => openReviewWall(true)}
          />
        ) : (
          <div className="flex flex-col pb-8">
            {messages.map((m) => (
              <ChatBubble key={m.id} message={m} currentUser={currentusers} isPro={isPro} onShowUpgrade={() => { setModalMode('stripe'); setIsUnlockModalOpen(true); }} />
            ))}
            {isTyping && <div className="flex items-center gap-2 p-3 bg-white border border-slate-100 rounded-2xl w-fit animate-pulse ml-2 mb-4"><div className="flex gap-1"><span className="w-1.5 h-1.5 bg-emerald-400 rounded-full"></span><span className="w-1.5 h-1.5 bg-emerald-400 rounded-full"></span><span className="w-1.5 h-1.5 bg-emerald-400 rounded-full"></span></div></div>}
            <div ref={chatEndRef} />
          </div>
        )}
      </main>

      {!showResults && (
        <div className="p-4 bg-white border-t border-slate-100 shadow-xl">
          {!isLiveActive && messages.length <= 1 && attachedFiles.length === 0 && (
             <StarterChips chips={t.starter_chips} onChipClick={(t) => handleSend(t)} />
          )}

          <div className="flex items-center gap-2 p-2 rounded-[2rem] border bg-slate-50 border-slate-200 focus-within:border-emerald-500 focus-within:bg-white transition-all">
             <div className="flex items-center gap-1 shrink-0 px-1">
               <button onClick={() => fileInputRef.current?.click()} className="p-3 text-slate-400 hover:bg-slate-100 rounded-full"><Paperclip size={20} /></button>
               {isPro && (
                 <>
                   <button onClick={() => toggleLiveVoice(true)} className="p-3 text-emerald-600 hover:bg-emerald-50 rounded-full"><Camera size={20} /></button>
                   <button onClick={() => toggleLiveVoice(false)} className="p-3 text-amber-500 hover:bg-amber-50 rounded-full"><Mic size={20} /></button>
                 </>
               )}
             </div>
             <input 
               type="text" 
               placeholder={t.text_placeholder} 
               className="flex-1 bg-transparent px-2 py-3.5 text-sm focus:outline-none text-slate-900" 
               value={inputValue} 
               onChange={(e) => setInputValue(e.target.value)} 
               onKeyDown={(e) => e.key === 'Enter' && handleSend()} 
             />
             <button 
               onClick={() => handleSend()} 
               className={`p-4 rounded-full ${(inputValue.trim() || attachedFiles.length > 0) ? 'bg-emerald-600 text-white shadow-xl' : 'bg-slate-200 text-slate-400'}`}
             >
               <Send size={18} />
             </button>
          </div>
        </div>
      )}

      <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2">
        <button
          onClick={() => openReviewWall(false)}
          className="bg-rose-500 text-white p-3 rounded-full shadow-2xl border border-rose-400 transition-all active:scale-95 flex items-center justify-center"
          title="Community Reviews"
        >
          <Heart size={24} className="fill-white" />
        </button>
        <button
          onClick={() => setIsFeedbackModalOpen(true)}
          className="bg-white text-slate-400 hover:text-emerald-600 p-3 rounded-full shadow-2xl border border-slate-200 transition-all active:scale-95 flex items-center justify-center"
          title="Private Feedback"
        >
          <MessageCircle size={24} />
        </button>
      </div>

      <UnlockProModal isOpen={isUnlockModalOpen} onClose={() => setIsUnlockModalOpen(false)} initialView={modalMode} isPro={isPro} user={currentusers} />
      <AccountSettingsModal isOpen={isSettingsModalOpen} onClose={() => setIsSettingsModalOpen(false)} user={currentusers} proData={{ isPro, ...proMeta }} />
      <FeedbackModal isOpen={isFeedbackModalOpen} onClose={() => setIsFeedbackModalOpen(false)} />
      <ReviewWall 
        isOpen={isReviewWallOpen} 
        onClose={() => setIsReviewWallOpen(false)} 
        user={currentusers} 
        isPro={isPro} 
        onRequireAuth={() => { setModalMode('login'); setIsUnlockModalOpen(true); }}
        autoOpenForm={reviewWallAutoOpen}
      />
    </div>
  );
};

export default App;
