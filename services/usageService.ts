
import { 
  doc, 
  updateDoc, 
  increment, 
  onSnapshot 
} from "firebase/firestore";
import { db } from "../firebaseInit";

/**
 * Subscribes to the user document for real-time tier and credit updates.
 * Handles expiration logic to automatically toggle Pro status off if the term ends.
 */
export function subscribeTousersDoc(
  uid: string | undefined, 
  onUpdate: (data: { credits: number, isPro: boolean, tier: string, expiresAt?: string, cancelAtPeriodEnd?: boolean }) => void, 
  onError?: (err: any) => void
) {
  if (!uid || uid.startsWith("W6Way")) {
    onUpdate({ credits: 0, isPro: false, tier: 'free' });
    return () => {};
  }

  const userRef = doc(db, "users", uid);
  
  return onSnapshot(userRef, 
    (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        
        // Expiration Check Logic
        const now = new Date();
        const expirationString = data.expiresAt;
        const expirationDate = expirationString ? new Date(expirationString) : null;
        
        // If a date exists and it's in the past, the subscription is expired
        const isExpired = expirationDate ? now > expirationDate : false;

        // User is Pro if flag is set AND not expired
        const isPro = (data.isPro === true || data.tier === 'pro') && !isExpired;
        
        onUpdate({ 
          credits: data.credits ?? 5,
          isPro, 
          tier: data.tier || (isPro ? 'pro' : 'free'),
          expiresAt: data.expiresAt, // Pass through the raw ISO string for the modal to parse
          cancelAtPeriodEnd: data.cancelAtPeriodEnd ?? false
        });
      } else {
        onUpdate({ credits: 5, isPro: false, tier: 'free' });
      }
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

/**
 * Toggles the "Cancel at Period End" state.
 */
export async function toggleSubscriptionCancellation(uid: string, shouldCancel: boolean): Promise<boolean> {
  const userRef = doc(db, "users", uid);
  try {
    await updateDoc(userRef, {
      cancelAtPeriodEnd: shouldCancel
    });
    return true;
  } catch (error) {
    console.error("Failed to update subscription status:", error);
    return false;
  }
}

export async function deductCredit(uid: string): Promise<boolean> {
  if (!uid || uid.startsWith("W6Way")) return false;
  const userRef = doc(db, "users", uid);
  try {
    await updateDoc(userRef, {
      credits: increment(-1)
    });
    return true;
  } catch (error) {
    console.error("Failed to deduct credit:", error);
    return false;
  }
}

export async function grantCredits(uid: string, amount: number): Promise<void> {
  if (!uid || uid.startsWith("W6Way")) return;
  const userRef = doc(db, "users", uid);
  try {
    await updateDoc(userRef, {
      credits: increment(amount)
    });
  } catch (e) {
    console.error("Grant credits failed:", e);
  }
}
