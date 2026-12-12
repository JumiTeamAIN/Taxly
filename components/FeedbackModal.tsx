
import React, { useState } from 'react';
import { X, Send, CheckCircle2, Volume2, AudioWaveform } from 'lucide-react';
import { FeedbackType } from '../types';
import { submitFeedback } from '../services/feedbackService';
import { processUserMessage } from '../services/geminiService';
import { playPcmAudio, resumeAudio } from '../services/audioService';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const FeedbackModal: React.FC<FeedbackModalProps> = ({ isOpen, onClose }) => {
  const [type, setType] = useState<FeedbackType>('General');
  const [content, setContent] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const handleTTSSpeak = async (text: string) => {
    try {
      setIsSpeaking(true);
      await resumeAudio();
      
      // Use the TTS model specifically for a clean static response
      // Fix: Removed extra undefined argument. processUserMessage expects up to 6 parameters.
      const { audio } = await processUserMessage(
        [],
        `Say this exactly: "${text}"`,
        'free',
        'en',
        undefined,
        true // generateAudio = true
      );

      if (audio) {
        await playPcmAudio(audio);
      }
    } catch (e) {
      console.error("TTS confirmation failed", e);
    } finally {
      setIsSpeaking(false);
    }
  };

  const handleSubmit = async () => {
    if (!content.trim()) return;
    setIsSubmitting(true);
    
    const success = await submitFeedback({ 
      category: 'Global Feedback',
      feedbackType: type, 
      comment: content,
      userEmailRecipient: 'jumi@teamain.org' 
    });

    setIsSubmitting(false);
    if (success) {
      setIsDone(true);
      await handleTTSSpeak("Feedback Sent! We will review your comments shortly.");
      
      setTimeout(() => {
        setIsDone(false);
        setContent('');
        onClose();
      }, 4000);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="bg-white w-full max-w-sm rounded-[2.5rem] shadow-2xl relative border border-slate-100 p-8 overflow-hidden">
        <div className="absolute top-6 right-6">
          <button onClick={onClose} className="p-2 text-slate-400 hover:bg-slate-50 rounded-full transition-colors"><X size={20} /></button>
        </div>

        {isDone ? (
          <div className="py-10 text-center space-y-6">
            <div className="relative w-24 h-24 mx-auto">
              {isSpeaking && <div className="absolute inset-0 bg-emerald-400 rounded-full animate-ping opacity-20"></div>}
              <div className="w-full h-full bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center relative z-10">
                <CheckCircle2 size={48} />
              </div>
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-black text-slate-900">Sent!</h2>
              <p className="text-sm font-bold text-slate-400 flex items-center justify-center gap-2">
                {isSpeaking ? <><AudioWaveform size={14} className="animate-pulse" /> Speaking Confirmation...</> : "Thank you for your feedback."}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="space-y-1">
              <h2 className="text-2xl font-black text-slate-900 tracking-tight">Send Feedback</h2>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Help us make Taxly better</p>
            </div>

            <div className="flex gap-2">
              {(['Bug', 'Suggestion', 'General'] as FeedbackType[]).map(t => (
                <button
                  key={t}
                  onClick={() => setType(t)}
                  className={`flex-1 py-2 text-[10px] font-black uppercase tracking-widest rounded-xl border transition-all ${
                    type === t ? 'bg-slate-900 border-slate-900 text-white shadow-lg' : 'bg-slate-50 border-slate-200 text-slate-400'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <textarea
              className="w-full bg-slate-50 border border-slate-200 rounded-[1.5rem] p-5 text-sm min-h-[160px] focus:outline-none focus:border-emerald-500 focus:bg-white transition-all placeholder:text-slate-300 font-medium"
              placeholder="Tell us what's on your mind..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />

            <button
              disabled={!content.trim() || isSubmitting}
              onClick={handleSubmit}
              className="w-full py-4.5 bg-emerald-600 text-white rounded-[1.5rem] font-black flex items-center justify-center gap-3 hover:bg-emerald-700 active:scale-[0.98] transition-all disabled:bg-slate-200 shadow-xl shadow-emerald-600/20"
            >
              {isSubmitting ? (
                <div className="flex gap-1">
                  <span className="w-1.5 h-1.5 bg-white rounded-full animate-bounce"></span>
                  <span className="w-1.5 h-1.5 bg-white rounded-full animate-bounce delay-75"></span>
                  <span className="w-1.5 h-1.5 bg-white rounded-full animate-bounce delay-150"></span>
                </div>
              ) : (
                <><Send size={18} /> Send Feedback</>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default FeedbackModal;
