
import { 
  getAuth, 
  signOut, 
  onAuthStateChanged,
  User as users,
  signInAnonymously,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  setPersistence,
  browserLocalPersistence,
  GoogleAuthProvider,
  signInWithPopup,
  updateProfile
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import app, { db } from "../firebaseInit";

const auth = getAuth(app);

setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.error("Auth persistence error:", err);
});

/**
 * Aggressive purge of all local auth state and persistent identifiers.
 */
export async function clearAuthCache(): Promise<void> {
  console.log("Commencing NUCLEAR session purge...");
  try {
    await signOut(auth);
    localStorage.clear();
    sessionStorage.clear();
    
    // Explicitly target firebase keys in storage
    const keys = Object.keys(localStorage);
    keys.forEach(key => {
      if (key.includes('firebase') || key.includes('taxly') || key.includes('auth')) {
        localStorage.removeItem(key);
      }
    });

    console.log("Nuclear purge complete.");
  } catch (error) {
    console.error("Error during session purge:", error);
  }
}

// AUTO-PROVISIONING HELPER
async function ensureusersProfile(user: users) {
  try {
    const usersRef = doc(db, "users", user.uid);
    const usersSnap = await getDoc(usersRef);

    if (!usersSnap.exists()) {
      console.log("Creating missing profile for:", user.uid);
      await setDoc(usersRef, {
        credits: 10,
        isPro: false,
        email: user.email || "anonymous",
        createdAt: new Date().toISOString()
      });
    }
  } catch (err) {
    console.error("Profile creation failed:", err);
  }
}

/**
 * Handles both Login and Signup. If a fullName is provided, it updates the profile on creation.
 */
export async function authenticateWithEmail(email: string, pass: string, fullName?: string): Promise<users | null> {
  try {
    if (auth.currentUser) await signOut(auth);
    
    let user: users;
    try {
      // Try logging in first
      const cred = await signInWithEmailAndPassword(auth, email, pass);
      user = cred.user;
      
      // If logging into an existing account and name was provided but is missing in profile, update it
      if (fullName && !user.displayName) {
        await updateProfile(user, { displayName: fullName });
      }
    } catch (error: any) {
      // If account doesn't exist, create it
      if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential' || error.code === 'auth/invalid-email') {
        const newCred = await createUserWithEmailAndPassword(auth, email, pass);
        user = newCred.user;
        
        if (fullName) {
          await updateProfile(user, { displayName: fullName });
        }
      } else {
        throw error;
      }
    }

    await ensureusersProfile(user);
    return user;
  } catch (error: any) {
    console.error("Login Pipeline Error:", error);
    throw error;
  }
}

export async function loginWithGoogle(): Promise<users | null> {
  const provider = new GoogleAuthProvider();
  try {
    if (auth.currentUser) await signOut(auth);
    const result = await signInWithPopup(auth, provider);
    if (result.user) await ensureusersProfile(result.user);
    return result.user;
  } catch (error) {
    console.error("Google Login Error:", error);
    return null;
  }
}

export async function loginAnonymously(): Promise<users | null> {
  if (auth.currentUser) return auth.currentUser as users;
  try {
    const result = await signInAnonymously(auth);
    return result.user;
  } catch (error) {
    console.error("Anon Login Error:", error);
    return null;
  }
}

export async function logout(): Promise<void> {
  await signOut(auth);
  localStorage.removeItem('taxly_active_session');
}

export function onAuthChange(callback: (user: users | null) => void) {
  return onAuthStateChanged(auth, callback);
}

export async function checkProStatus(user: users | null): Promise<boolean> {
  if (!user || user.uid.startsWith("W6Way")) return false;
  try {
    const usersRef = doc(db, "users", user.uid);
    const usersSnap = await getDoc(usersRef);
    if (usersSnap.exists()) {
      const data = usersSnap.data();
      return data.isPro === true || data.tier === 'pro';
    }
    return false;
  } catch (e) {
    return false;
  }
}

export function redirectToStripe(email?: string) {
  const STRIPE_PRO_URL = 'https://buy.stripe.com/8x214mh1pglpbV56uH';
  const checkoutUrl = email 
    ? `${STRIPE_PRO_URL}?prefilled_email=${encodeURIComponent(email)}`
    : STRIPE_PRO_URL;
  window.location.assign(checkoutUrl);
}
