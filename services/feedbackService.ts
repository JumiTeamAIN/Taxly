
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebaseInit"; // Import the already initialized Firestore db instance

/**
 * Sends feedback to the Taxly team via Cloud Firestore.
 */
export async function submitFeedback(data: any): Promise<boolean> {
  console.log("Saving feedback to Firestore...");
  
  try {
    // Reuse the db instance from firebaseInit.ts to ensure consistent config (like long polling)
    const feedbackRef = collection(db, "feedback");
    
    await addDoc(feedbackRef, {
      ...data,
      timestamp: serverTimestamp(),
      recipient: 'jumi@teamain.org',
      platform: 'web-beta'
    });

    console.log("Feedback saved successfully!");
    return true;
  } catch (error) {
    console.error("Firestore Feedback Submission Error:", error);
    return false;
  }
}
