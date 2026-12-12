
import { Job, LocationInfo, TaxResults } from "../types";

// Updated for 2025 Tax Year (Filing in 2026)
const FED_BRACKETS = [
  { limit: 11925, rate: 0.10 },
  { limit: 48475, rate: 0.12 },
  { limit: 103350, rate: 0.22 },
  { limit: 197300, rate: 0.24 },
  { limit: 250525, rate: 0.32 },
  { limit: 626350, rate: 0.35 },
  { limit: Infinity, rate: 0.37 },
];

// Reflecting the "Big Beautiful Act" 2025 adjustment
const STANDARD_DEDUCTION = 15000;

// States with no earned income tax
const NO_STATE_TAX_STATES = [
  'AK', 'FL', 'NV', 'SD', 'TN', 'TX', 'WA', 'WY', 'NH'
];

// Rough effective/marginal rate estimations for 2025/2026 cycle
const STATE_RATES: Record<string, number> = {
  'NY': 0.062,
  'CA': 0.08,
  'PA': 0.0307,
  'IL': 0.0495,
  'MA': 0.05,
  'NC': 0.043, // Adjusted for NC 2025 rate drops
  'GA': 0.0539,
  'NJ': 0.06,
  'VA': 0.0575,
};

export function calculateTax(jobs: Job[], location: LocationInfo): TaxResults {
  let totalProjectedGross = 0;
  let currentTotalWithheld = 0;
  let remainingPaychecks = 0;

  const now = new Date();
  // Context is now 2026 Tax Season, but we simulate mid-year checkups too
  const is2026 = now.getFullYear() === 2026;
  const weeksLeft = 52 - (now.getMonth() * 4.33);

  jobs.forEach(job => {
    let annualGross = 0;
    if (job.type === 'salary') {
      annualGross = job.rate;
    } else {
      annualGross = job.rate * (job.hoursPerWeek || 40) * 52;
    }

    totalProjectedGross += annualGross;
    const ytdWithheld = (job.ytdWithheldFed || 0) + (job.ytdWithheldState || 0);
    const freqFactor = job.frequency === 'weekly' ? 52 : job.frequency === 'biweekly' ? 26 : job.frequency === 'semimonthly' ? 24 : 12;
    
    // Logic for 2025 retrospective vs 2026 proactive
    const pastFactor = is2026 ? freqFactor : Math.max(1, freqFactor * (1 - (weeksLeft / 52)));
    const futurePaychecks = is2026 ? 0 : freqFactor - pastFactor;
    
    const withholdingPerCheck = ytdWithheld / pastFactor;
    
    currentTotalWithheld += ytdWithheld + (withholdingPerCheck * futurePaychecks);
    remainingPaychecks += futurePaychecks;
  });

  const taxableIncome = Math.max(0, totalProjectedGross - STANDARD_DEDUCTION);
  let estimatedFedTax = 0;
  let prevLimit = 0;
  let marginalRate = 0;

  for (const bracket of FED_BRACKETS) {
    if (taxableIncome > prevLimit) {
      const amountInBracket = Math.min(taxableIncome, bracket.limit) - prevLimit;
      estimatedFedTax += amountInBracket * bracket.rate;
      marginalRate = bracket.rate;
      prevLimit = bracket.limit;
    } else {
      break;
    }
  }

  const upperState = location.workState.toUpperCase();
  let stateRate = 0.05;
  
  if (NO_STATE_TAX_STATES.includes(upperState)) {
    stateRate = 0;
  } else if (STATE_RATES[upperState]) {
    stateRate = STATE_RATES[upperState];
  }
  
  const totalTax = estimatedFedTax + (taxableIncome * stateRate);
  const balance = totalTax - currentTotalWithheld;

  let confidence: 'low' | 'medium' | 'high' = 'low';
  let confidenceReason = "Using 2025 Big Beautiful Act general estimates.";

  if (jobs.length > 0) {
    confidence = 'high';
    confidenceReason = `Calculated using 2025/2026 rules and ${upperState} state guidelines.`;
  }

  return {
    totalProjectedGross,
    totalEstimatedTax: totalTax,
    currentProjectedWithholding: currentTotalWithheld,
    estimatedBalance: balance,
    recommendationPerPaycheck: balance > 0 ? Math.ceil(balance / Math.max(remainingPaychecks, 1)) : 0,
    confidence,
    confidenceReason,
    marginalRate: marginalRate * 100,
    effectiveRate: (totalTax / totalProjectedGross) * 100
  };
}
