import React, { useState } from 'react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signOut,
  updateProfile
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  addDoc,
  collection,
  serverTimestamp
} from 'firebase/firestore';
import {
  Scissors,
  UserCheck,
  ShieldCheck,
  MailCheck,
  AlertCircle,
  Upload,
  CheckCircle2,
  RefreshCw,
  Eye,
  EyeOff
} from 'lucide-react';
import { auth, db, PLATFORM_ADMIN_EMAILS, DEFAULT_BUSINESS_ID } from '../firebase';
import { generateAtelierUserId, generateBusinessCode, compressImageFile } from '../utils/helpers';
import BrandLogo from '../components/BrandLogo';

function normalizeIndianPhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  return digits;
}

function isValidIndianPhone(raw) {
  return /^[6-9]\d{9}$/.test(normalizeIndianPhone(raw));
}

export default function AuthAndOnboarding() {
  const [selectedPortal, setSelectedPortal] = useState("customer"); // "customer" | "tailor" | "admin"
  const [mode, setMode] = useState("signin"); // "signin" | "signup"

  // Common Auth Fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");

  // Tailor Business Registration Fields
  const [businessName, setBusinessName] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [brandColor, setBrandColor] = useState("#5c1218");
  const [logoDataUrl, setLogoDataUrl] = useState("");
  const [verificationDocUrl, setVerificationDocUrl] = useState("");

  // Non-legal business proof
  const [shopAddress, setShopAddress] = useState("");
  const [shopPincode, setShopPincode] = useState("");
  const [businessProofUrl, setBusinessProofUrl] = useState("");
  const [instagramHandle, setInstagramHandle] = useState("");
  const [mapsLink, setMapsLink] = useState("");

  // UI & Verification State
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [pendingVerificationUser, setPendingVerificationUser] = useState(null);

  const handlePortalSwitch = (portal) => {
    setSelectedPortal(portal);
    setError("");
    if (portal === "admin") {
      setMode("signin");
    }
  };

  const handleFileUpload = async (e, setter, maxDim = 900) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, maxDim, 0.72);
      setter(compressed);
    } catch {
      setError("Could not read image file. Please try a smaller JPG or PNG.");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const cleanEmail = email.trim().toLowerCase();
    const adminList = PLATFORM_ADMIN_EMAILS.map((m) => m.toLowerCase());
    const isPlatAdmin = adminList.includes(cleanEmail);

    if (!cleanEmail || !password) {
      setError("Email and password are required.");
      return;
    }

    if (selectedPortal === "admin" && !isPlatAdmin) {
      setError("Access denied: This portal is restricted to authorized Platform Admin accounts.");
      return;
    }

    const cleanPhone = normalizeIndianPhone(phone);

    if (mode === "signup") {
      if (!fullName.trim()) {
        setError("Full name is required.");
        return;
      }
      if (!isValidIndianPhone(phone)) {
        setError("Please enter a valid 10-digit Indian mobile number (starting with 6-9).");
        return;
      }
      if (selectedPortal === "tailor") {
        if (!businessName.trim() || !city.trim() || !address.trim()) {
          setError("Business Name, City, and Shop Address are mandatory for Tailor registration.");
          return;
        }
        if (!verificationDocUrl) {
          setError("Please upload a Business Verification Proof (Shop Act, GST, Visiting Card, or Shop Photo).");
          return;
        }
      }
    }

    setLoading(true);
    try {
      if (mode === "signin") {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);

        const userSnap = await getDoc(doc(db, "users", cred.user.uid));
        const existingRole = userSnap.exists() ? userSnap.data().role : null;

        if (selectedPortal === "tailor" && existingRole && existingRole !== "tailor" && !isPlatAdmin) {
          await signOut(auth);
          setError("This email is registered as a Customer account. Please select the Customer Login tab.");
          setLoading(false);
          return;
        }

        if (!isPlatAdmin && !cred.user.emailVerified) {
          setPendingVerificationUser(cred.user);
        }
      } else {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(cred.user, { displayName: fullName.trim() });

        const finalRole = isPlatAdmin
          ? "platform_admin"
          : selectedPortal === "tailor"
            ? "tailor"
            : "customer";
        let createdBusinessId = "";

        if (finalRole === "tailor") {
          const bizCode = generateBusinessCode(businessName);
          const bizRef = await addDoc(collection(db, "businesses"), {
            businessName: businessName.trim(),
            businessCode: bizCode,
            ownerUid: cred.user.uid,
            ownerName: fullName.trim(),
            ownerEmail: cleanEmail,
            ownerPhone: cleanPhone,
            contactPhone: cleanPhone,
            phone: cleanPhone,
            shopAddress: (shopAddress || address).trim(),
            shopPincode: shopPincode.trim(),
            businessProofPhoto: businessProofUrl || verificationDocUrl,
            instagramHandle: instagramHandle.trim(),
            mapsLink: mapsLink.trim(),
            city: city.trim(),
            address: address.trim(),
            brandColor: brandColor || "#5c1218",
            logoDataUrl: logoDataUrl || "",
            verificationDocUrl,
            verificationStatus: "Pending",
            adminNote: "",
            services: [
              { name: "Designer Blouse", price: "" },
              { name: "Salwar / Kurta Set", price: "" },
              { name: "Bridal Lehenga", price: "" }
            ],
            createdAt: serverTimestamp()
          });
          createdBusinessId = bizRef.id;
        } else if (isPlatAdmin) {
          createdBusinessId = DEFAULT_BUSINESS_ID;
        }

        await setDoc(doc(db, "users", cred.user.uid), {
          uid: cred.user.uid,
          atelierUserId: generateAtelierUserId(),
          fullName: fullName.trim(),
          email: cleanEmail,
          phone: cleanPhone,
          role: finalRole,
          businessId: createdBusinessId,
          connectedBusinessIds: finalRole === "customer" ? [DEFAULT_BUSINESS_ID] : [],
          createdAt: serverTimestamp()
        });

        if (!isPlatAdmin) {
          try {
            await sendEmailVerification(cred.user);
          } catch (mailErr) {
            if (mailErr.code === "auth/too-many-requests") {
              setError("Account created, but email sending is paused briefly. Please wait a few minutes before clicking Resend.");
            } else {
              setError(mailErr.message.replace("Firebase: ", ""));
            }
          }
          setPendingVerificationUser(cred.user);
        }
      }
    } catch (err) {
      setError(err.message.replace("Firebase: ", ""));
    } finally {
      setLoading(false);
    }
  };

  if (pendingVerificationUser) {
    return (
      <div className="min-h-screen bg-[#faf7f2] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl border border-[#5c1218]/20 p-8 shadow-xl text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-[#f6efe6] text-[#5c1218] flex items-center justify-center mx-auto">
            <MailCheck className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-serif font-bold text-stone-900">
            Verify Your Email
          </h2>
          <p className="text-xs text-stone-600 leading-relaxed">
            Click the verification link sent to <strong>{pendingVerificationUser.email}</strong> to
            activate your account (check your Spam or Promotions folder if you don&apos;t see it).
          </p>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}

          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={async () => {
                setError("");
                await pendingVerificationUser.reload();
                if (!auth.currentUser?.emailVerified) {
                  setError("Email is not verified yet. Please click the link in your Gmail first.");
                  return;
                }
                window.location.reload();
              }}
              className="w-full py-3 rounded-xl bg-[#5c1218] hover:bg-[#470d12] text-white text-xs font-semibold flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              I Have Verified My Email — Continue
            </button>
            <button
              type="button"
              onClick={async () => {
                setError("");
                try {
                  await sendEmailVerification(pendingVerificationUser);
                  alert("Verification email resent! Please check your inbox and Spam folder.");
                } catch (err) {
                  if (err.code === "auth/too-many-requests") {
                    setError("Too many requests. Please wait a few minutes before resending.");
                  } else {
                    setError(err.message.replace("Firebase: ", ""));
                  }
                }
              }}
              className="w-full py-2.5 rounded-xl border border-stone-300 text-xs font-semibold text-stone-700 hover:bg-stone-50"
            >
              Resend Verification Email
            </button>
            <button
              type="button"
              onClick={async () => {
                await signOut(auth);
                setPendingVerificationUser(null);
              }}
              className="text-xs text-stone-500 hover:underline pt-1"
            >
              Back to Sign In
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#faf7f2] flex items-center justify-center p-4 py-10">
      <div className="max-w-xl w-full bg-white rounded-3xl border border-[#5c1218]/20 shadow-xl overflow-hidden">
        <BrandLogo />

        <div className="p-6 sm:p-8 space-y-5">
          {/* 3-ROLE LOGIN PORTAL SELECTOR */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-2 text-center">
              Choose Your Login Portal
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => handlePortalSwitch("customer")}
                className={`p-3 rounded-2xl border text-center transition ${
                  selectedPortal === "customer"
                    ? "border-[#5c1218] bg-[#f6efe6] text-[#5c1218] shadow-2xs"
                    : "border-stone-200 text-stone-600 hover:bg-stone-50"
                }`}
              >
                <UserCheck className="w-4 h-4 mx-auto mb-1" />
                <p className="text-xs font-bold">Customer</p>
                <p className="text-[10px] text-stone-500 mt-0.5">Track & Book</p>
              </button>

              <button
                type="button"
                onClick={() => handlePortalSwitch("tailor")}
                className={`p-3 rounded-2xl border text-center transition ${
                  selectedPortal === "tailor"
                    ? "border-[#5c1218] bg-[#f6efe6] text-[#5c1218] shadow-2xs"
                    : "border-stone-200 text-stone-600 hover:bg-stone-50"
                }`}
              >
                <Scissors className="w-4 h-4 mx-auto mb-1" />
                <p className="text-xs font-bold">Tailor / Studio</p>
                <p className="text-[10px] text-stone-500 mt-0.5">Manage Shop</p>
              </button>

              <button
                type="button"
                onClick={() => handlePortalSwitch("admin")}
                className={`p-3 rounded-2xl border text-center transition ${
                  selectedPortal === "admin"
                    ? "border-[#5c1218] bg-[#f6efe6] text-[#5c1218] shadow-2xs"
                    : "border-stone-200 text-stone-600 hover:bg-stone-50"
                }`}
              >
                <ShieldCheck className="w-4 h-4 mx-auto mb-1" />
                <p className="text-xs font-bold">Platform Admin</p>
                <p className="text-[10px] text-stone-500 mt-0.5">Approvals & HQ</p>
              </button>
            </div>
          </div>

          {/* Sign In / Create Account Switch (Admin is Sign-In only) */}
          {selectedPortal !== "admin" ? (
            <div className="grid grid-cols-2 bg-stone-100 p-1 rounded-xl text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setError("");
                }}
                className={`py-2 rounded-lg transition ${
                  mode === "signin" ? "bg-white text-stone-900 shadow-2xs" : "text-stone-600"
                }`}
              >
                Sign In ({selectedPortal === "tailor" ? "Tailor" : "Customer"})
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError("");
                }}
                className={`py-2 rounded-lg transition ${
                  mode === "signup" ? "bg-white text-stone-900 shadow-2xs" : "text-stone-600"
                }`}
              >
                Create {selectedPortal === "tailor" ? "Tailor" : "Customer"} Account
              </button>
            </div>
          ) : (
            <div className="bg-[#fbf8f3] border border-[#5c1218]/20 rounded-xl px-4 py-2.5 text-center text-xs text-[#5c1218] font-semibold">
              Platform Admin Portal — Business Verification & LD Lakhani Atelier HQ
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && selectedPortal !== "admin" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Priya Mehta"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Mobile / WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit phone number"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                {selectedPortal === "admin" ? "Admin Email Address *" : "Gmail / Email Address *"}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={selectedPortal === "admin" ? "admin@gmail.com" : "you@gmail.com"}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Password *</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-stone-300 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-800 transition-transform active:scale-90"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Tailor / Business Onboarding Section */}
            {mode === "signup" && selectedPortal === "tailor" && (
              <div className="border-t border-stone-200 pt-4 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#5c1218]">
                  Tailoring Business Verification Details
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Business / Studio Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="e.g. Royal Stitch Couture"
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">City *</label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Ahmedabad"
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Full Shop Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Shop no., Street, Landmark"
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Brand Theme Color
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={brandColor}
                        onChange={(e) => setBrandColor(e.target.value)}
                        className="h-9 w-14 rounded-lg border border-stone-300 cursor-pointer"
                      />
                      <span className="text-xs font-mono text-stone-500">{brandColor}</span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Business Logo (Optional)
                    </label>
                    <label className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-dashed border-stone-300 text-xs font-medium text-stone-700 cursor-pointer hover:bg-stone-50">
                      <Upload className="w-3.5 h-3.5 text-[#5c1218]" />
                      {logoDataUrl ? "Logo Uploaded ✓" : "Upload Logo"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleFileUpload(e, setLogoDataUrl, 400)}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Business Verification Proof * (Shop Act, GST, Visiting Card, or Storefront Photo)
                  </label>
                  <label className="flex items-center justify-center gap-2 p-3 rounded-xl border border-dashed border-[#5c1218]/40 bg-[#fbf8f3] text-xs font-semibold text-[#5c1218] cursor-pointer hover:bg-[#f6efe6]">
                    {verificationDocUrl ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        Verification Document Attached ✓
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4" />
                        Upload Verification Proof Image *
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFileUpload(e, setVerificationDocUrl, 900)}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#5c1218] hover:bg-[#470d12] text-white text-sm font-semibold transition"
            >
              {loading
                ? "Please wait..."
                : mode === "signin"
                  ? `Sign In as ${
                      selectedPortal === "admin"
                        ? "Platform Admin"
                        : selectedPortal === "tailor"
                          ? "Tailor / Studio"
                          : "Customer"
                    }`
                  : selectedPortal === "tailor"
                    ? "Submit Business for Approval"
                    : "Create Customer Account"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}