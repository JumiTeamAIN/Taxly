
import React, { useState } from 'react';
import { ChatMessage, TaxResults } from '../types';
import { FileText, ThumbsUp, ThumbsDown, Send, Download, Loader2, Sparkles, Crown } from 'lucide-react';
import { submitFeedback } from '../services/feedbackService';
import { generateW4PDF } from '../services/pdfService';
import { User as users } from 'firebase/auth';

interface ChatBubbleProps {
  message: ChatMessage;
  results?: TaxResults | null;
  currentUser?: users | null;
  isPro?: boolean;
  onShowUpgrade?: () => void;
}

const ChatBubble: React.FC<ChatBubbleProps> = ({ message, results, currentUser, isPro, onShowUpgrade }) => {
  const isAssistant = message.role === 'assistant';
  const [rating, setRating] = useState<'up' | 'down' | null>(null);
  const [comment, setComment] = useState('');
  const [showCommentBox, setShowCommentBox] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);

  // Intent Detection for W-4 Tool (Updated for 2025/2026)
  const isW4Trigger = message.content.includes("I have generated a 2025 W-4 PDF");

  const handleRating = async (type: 'up' | 'down') => {
    setRating(type);
    if (type === 'down') {
      setShowCommentBox(true);
    } else {
      await submitFeedback({ 
        category: 'Response Evaluation',
        messageId: message.id, 
        content: message.content, 
        rating: 'up' 
      });
      setIsSubmitted(true);
    }
  };

  const handleDownloadW4 = async () => {
    if (!isPro) {
      if (onShowUpgrade) onShowUpgrade();
      return;
    }

    setIsGeneratingPDF(true);
    const nameParts = (currentUser?.displayName || 'Taxly User').split(' ');
    const firstName = nameParts[0] || 'Taxly';
    const lastName = nameParts.slice(1).join(' ') || 'User';
    
    const extraAmount = results?.recommendationPerPaycheck || 0;
    
    await generateW4PDF({ 
      fullName: `${firstName} ${lastName}`, 
      amount: extraAmount, 
      field: 'step4c' 
    });
    setIsGeneratingPDF(false);
  };

  const handleSubmitComment = async () => {
    await submitFeedback({ 
      category: 'Response Evaluation',
      messageId: message.id, 
      content: message.content, 
      rating: 'down', 
      howToImprove: comment 
    });
    setIsSubmitted(true);
    setShowCommentBox(false);
  };

  return (
    <div className={`flex flex-col ${isAssistant ? 'items-start' : 'items-end'} mb-4 animate-in fade-in slide-in-from-bottom-2 duration-300`}>
      <div
        className={`max-w-[85%] px-4 py-3 rounded-2xl text-sm leading-relaxed shadow-sm ${
          isAssistant
            ? 'bg-white text-slate-800 rounded-bl-none border border-slate-100'
            : 'bg-emerald-600 text-white rounded-br-none'
        }`}
      >
        {message.image && (
          <div className="mb-3 rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
            <img 
              src={message.image.startsWith('data:') ? message.image : `data:image/jpeg;base64,${message.image}`} 
              alt="Attached content" 
              className="max-h-48 w-full object-cover"
            />
          </div>
        )}
        {message.metadata?.fileName && !message.image && (
          <div className="mb-3 p-3 rounded-xl border border-white/20 bg-black/5 flex items-center gap-3">
            <FileText size={18} className={isAssistant ? 'text-emerald-600' : 'text-emerald-300'} />
            <span className="text-xs font-bold truncate text-inherit">{message.metadata.fileName}</span>
          </div>
        )}
        
        <div className="space-y-2 text-inherit">
          {message.content.split('\n').map((line, i) => (
            <p key={i} className={i > 0 ? 'mt-2' : ''}>
              {line}
            </p>
          ))}
        </div>

        {/* Dynamic W-4 Generator Tool UI */}
        {isAssistant && isW4Trigger && (
          <div className="mt-4 p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-emerald-100 text-emerald-600 rounded-lg">
                <Sparkles size={14} />
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">2026 Filing Assistant</span>
            </div>
            
            <button
              onClick={handleDownloadW4}
              disabled={isGeneratingPDF}
              className={`w-full py-3.5 rounded-xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 transition-all active:scale-95 shadow-sm ${
                isPro 
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700' 
                  : 'bg-amber-100 text-amber-700 border border-amber-200 hover:bg-amber-200'
              }`}
            >
              {isGeneratingPDF ? (
                <Loader2 size={14} className="animate-spin" />
              ) : isPro ? (
                <><Download size={14} /> Download 2025 W-4 PDF</>
              ) : (
                <><Crown size={14} /> Upgrade to Download W-4</>
              )}
            </button>
            
            {!isPro && (
              <p className="text-[9px] text-slate-400 text-center font-bold px-2">
                Pro accounts can auto-fill official 2025/2026 withholding forms.
              </p>
            )}
          </div>
        )}

        <div className={`text-[10px] mt-1 opacity-50 ${isAssistant ? 'text-slate-500' : 'text-emerald-100'}`}>
          {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>

      {isAssistant && !isSubmitted && !showCommentBox && (
        <div className="flex gap-2 mt-2 ml-1">
          <button 
            onClick={() => handleRating('up')}
            className="p-1.5 text-slate-300 hover:text-emerald-600 transition-colors"
            aria-label="Thumbs Up: Helpful response"
          >
            <ThumbsUp size={14} />
          </button>
          <button 
            onClick={() => handleRating('down')}
            className="p-1.5 text-slate-300 hover:text-rose-500 transition-colors"
            aria-label="Thumbs Down: Not helpful response"
          >
            <ThumbsDown size={14} />
          </button>
        </div>
      )}

      {showCommentBox && (
        <div className="mt-2 ml-1 w-full max-w-[85%] animate-in slide-in-from-top-1">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-2 flex flex-col gap-2">
            <p className="text-[10px] font-bold text-slate-500 uppercase px-1">How can we improve this answer?</p>
            <textarea 
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="bg-white border border-slate-200 rounded-lg p-2 text-xs focus:outline-none focus:border-emerald-500 text-slate-900"
              rows={2}
              placeholder="Tell us more..."
              aria-label="Feedback comment"
            />
            <button 
              onClick={handleSubmitComment}
              className="bg-emerald-600 text-white py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-2 hover:bg-emerald-700 transition-colors"
            >
              <Send size={12} /> Submit Feedback
            </button>
          </div>
        </div>
      )}

      {isSubmitted && isAssistant && (
        <span className="text-[10px] text-emerald-600 font-bold mt-1 ml-2 animate-in fade-in">Thanks! Sent to jumi@teamain.org</span>
      )}
    </div>
  );
};

export default ChatBubble;
