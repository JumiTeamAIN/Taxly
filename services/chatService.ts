import { db } from "../firebaseInit";
import { 
  collection, 
  addDoc, 
  getDocs, 
  query, 
  orderBy, 
  writeBatch, 
  serverTimestamp, 
  Timestamp 
} from "firebase/firestore";
import { ChatMessage } from "../types";

export async function saveMessage(userId: string, message: ChatMessage) {
  if (!userId || userId.startsWith("W6Way")) return; 
  
  try {
    const historyRef = collection(db, "users", userId, "chatHistory");
    
    const { id, ...messageData } = message;
    
    // --- SANITIZER FIX ---
    // Firestore explodes if 'image' is undefined. We must force it to null.
    const cleanData = {
        ...messageData,
        image: message.image === undefined ? null : message.image
    };

    await addDoc(historyRef, {
      ...cleanData,
      timestamp: serverTimestamp(),
    });
  } catch (e) {
    console.error("Failed to persist message to cloud:", e);
  }
}

export async function loadChatHistory(userId: string): Promise<ChatMessage[]> {
  if (!userId) return [];
  
  try {
    const historyRef = collection(db, "users", userId, "chatHistory");
    const q = query(historyRef, orderBy("timestamp", "asc"));
    const snapshot = await getDocs(q);
    
    return snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        ...data,
        id: doc.id,
        timestamp: data.timestamp ? (data.timestamp as Timestamp).toDate() : new Date(),
      } as ChatMessage;
    });
  } catch (e) {
    console.error("Error loading chat history:", e);
    return [];
  }
}

export async function clearChatHistory(userId: string) {
  if (!userId) return;
  
  try {
    const historyRef = collection(db, "users", userId, "chatHistory");
    const snapshot = await getDocs(historyRef);
    
    if (snapshot.empty) return;

    const batch = writeBatch(db);
    snapshot.docs.forEach(doc => {
      batch.delete(doc.ref);
    });
    
    await batch.commit();
    console.log("Cloud chat history wiped.");
  } catch (e) {
    console.error("Error clearing chat history:", e);
  }
}