import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, signOut, sendEmailVerification } from 'firebase/auth';
import { doc, onSnapshot, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import WhatsAppVerifyGate from './components/WhatsAppVerifyGate';
import {
  LogOut,
  Clock,
  XCircle,
  AlertTriangle,
  ArrowLeft,
  MailCheck,
  RefreshCw,
  Upload,
  CheckCircle2
} from 'lucide-react';
import {
  auth,
  db,
  PLATFORM_ADMIN_EMAILS,
  DEFAULT_BUSINESS_ID,
  ensureDefaultLakhaniBusiness
} from './firebase';
import { generateAtelierUserId, compressImageFile } from './utils/helpers';
import AuthAndOnboarding from './pages/AuthAndOnboarding';
import PlatformAdminPanel from './pages/PlatformAdminPanel';
import TailorWorkspace from './pages/TailorWorkspace';
import CustomerHome from './pages/CustomerHome';
import BrandLogo from './components/BrandLogo';

export default function App() {
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [tailorBusiness, setTailorBusiness] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [adminViewingLakhani, setAdminViewingLakhani] = useState(false);

  // Additional Info submission state (for Tailor under AdditionalInfoRequired)
  const [additionalInfoNote, setAdditionalInfoNote] = useState("");
  const [additionalInfoDoc, setAdditionalInfoDoc] = useState("");
  const [submittingInfo, setSubmittingInfo] = useState(false);

  useEffect(() => {
    if (!auth) {
      setAuthLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthLoading(false);

      if (u && db) {
        const isPlatAdmin = PLATFORM_ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(
          (u.email || "").toLowerCase()
        );
        if (isPlatAdmin) {
          await ensureDefaultLakhaniBusiness(u);
        }
        const userRef = doc(db, "users", u.uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          await setDoc(userRef, {
            uid: u.uid,
            atelierUserId: generateAtelierUserId(),
            fullName: u.displayName || u.email.split("@")[0],
            email: u.email.toLowerCase(),
            phone: "",
            phoneVerified: false,
            role: isPlatAdmin ? "platform_admin" : "customer",
            businessId: isPlatAdmin ? DEFAULT_BUSINESS_ID : "",
            connectedBusinessIds: isPlatAdmin ? [] : [DEFAULT_BUSINESS_ID],
            createdAt: serverTimestamp()
          });
        }
      }
    });
    return () => unsub();
  }, []);

  // Live listener for current user's profile
  useEffect(() => {
    if (!user || !db) {
      setUserProfile(null);
      return;
    }
    const unsub = onSnapshot(doc(db, "users", user.uid), (snap) => {
      if (snap.exists()) {
        setUserProfile(snap.data());
      }
    });
    return () => unsub();
  }, [user]);

  // Live listener for Tailor's Business (or LD Lakhani Atelier when Platform Admin opens it)
  useEffect(() => {
    if (!user || !db) {
      setTailorBusiness(null);
      return;
    }
    const isPlatAdmin = PLATFORM_ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(
      (user.email || "").toLowerCase()
    );
    const targetBizId = isPlatAdmin
      ? DEFAULT_BUSINESS_ID
      : userProfile?.role === "tailor"
        ? userProfile.businessId
        : null;

    if (!targetBizId) {
      setTailorBusiness(null);
      return;
    }

    const unsub = onSnapshot(doc(db, "businesses", targetBizId), (snap) => {
      if (snap.exists()) {
        setTailorBusiness({ id: snap.id, ...snap.data() });
      }
    });
    return () => unsub();
  }, [user, userProfile]);

  const handleResubmitInfo = async (e) => {
    e.preventDefault();
    if (!tailorBusiness?.id) return;
    if (!additionalInfoNote.trim() && !additionalInfoDoc) {
      alert("Please enter details or upload an updated proof image.");
      return;
    }
    setSubmittingInfo(true);
    try {
      await updateDoc(doc(db, "businesses", tailorBusiness.id), {
        tailorReply: additionalInfoNote.trim(),
        ...(additionalInfoDoc ? { verificationDocUrl: additionalInfoDoc } : {}),
        verificationStatus: "Pending",
        resubmittedAt: serverTimestamp()
      });
      setAdditionalInfoNote("");
      setAdditionalInfoDoc("");
      alert("Additional info submitted! Our team will review it shortly.");
    } catch (err) {
      alert(err.message || "Could not submit additional info.");
    } finally {
      setSubmittingInfo(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#f6efe6]/50 flex items-center justify-center text-[#5c1218] text-sm font-medium">
        Loading LD Lakhani Atelier Platform...
      </div>
    );
  }

  if (!user) {
    return <AuthAndOnboarding />;
  }

  const isPlatformAdmin =
    PLATFORM_ADMIN_EMAILS.map((e) => e.toLowerCase()).includes((user.email || "").toLowerCase()) ||
    userProfile?.role === "platform_admin";

  const isTailor = userProfile?.role === "tailor";

  // Gmail verification gate for newly registered non-admin users
  if (!isPlatformAdmin && !user.emailVerified) {
    return (
      <div className="min-h-screen bg-[#faf7f2] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl border border-[#5c1218]/20 p-8 text-center space-y-4 shadow-lg">
          <MailCheck className="w-10 h-10 text-[#5c1218] mx-auto" />
          <h2 className="text-xl font-serif font-bold text-stone-900">Verify Your Email</h2>
          <p className="text-xs text-stone-500">
            Click the verification link sent to <strong>{user.email}</strong> to activate your
            account.
          </p>
          <div className="flex flex-col gap-2 pt-2">
            <button
              onClick={async () => {
                await user.reload();
                if (auth.currentUser?.emailVerified) window.location.reload();
                else alert("Not verified yet—check your Gmail inbox or Spam folder.");
              }}
              className="py-2.5 rounded-xl bg-[#5c1218] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              I Have Verified My Email
            </button>
            <button
              onClick={async () => {
                try {
                  await sendEmailVerification(user);
                  alert("Verification link resent!");
                } catch (err) {
                  alert(err.message);
                }
              }}
              className="py-2 rounded-xl border border-stone-300 text-xs font-semibold"
            >
              Resend Link
            </button>
            <button
              onClick={() => signOut(auth)}
              className="text-xs text-stone-500 hover:underline pt-1"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

// Wait for Firestore user profile before checking WhatsApp verification
  if (!isPlatformAdmin && !userProfile) {
    return (
      <div className="min-h-screen bg-[#f6efe6]/50 flex items-center justify-center text-[#5c1218] text-sm font-medium">
        Loading your account profile...
      </div>
    );
  }

  // Require WhatsApp verification for both Tailors and Customers
  if (!isPlatformAdmin && userProfile?.phoneVerified !== true) {
    return (
      <WhatsAppVerifyGate
        userData={userProfile}
        businessName={tailorBusiness?.businessName}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#faf7f2] text-stone-900">
      {/* Global Top Navigation */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center shrink-0 overflow-hidden h-10 max-h-10">
              <BrandLogo compact businessName="LD Lakhani Atelier" />
            </div>
            <span className="hidden sm:inline-block text-[10px] uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-[#f6efe6] text-[#5c1218] font-bold">
              {isPlatformAdmin
                ? "Platform Admin"
                : isTailor
                  ? tailorBusiness?.businessName || "Tailor Business"
                  : "Customer Account"}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline text-xs text-stone-500">{user.email}</span>
            <button
              onClick={() => signOut(auth)}
              className="px-3.5 py-1.5 rounded-xl border border-stone-300 hover:bg-stone-50 text-xs font-semibold flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* ROUTE 1: PLATFORM ADMIN */}
      {isPlatformAdmin ? (
        adminViewingLakhani && tailorBusiness ? (
          <div>
            <div className="max-w-6xl mx-auto px-4 pt-4">
              <button
                onClick={() => setAdminViewingLakhani(false)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5c1218] hover:underline"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Platform Admin Approvals
              </button>
            </div>
            <TailorWorkspace business={tailorBusiness} user={user} userProfile={userProfile} />
          </div>
        ) : (
          <PlatformAdminPanel onOpenLakhaniWorkspace={() => setAdminViewingLakhani(true)} />
        )
      ) : isTailor ? (
        /* ROUTE 2: TAILOR / BUSINESS OWNER (ENFORCES APPROVAL STATUS GATE) */
        !tailorBusiness ? (
          <div className="p-12 text-center text-sm text-stone-500">
            Loading your business profile...
          </div>
        ) : tailorBusiness.verificationStatus === "Approved" ? (
          <TailorWorkspace business={tailorBusiness} user={user} userProfile={userProfile} />
        ) : (
          <div className="max-w-lg mx-auto px-4 py-14">
            <div className="bg-white rounded-3xl border border-stone-200 p-8 text-center space-y-4 shadow-md">
              {tailorBusiness.verificationStatus === "Rejected" ? (
                <XCircle className="w-12 h-12 text-red-600 mx-auto" />
              ) : tailorBusiness.verificationStatus === "AdditionalInfoRequired" ? (
                <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto" />
              ) : (
                <Clock className="w-12 h-12 text-blue-600 mx-auto" />
              )}

              <h2 className="text-xl font-serif font-bold text-stone-900">
                Business Status: {tailorBusiness.verificationStatus}
              </h2>
              <p className="text-xs text-stone-600 leading-relaxed">
                Your application for <strong>{tailorBusiness.businessName}</strong> is currently{" "}
                <strong>{tailorBusiness.verificationStatus}</strong>. Active workshop features will
                unlock automatically once approved by the Platform Admin.
              </p>

              {tailorBusiness.adminNote && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 text-left">
                  <strong>Admin Remark:</strong> {tailorBusiness.adminNote}
                </div>
              )}

              {/* SUBMIT ADDITIONAL INFO FORM */}
              {tailorBusiness.verificationStatus === "AdditionalInfoRequired" && (
                <form
                  onSubmit={handleResubmitInfo}
                  className="mt-4 text-left space-y-3 bg-stone-50 p-4 rounded-2xl border border-stone-200"
                >
                  <p className="text-xs font-bold uppercase tracking-wider text-[#5c1218]">
                    Submit Requested Additional Info
                  </p>

                  <textarea
                    rows={3}
                    value={additionalInfoNote}
                    onChange={(e) => setAdditionalInfoNote(e.target.value)}
                    placeholder="Type the requested details, clarification, or shop address/phone info..."
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs bg-white"
                  />

                  <label className="flex items-center justify-center gap-2 p-2.5 rounded-xl border border-dashed border-[#5c1218]/40 bg-white text-xs font-semibold text-[#5c1218] cursor-pointer hover:bg-[#f6efe6]">
                    {additionalInfoDoc ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        Updated Proof Attached ✓
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4" />
                        Upload Updated Verification Proof (Optional)
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) setAdditionalInfoDoc(await compressImageFile(f, 900, 0.72));
                      }}
                      className="hidden"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={submittingInfo}
                    className="w-full py-2.5 rounded-xl bg-[#5c1218] hover:bg-[#470d12] text-white text-xs font-semibold"
                  >
                    {submittingInfo ? "Submitting..." : "Submit Additional Info for Review"}
                  </button>
                </form>
              )}
            </div>
          </div>
        )
      ) : (
        /* ROUTE 3: COMBINED CUSTOMER HOME */
        <CustomerHome user={user} userProfile={userProfile} />
      )}
    </div>
  );
}