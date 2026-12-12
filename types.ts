
export enum PayFrequency {
  WEEKLY = 'weekly',
  BIWEEKLY = 'biweekly',
  SEMIMONTHLY = 'semimonthly',
  MONTHLY = 'monthly'
}

export type usersTier = 'free' | 'pro';

export interface Job {
  id: string;
  name: string;
  type: 'salary' | 'hourly';
  rate: number;
  hoursPerWeek?: number;
  frequency: PayFrequency;
  ytdGross?: number;
  ytdWithheldFed?: number;
  ytdWithheldState?: number;
  confirmed?: boolean;
}

export interface LocationInfo {
  residenceState: string;
  workState: string;
  city?: string;
}

export interface TaxResults {
  totalProjectedGross: number;
  totalEstimatedTax: number;
  currentProjectedWithholding: number;
  estimatedBalance: number;
  recommendationPerPaycheck: number;
  confidence: 'low' | 'medium' | 'high';
  confidenceReason: string;
  marginalRate: number;
  effectiveRate: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  image?: string;
  metadata?: any;
  feedback?: {
    rating: 'up' | 'down';
    comment?: string;
  };
}

export interface Review {
  id?: string;
  uid: string;
  displayName: string;
  rating: number;
  comment: string;
  isPro: boolean;
  timestamp: any;
}

export type FeedbackType = 'Bug' | 'Suggestion' | 'General';

export interface GlobalFeedback {
  type: FeedbackType;
  content: string;
  timestamp: Date;
}
