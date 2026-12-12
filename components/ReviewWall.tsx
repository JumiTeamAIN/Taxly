
import React, { useState, useEffect } from 'react';
import { Star, X, MessageSquare, Quote, ShieldCheck, Heart, Send, Loader2, CheckCircle, LogIn } from 'lucide-react';
import { Review } from '../types';
import { getRecentReviews, submitPublicReview } from '../services/reviewService';
import { User as firebaseUser } from 'firebase/auth';

interface ReviewWallProps {
  isOpen: boolean;
  onClose: () => void;
  user: firebaseUser | null;
  isPro: boolean;
  onRequireAuth: () => void;
  autoOpenForm?: boolean;
}

const ReviewWall: React.FC<ReviewWallProps> = ({ isOpen, onClose, user, isPro, onRequireAuth, autoOpenForm = false }) => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadReviews();
      if (autoOpenForm && user && !user.isAnonymous) {
        setShowForm(true);
      }
    } else {
      // Reset form state when closing
      setShowForm(false);
      setSubmitted(false);
    }
  }, [isOpen, autoOpenForm, user]);

  const loadReviews = async () => {
    setIsLoading(true);
    const data = await getRecentReviews(20);
    setReviews(data);
    setIsLoading(false);
  };

  const handleWriteClick = () => {
    if (!user || user.isAnonymous) {
      onRequireAuth();
      onClose(); // Close the wall to show the login modal clearly
      return;
    }
    setShowForm(true);
  };

  const handleSubmit = async () => {
    if (!user || !comment.trim()) return;
    setIsSubmitting(true);
    const success = await submitPublicReview({
      uid: user.uid,
      displayName: user.displayName || 'Taxly User',
      rating,
      comment,
      isPro
    });
    
    if (success) {
      setSubmitted(true);
      setComment('');
      loadReviews();
      setTimeout(() => {
        setShowForm(false);
        setSubmitted(false);
      }, 2500);
    }
    setIsSubmitting(false);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-300">
      <div className="bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl flex flex-col max-h-[85vh] overflow-hidden border border-slate-200 animate-in zoom-in-95 text-slate-900">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <div>
            <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              <Heart className="text-rose-500 fill-rose-500" size={20} /> Community Reviews
            </h2>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Real stories from real earners</p>
          </div>
          <button 
            onClick={onClose} 
            className="p-2 text-slate-400 hover:bg-white rounded-full transition-all shadow-sm border border-transparent hover:border-slate-100"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50/30">
          {!showForm ? (
            <button 
              onClick={handleWriteClick}
              className="w-full py-5 bg-white border border-slate-200 border-dashed rounded-3xl flex items-center justify-center gap-3 text-slate-500 hover:border-emerald-500 hover:text-emerald-600 transition-all group shadow-sm active:scale-[0.98]"
            >
              {(!user || user.isAnonymous) ? (
                <><LogIn size={18} /><span className="text-xs font-black uppercase tracking-widest">Sign in to Review</span></>
              ) : (
                <><Quote className="group-hover:rotate-12 transition-transform" size={18} /><span className="text-xs font-black uppercase tracking-widest">Write a Review</span></>
              )}
            </button>
          ) : (
            <div className="p-6 bg-white rounded-[2rem] border border-emerald-100 shadow-xl shadow-emerald-900/5 space-y-4 animate-in slide-in-from-top-4 duration-300">
              {submitted ? (
                <div className="text-center py-6 space-y-3 animate-in zoom-in">
                  <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
                    <CheckCircle size={32} />
                  </div>
                  <div>
                    <p className="text-sm font-black text-slate-900">Review Published!</p>
                    <p className="text-[10px] text-slate-400 font-bold uppercase">Thanks for the support</p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex justify-between items-center px-1">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Your Experience</span>
                    <div className="flex gap-1.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <button key={s} onClick={() => setRating(s)} className="transition-transform active:scale-125">
                          <Star size={22} className={s <= rating ? "text-amber-400 fill-amber-400" : "text-slate-100"} />
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea 
                    placeholder="How did Taxly help you today? Is it easy to use?"
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-5 text-sm focus:outline-none focus:border-emerald-500 focus:bg-white transition-all min-h-[120px] font-medium text-slate-900"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />
                  <div className="flex gap-3">
                    <button 
                      onClick={() => setShowForm(false)} 
                      className="flex-1 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-600"
                    >
                      Cancel
                    </button>
                    <button 
                      onClick={handleSubmit}
                      disabled={isSubmitting || !comment.trim()}
                      className="flex-[2] bg-emerald-600 text-white py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 active:scale-95 transition-all disabled:opacity-50"
                    >
                      {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <><Send size={14} /> Submit Story</>}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <Loader2 className="animate-spin text-emerald-500" size={32} />
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Loading Trust...</p>
            </div>
          ) : (
            <div className="space-y-4 pb-4">
              {reviews.length === 0 ? (
                <div className="text-center py-10">
                   <MessageSquare className="mx-auto text-slate-200 mb-2" size={32} />
                   <p className="text-[10px] font-bold text-slate-400 uppercase">Be the first to review!</p>
                </div>
              ) : reviews.map((rev) => (
                <div key={rev.id} className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm space-y-4 hover:shadow-md transition-shadow group">
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-center text-xs font-black text-slate-400 uppercase">
                        {rev.displayName.charAt(0)}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-black text-slate-900">{rev.displayName}</span>
                          {rev.isPro && (
                            <div className="px-2 py-0.5 bg-amber-100 text-amber-700 text-[8px] font-black rounded flex items-center gap-0.5">
                              <ShieldCheck size={10} /> VERIFIED PRO
                            </div>
                          )}
                        </div>
                        <div className="flex gap-0.5 mt-0.5">
                          {[...Array(5)].map((_, i) => (
                            <Star key={i} size={12} className={i < rev.rating ? "text-amber-400 fill-amber-400" : "text-slate-100"} />
                          ))}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-slate-300">
                      {new Date(rev.timestamp).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed font-medium italic">"{rev.comment}"</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-6 bg-slate-900 text-white flex items-center gap-4">
           <div className="p-4 bg-white/10 rounded-2xl shrink-0">
             <Heart className="text-emerald-400 fill-emerald-400" size={24} />
           </div>
           <div>
             <p className="text-xs font-black">Building a more transparent future.</p>
             <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest leading-normal">
               Community feedback ensures we provide the most accurate tax estimations for everyone.
             </p>
           </div>
        </div>
      </div>
    </div>
  );
};

export default ReviewWall;