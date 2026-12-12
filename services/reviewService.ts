
import { 
  collection, 
  addDoc, 
  getDocs, 
  query, 
  orderBy, 
  limit, 
  serverTimestamp, 
  Timestamp 
} from "firebase/firestore";
import { db } from "../firebaseInit";
import { Review } from "../types";

const REVIEWS_COLLECTION = "public_reviews";

export async function submitPublicReview(review: Omit<Review, 'id' | 'timestamp'>): Promise<boolean> {
  try {
    const reviewsRef = collection(db, REVIEWS_COLLECTION);
    await addDoc(reviewsRef, {
      ...review,
      timestamp: serverTimestamp(),
    });
    return true;
  } catch (error) {
    console.error("Failed to submit review:", error);
    return false;
  }
}

export async function getRecentReviews(count: number = 20): Promise<Review[]> {
  try {
    const reviewsRef = collection(db, REVIEWS_COLLECTION);
    const q = query(reviewsRef, orderBy("timestamp", "desc"), limit(count));
    const snapshot = await getDocs(q);
    
    return snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        ...data,
        id: doc.id,
        timestamp: data.timestamp ? (data.timestamp as Timestamp).toDate() : new Date(),
      } as Review;
    });
  } catch (error) {
    console.error("Error fetching reviews:", error);
    return [];
  }
}
