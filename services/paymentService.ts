
import { doc, runTransaction } from "firebase/firestore";
import { db } from "../firebaseInit";

/**
 * Persists Pro status and initializes credits in Firestore using a transaction.
 * Sets an expiration date exactly 1 year from the purchase date.
 */
export async function upgradeusersToPro(uid: string, sessionId: string) {
  const userRef = doc(db, "users", uid);
  const sessionRef = doc(db, "processed_sessions", sessionId);

  try {
    const success = await runTransaction(db, async (transaction) => {
      // 1. Check if this specific Stripe session has already been processed
      const sessionDoc = await transaction.get(sessionRef);
      if (sessionDoc.exists()) {
        console.warn("This payment session has already been processed.");
        return false; 
      }

      // 2. Read the user document to check for existing manual credit overrides
      const userDoc = await transaction.get(userRef);
      let initialCredits = 500;
      
      if (userDoc.exists()) {
        const userData = userDoc.data();
        if (userData.credits !== undefined && userData.credits !== null && userData.credits > 0) {
          initialCredits = userData.credits;
        }
      }

      // 3. Mark the session as processed
      transaction.set(sessionRef, { 
        uid, 
        processedAt: new Date(),
        sessionId: sessionId
      });

      // 4. Update user to Pro status with 1-year expiration
      const now = new Date();
      const oneYearFromNow = new Date();
      oneYearFromNow.setFullYear(now.getFullYear() + 1);

      transaction.set(userRef, { 
        tier: 'pro', 
        isPro: true,
        credits: initialCredits,
        expiresAt: oneYearFromNow.toISOString(), // Standard ISO format for simple frontend parsing
        cancelAtPeriodEnd: false,
        purchasedAt: now.toISOString()
      }, { merge: true });

      return true;
    });
    
    if (success) {
      localStorage.setItem(`taxly_pro_${uid}`, 'true');
    }
    return success;
  } catch (error) {
    console.error("Error in Pro activation transaction:", error);
    return false;
  }
}
