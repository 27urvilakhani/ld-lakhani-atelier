import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
  updateDoc,
  serverTimestamp
} from 'firebase/firestore';

// ============================================================================
// 1. FIREBASE CONFIGURATION (PASTE YOUR API KEY ON LINE 18)
// ============================================================================
export const firebaseConfig = {
  apiKey: "AIzaSyAd3BLzAMlTniYsjOJbKChTT0Ieujrk0XE",
  authDomain: "lakhani-atelier.firebaseapp.com",
  projectId: "lakhani-atelier",
  storageBucket: "lakhani-atelier.firebasestorage.app",
  messagingSenderId: "90364610120",
  appId: "1:90364610120:web:76e65cce3619cb452c7a7d"
};

export const PLATFORM_ADMIN_EMAILS = [
  "dharmeshlakhani01@gmail.com",
  "urvi44425@gmail.com"
];

export const DEFAULT_BUSINESS_ID = "lakhani-atelier-main";
export const DEFAULT_BUSINESS_CODE = "LAKH-001";

export const isFirebaseConfigured = true ;
export const app = isFirebaseConfigured ? initializeApp(firebaseConfig) : null;
export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;

// ============================================================================
// 2. SAFE ONE-TIME MIGRATION FOR EXISTING LAKHANI ATELIER DATA
// ============================================================================
export async function ensureDefaultLakhaniBusiness(currentUser) {
  if (!db || !currentUser) return;

  const bizRef = doc(db, "businesses", DEFAULT_BUSINESS_ID);
  const bizSnap = await getDoc(bizRef);

  // Create the default approved Lakhani Atelier business record if not created yet
  if (!bizSnap.exists()) {
    await setDoc(bizRef, {
      businessId: DEFAULT_BUSINESS_ID,
      businessCode: DEFAULT_BUSINESS_CODE,
      ownerUid: currentUser.uid,
      ownerName: "Dharmesh Lakhani",
      ownerPhone: "",
      businessName: "LD Lakhani Atelier",
      city: "Mumbai",
      address: "Lakhani Atelier Flagship Studio",
      contactPhone: "",
      logoDataUrl: "",
      brandColor: "#5c1218",
      services: [
        { name: "Bridal Lehenga", price: "" },
        { name: "Saree Blouse", price: "" },
        { name: "Salwar Kameez / Suit", price: "" },
        { name: "Anarkali Suit", price: "" }
      ],
      verificationStatus: "Approved",
      adminNote: "Founding Atelier Business",
      createdAt: serverTimestamp()
    });
  }

  // Attach businessId to any legacy orders that don't have one yet (preserves all existing orders!)
  const ordersSnap = await getDocs(collection(db, "orders"));
  for (const orderDoc of ordersSnap.docs) {
    const data = orderDoc.data();
    if (!data.businessId) {
      await updateDoc(doc(db, "orders", orderDoc.id), {
        businessId: DEFAULT_BUSINESS_ID
      });
    }
  }
}