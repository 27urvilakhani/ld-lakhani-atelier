import React, { useState, useEffect, useMemo } from 'react';
import {
  collection,
  query,
  where,
  getDocs,
  onSnapshot,
  doc,
  updateDoc,
  addDoc,
  arrayUnion,
  arrayRemove,
  serverTimestamp
} from 'firebase/firestore';
import {
  Store,
  Plus,
  Search,
  CheckCircle2,
  MapPin,
  Phone,
  ArrowRight,
  ArrowLeft,
  Unlink,
  Upload,
  AlertCircle,
  X,
  MessageCircle,
  Copy,
  Check,
  Bell,
  QrCode,
  Calendar,
  MessageSquare
} from 'lucide-react';
import { db } from '../firebase';
import {
  ORDER_STAGES,
  GARMENT_TYPES,
  BOTTOM_STYLES,
  UPPER_MEASUREMENT_FIELDS,
  LOWER_MEASUREMENT_FIELDS,
  EMPTY_MEASUREMENTS,
  sanitizeInchInput,
  validateDeliveryDate,
  validateMandatoryMeasurements
} from '../constants/tailoring';
import { compressImageFile, formatINR } from '../utils/helpers';
import TailorDummyDiagram from '../components/TailorDummyDiagram';
import AIStyleRecommender from '../components/AIStyleRecommender';
import BrandLogo from '../components/BrandLogo';
import { QrScannerModal, OrderQrModal } from '../components/QrCodeTools';
import AppointmentCalendar from '../components/AppointmentCalendar';
import InAppChat from '../components/InAppChat';

function getTodayISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function getMaxDateISO() {
  const d = new Date();
  return `${d.getFullYear() + 3}-12-31`;
}

export default function CustomerHome({ user, userProfile }) {
  const connectedIds = useMemo(
    () => (Array.isArray(userProfile?.connectedBusinessIds) ? userProfile.connectedBusinessIds : []),
    [userProfile]
  );

  const [activeTab, setActiveTab] = useState("home"); // "home" | "appointments" | "chat"
  const [connectedBusinesses, setConnectedBusinesses] = useState([]);
  const [orders, setOrders] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [activeBusinessId, setActiveBusinessId] = useState(null);

  // Notifications, QR Scanner & Order QR Pass
  const [showNotifDrawer, setShowNotifDrawer] = useState(false);
  const [seenNotifIds, setSeenNotifIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("seen_customer_notifs") || "[]");
    } catch {
      return [];
    }
  });
  const [showQrScanner, setShowQrScanner] = useState(false);
  const [qrOrderModalData, setQrOrderModalData] = useState(null);

  // Connect via Business Code State
  const [showConnectBox, setShowConnectBox] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [previewBiz, setPreviewBiz] = useState(null);
  const [codeError, setCodeError] = useState("");
  const [searchingCode, setSearchingCode] = useState(false);
  const [connecting, setConnecting] = useState(false);

  // New Order Form inside Selected Tailor Experience
  const [showOrderForm, setShowOrderForm] = useState(false);
  const [clientName, setClientName] = useState(userProfile?.fullName || user.displayName || "");
  const [clientPhone, setClientPhone] = useState(userProfile?.phone || "");
  const [clientWhatsApp, setClientWhatsApp] = useState(userProfile?.phone || "");
  const [garmentType, setGarmentType] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [notes, setNotes] = useState("");
  const [measurementMode, setMeasurementMode] = useState("manual");
  const [measurements, setMeasurements] = useState(EMPTY_MEASUREMENTS);
  const [measurementPhoto, setMeasurementPhoto] = useState("");
  const [referencePhoto, setReferencePhoto] = useState("");
  const [activeDummyField, setActiveDummyField] = useState("shoulder");
  const [formError, setFormError] = useState("");
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [copiedOrderId, setCopiedOrderId] = useState(null);

  useEffect(() => {
    if (userProfile?.fullName && !clientName) setClientName(userProfile.fullName);
    if (userProfile?.phone && !clientPhone) setClientPhone(userProfile.phone);
    if (userProfile?.phone && !clientWhatsApp) setClientWhatsApp(userProfile.phone);
  }, [userProfile]);

  useEffect(() => {
    const qBiz = query(collection(db, "businesses"), where("verificationStatus", "==", "Approved"));
    const unsub = onSnapshot(qBiz, (snap) => {
      const allApproved = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setConnectedBusinesses(allApproved.filter((b) => connectedIds.includes(b.id)));
    });
    return () => unsub();
  }, [connectedIds]);

  useEffect(() => {
    if (!user?.uid) return;
    const unsubOrders = onSnapshot(
      query(collection(db, "orders"), where("clientUid", "==", user.uid)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setOrders(list);
      }
    );

    const unsubAppts = onSnapshot(
      query(collection(db, "appointments"), where("clientUid", "==", user.uid)),
      (snap) => {
        setAppointments(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
    );

    return () => {
      unsubOrders();
      unsubAppts();
    };
  }, [user?.uid]);

  // CUSTOMER REMINDERS & NOTIFICATIONS
  const customerNotifications = useMemo(() => {
    const list = [];
    const today = getTodayISO(0);
    const inThreeDays = getTodayISO(3);

    orders.forEach((o) => {
      if (o.orderStatus === "Confirmed" && Number(o.totalAmount) > 0) {
        list.push({
          id: `confirmed-${o.id}`,
          type: "Order Confirmed",
          text: `Your ${o.garmentType} at ${o.businessName || "the studio"} has been confirmed for ${formatINR(o.totalAmount)}.`
        });
      } else if (o.deliveryDate && o.deliveryDate >= today && o.deliveryDate <= inThreeDays) {
        list.push({
          id: `due-${o.id}`,
          type: "Delivery Reminder",
          text: `Your ${o.garmentType} (${ORDER_STAGES[o.stage || 0]?.label}) is scheduled for delivery on ${o.deliveryDate}.`
        });
      }
    });

    appointments.forEach((a) => {
      if (a.status === "Confirmed" && a.date >= today) {
        list.push({
          id: `appt-${a.id}`,
          type: "Confirmed Visit",
          text: `${a.type} at ${a.businessName} confirmed for ${a.date} at ${a.timeSlot}.`
        });
      }
    });

    return list;
  }, [orders, appointments]);

  // Declared AFTER customerNotifications so there is no ReferenceError
  const unreadNotifCount = customerNotifications.filter(
    (n) => !n.read && !seenNotifIds.includes(n.id)
  ).length;

  const markNotificationsSeen = () => {
    if (customerNotifications.length === 0) return;
    const allIds = Array.from(
      new Set([...seenNotifIds, ...customerNotifications.map((n) => n.id)])
    );
    setSeenNotifIds(allIds);
    localStorage.setItem("seen_customer_notifs", JSON.stringify(allIds));
  };

  const activeBusiness = useMemo(
    () => connectedBusinesses.find((b) => b.id === activeBusinessId) || null,
    [connectedBusinesses, activeBusinessId]
  );

  const buildOrderSummaryMessage = (order, shopName) => {
    const total = Number(order.totalAmount) || 0;
    const paid = Number(order.paidAmount) || 0;
    const amountDue = Math.max(0, total - paid);
    const stageLabel = ORDER_STAGES[order.stage || 0]?.label || "Order Placed";

    return (
      `*${shopName || order.businessName || "LD Lakhani Atelier"} — Order Summary*\n` +
      `Customer Name: ${order.clientName}\n` +
      `Garment: ${order.garmentType} (${stageLabel})\n` +
      `Delivery Date: ${order.deliveryDate || "As scheduled"}\n` +
      `Amount Due: ${formatINR(amountDue)}`
    );
  };

  const handleOpenWhatsAppOrderSummary = (order, biz) => {
    const targetPhone = (biz?.contactPhone || order.clientWhatsApp || order.clientPhone || "").replace(
      /\D/g,
      ""
    );
    const phoneWithCode = targetPhone.length === 10 ? `91${targetPhone}` : targetPhone;
    const msg = buildOrderSummaryMessage(order, biz?.businessName);
    window.open(`https://wa.me/${phoneWithCode}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  const handleCopyOrderSummary = (order, biz) => {
    const msg = buildOrderSummaryMessage(order, biz?.businessName);
    navigator.clipboard.writeText(msg);
    setCopiedOrderId(order.id);
    setTimeout(() => setCopiedOrderId(null), 2000);
  };

  const lookupBusinessByCode = async (rawCode) => {
    setCodeError("");
    setPreviewBiz(null);
    const cleanCode = rawCode.trim().toUpperCase();
    if (!cleanCode) return;

    setSearchingCode(true);
    try {
      const q = query(
        collection(db, "businesses"),
        where("businessCode", "==", cleanCode),
        where("verificationStatus", "==", "Approved")
      );
      const snap = await getDocs(q);
      if (snap.empty) {
        setCodeError("No approved tailoring business found with that code.");
      } else {
        const found = { id: snap.docs[0].id, ...snap.docs[0].data() };
        if (connectedIds.includes(found.id)) {
          setCodeError(`You are already connected with ${found.businessName}.`);
        } else {
          setShowConnectBox(true);
          setCodeInput(cleanCode);
          setPreviewBiz(found);
        }
      }
    } catch (err) {
      setCodeError(err.message);
    } finally {
      setSearchingCode(false);
    }
  };

  const handleQrScannedByCustomer = (decoded) => {
    setShowQrScanner(false);
    const extractedCode = decoded.startsWith("LAKHANI_BIZ:")
      ? decoded.replace("LAKHANI_BIZ:", "").trim()
      : decoded.trim();
    lookupBusinessByCode(extractedCode);
  };

  const handleConfirmConnect = async () => {
    if (!previewBiz || !user?.uid) return;
    setConnecting(true);
    try {
      await updateDoc(doc(db, "users", user.uid), {
        connectedBusinessIds: arrayUnion(previewBiz.id)
      });

      const userDigits = (userProfile?.phone || "").replace(/\D/g, "");
      if (userDigits.length >= 10) {
        const custSnap = await getDocs(
          query(collection(db, "customers"), where("businessId", "==", previewBiz.id))
        );
        let linkedExisting = false;

        for (const cDoc of custSnap.docs) {
          const cData = cDoc.data();
          const cDigits = (cData.phone || "").replace(/\D/g, "");
          if (cDigits === userDigits && !cData.userId) {
            await updateDoc(doc(db, "customers", cDoc.id), {
              userId: user.uid,
              email: user.email
            });
            linkedExisting = true;
            break;
          }
        }

        if (!linkedExisting) {
          await addDoc(collection(db, "customers"), {
            businessId: previewBiz.id,
            userId: user.uid,
            fullName: userProfile?.fullName || user.displayName || user.email,
            phone: userProfile?.phone || "",
            email: user.email,
            notes: "",
            createdAt: serverTimestamp()
          });
        }
      }

      setPreviewBiz(null);
      setCodeInput("");
      setShowConnectBox(false);
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnectBusiness = async (biz) => {
    if (
      !window.confirm(
        `Disconnect from ${biz.businessName}? Your historical order records will still be retained.`
      )
    ) {
      return;
    }
    await updateDoc(doc(db, "users", user.uid), {
      connectedBusinessIds: arrayRemove(biz.id)
    });
    if (activeBusinessId === biz.id) setActiveBusinessId(null);
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (!activeBusiness) return;
    setFormError("");

    const phoneDigits = clientPhone.replace(/\D/g, "");
    const wpDigits = clientWhatsApp.replace(/\D/g, "");

    if (!clientName.trim()) {
      setFormError("Full Name is mandatory.");
      return;
    }
    if (phoneDigits.length !== 10) {
      setFormError("Please enter a valid 10-digit Calling Phone Number.");
      return;
    }
    if (wpDigits.length !== 10) {
      setFormError("Please enter a valid 10-digit WhatsApp Number.");
      return;
    }
    if (!garmentType) {
      setFormError("Please select an Outfit Type.");
      return;
    }

    const dateErr = validateDeliveryDate(deliveryDate);
    if (dateErr) {
      setFormError(dateErr);
      return;
    }

    const measErr = validateMandatoryMeasurements(measurementMode, measurements, measurementPhoto);
    if (measErr) {
      setFormError(measErr);
      return;
    }

    setSubmittingOrder(true);
    try {
      await addDoc(collection(db, "orders"), {
        businessId: activeBusiness.id,
        businessName: activeBusiness.businessName,
        clientUid: user.uid,
        clientAtelierId: userProfile?.atelierUserId || "",
        clientEmail: user.email,
        clientName: clientName.trim(),
        clientPhone: phoneDigits,
        clientWhatsApp: wpDigits,
        garmentType,
        deliveryDate,
        notes: notes.trim(),
        measurementMode,
        measurements: measurementMode === "manual" ? measurements : EMPTY_MEASUREMENTS,
        measurementPhoto: measurementMode === "photo" ? measurementPhoto : "",
        referencePhoto: referencePhoto || "",
        customMeasurements: [],
        expenseItems: [],
        stage: 0,
        orderStatus: "Requested",
        totalAmount: 0,
        paidAmount: 0,
        createdAt: serverTimestamp()
      });

      setShowOrderForm(false);
      setGarmentType("");
      setDeliveryDate("");
      setNotes("");
      setMeasurements(EMPTY_MEASUREMENTS);
      setReferencePhoto("");
      setMeasurementPhoto("");
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmittingOrder(false);
    }
  };

  // ==========================================================================
  // VIEW A: INDIVIDUAL SELECTED TAILOR EXPERIENCE
  // ==========================================================================
  if (activeBusiness) {
    const bizColor = activeBusiness.brandColor || "#5c1218";
    const bizOrders = orders.filter((o) => o.businessId === activeBusiness.id);

    return (
      <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
        <button
          onClick={() => {
            setActiveBusinessId(null);
            setShowOrderForm(false);
          }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Combined Customer Home
        </button>

        {/* Selected Tailor Branded Header */}
        <div className="bg-white rounded-3xl border border-stone-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-4">
            <BrandLogo
              compact
              customLogoUrl={activeBusiness.logoDataUrl}
              businessName={activeBusiness.businessName}
            />
            <div>
              <h2 className="text-2xl font-serif font-bold text-stone-900">
                {activeBusiness.businessName}
              </h2>
              <p className="text-xs text-stone-500 flex flex-wrap items-center gap-3 mt-1">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {activeBusiness.address}, {activeBusiness.city}
                </span>
                {activeBusiness.contactPhone && (
                  <span className="flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5" />
                    {activeBusiness.contactPhone}
                  </span>
                )}
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowOrderForm(!showOrderForm)}
            style={{ backgroundColor: bizColor }}
            className="px-5 py-2.5 rounded-xl text-white text-xs font-semibold flex items-center gap-2 self-start"
          >
            {showOrderForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showOrderForm ? "Close Form" : "Book Outfit with This Tailor"}
          </button>
        </div>

        {/* Tailor's Services & Starting Prices */}
        {Array.isArray(activeBusiness.services) && activeBusiness.services.length > 0 && (
          <div className="bg-white rounded-2xl border border-stone-200 p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-3">
              Services & Pricing at {activeBusiness.businessName}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {activeBusiness.services.map((srv, i) => (
                <div key={i} className="p-3 rounded-xl bg-stone-50 border border-stone-200/80">
                  <p className="text-xs font-bold text-stone-800">{srv.name}</p>
                  <p className="text-xs font-semibold mt-0.5" style={{ color: bizColor }}>
                    {srv.price ? `From ₹${srv.price}` : "Custom Quote"}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Order Booking Form */}
        {showOrderForm && (
          <form
            onSubmit={handlePlaceOrder}
            className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-lg space-y-6"
          >
            <h3 className="text-lg font-bold text-stone-900">
              New Bespoke Order — {activeBusiness.businessName}
            </h3>

            {formError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Calling Phone Number * (10 digits)
                </label>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  placeholder="10-digit calling number"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-stone-700">
                    WhatsApp Number * (10 digits)
                  </label>
                  <button
                    type="button"
                    onClick={() => setClientWhatsApp(clientPhone)}
                    className="text-[11px] font-semibold underline"
                    style={{ color: bizColor }}
                  >
                    Same as Phone
                  </button>
                </div>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={clientWhatsApp}
                  onChange={(e) => setClientWhatsApp(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  placeholder="10-digit WhatsApp number"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Outfit Type *</label>
                <select
                  required
                  value={garmentType}
                  onChange={(e) => setGarmentType(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm bg-white"
                >
                  <option value="">-- Select Outfit Type --</option>
                  {GARMENT_TYPES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Required Delivery Date (Valid Future Date)
                </label>
                <input
                  type="date"
                  min={getTodayISO(0)}
                  max={getMaxDateISO()}
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                />
              </div>
            </div>

            <AIStyleRecommender
              garmentType={garmentType}
              measurements={measurements}
              brandColor={bizColor}
              onApplyRecommendation={(summary) =>
                setNotes((prev) => (prev ? `${prev}\n${summary}` : summary))
              }
            />

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Design & Stitching Instructions
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Neckline style, sleeve finish, lining preference, or AI style notes..."
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
              />
            </div>

            {/* Reference / Inspiration Photo (Pinterest, Gallery, etc.) */}
            <div className="bg-stone-50 border border-dashed border-stone-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-stone-800">
                  Reference / Inspiration Photo (Optional)
                </p>
                <p className="text-[11px] text-stone-500">
                  Upload a Pinterest or gallery photo so your tailor sees the exact style you want.
                </p>
              </div>
              <div className="flex items-center gap-3">
                {referencePhoto && (
                  <div className="relative">
                    <img
                      src={referencePhoto}
                      alt="Reference"
                      className="w-16 h-16 object-cover rounded-xl border border-stone-200"
                    />
                    <button
                      type="button"
                      onClick={() => setReferencePhoto("")}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
                <label className="px-3.5 py-2 rounded-xl bg-white border border-stone-300 hover:bg-stone-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" style={{ color: bizColor }} />
                  {referencePhoto ? "Change Photo" : "Upload Photo"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) setReferencePhoto(await compressImageFile(f));
                    }}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Mandatory Numeric Measurements in Inches */}
            <div className="border-t border-stone-200 pt-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-stone-700">
                    Mandatory Measurements — Numbers Only in Inches (in) *
                  </p>
                  <p className="text-[11px] text-stone-500">
                    All measurements must be entered strictly as numbers in inches (e.g. 14.5, 36).
                  </p>
                </div>
                <div className="inline-flex bg-stone-100 p-1 rounded-xl text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setMeasurementMode("manual")}
                    className={`px-3 py-1 rounded-lg ${
                      measurementMode === "manual" ? "bg-white shadow-2xs" : "text-stone-600"
                    }`}
                  >
                    Enter Measurements (in)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMeasurementMode("photo")}
                    className={`px-3 py-1 rounded-lg ${
                      measurementMode === "photo" ? "bg-white shadow-2xs" : "text-stone-600"
                    }`}
                  >
                    Upload Slip Photo
                  </button>
                </div>
              </div>

              {measurementMode === "photo" ? (
                <div className="bg-stone-50 border border-dashed border-stone-300 rounded-2xl p-6 text-center">
                  <label className="inline-flex flex-col items-center cursor-pointer">
                    <Upload className="w-6 h-6 mb-1" style={{ color: bizColor }} />
                    <span className="text-xs font-semibold">
                      Upload Measurement Chart / Slip Photo *
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) setMeasurementPhoto(await compressImageFile(f));
                      }}
                      className="hidden"
                    />
                  </label>
                  {measurementPhoto && (
                    <img
                      src={measurementPhoto}
                      alt="Slip"
                      className="max-h-52 mx-auto mt-3 rounded-xl border"
                    />
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-5">
                    <TailorDummyDiagram
                      activeField={activeDummyField}
                      bottomStyle={measurements.bottomStyle}
                      brandColor={bizColor}
                    />
                  </div>
                  <div className="lg:col-span-7 space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {UPPER_MEASUREMENT_FIELDS.map((f) => (
                        <div key={f.key} className="p-2.5 rounded-xl border border-stone-200">
                          <label className="block text-xs font-semibold">{f.label} *</label>
                          <span className="block text-[10px] text-stone-400">{f.hint}</span>
                          <div className="relative mt-1">
                            <input
                              type="text"
                              inputMode="decimal"
                              required
                              placeholder="0.0"
                              value={measurements[f.key]}
                              onFocus={() => setActiveDummyField(f.key)}
                              onChange={(e) =>
                                setMeasurements({
                                  ...measurements,
                                  [f.key]: sanitizeInchInput(e.target.value)
                                })
                              }
                              className="w-full pr-7 pl-2 py-1 rounded-lg border border-stone-300 text-xs font-semibold"
                            />
                            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-stone-400">
                              in
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="bg-stone-50 p-3.5 rounded-2xl border border-stone-200 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">Lower Body (in inches) *</span>
                        <select
                          value={measurements.bottomStyle}
                          onChange={(e) =>
                            setMeasurements({ ...measurements, bottomStyle: e.target.value })
                          }
                          className="px-3 py-1 rounded-lg border border-stone-300 text-xs font-bold bg-white"
                        >
                          {BOTTOM_STYLES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {LOWER_MEASUREMENT_FIELDS.map((f) => (
                          <div key={f.key} className="p-2 rounded-xl bg-white border border-stone-200">
                            <label className="block text-[11px] font-semibold">
                              {f.key === "bottomLength"
                                ? `${measurements.bottomStyle} Length (in)`
                                : f.label}{" "}
                              *
                            </label>
                            <div className="relative mt-1">
                              <input
                                type="text"
                                inputMode="decimal"
                                required
                                placeholder="0.0"
                                value={measurements[f.key]}
                                onFocus={() => setActiveDummyField(f.key)}
                                onChange={(e) =>
                                  setMeasurements({
                                    ...measurements,
                                    [f.key]: sanitizeInchInput(e.target.value)
                                  })
                                }
                                className="w-full pr-7 pl-2 py-1 rounded-lg border border-stone-300 text-xs font-semibold"
                              />
                              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-stone-400">
                                in
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowOrderForm(false)}
                className="px-4 py-2 rounded-xl border border-stone-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingOrder}
                style={{ backgroundColor: bizColor }}
                className="px-6 py-2.5 rounded-xl text-white text-xs font-semibold"
              >
                {submittingOrder ? "Sending Request..." : "Request Order"}
              </button>
            </div>
          </form>
        )}

        {/* Orders with This Tailor + Pickup QR Pass + 1-Click WhatsApp Summary */}
        <div className="space-y-3">
          <h3 className="text-base font-bold text-stone-900">
            Your Orders with {activeBusiness.businessName} ({bizOrders.length})
          </h3>
          {bizOrders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center text-xs text-stone-500">
              No orders with {activeBusiness.businessName} yet.
            </div>
          ) : (
            bizOrders.map((order) => {
              const total = Number(order.totalAmount) || 0;
              const paid = Number(order.paidAmount) || 0;
              const balance = Math.max(0, total - paid);
              return (
                <div
                  key={order.id}
                  className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="font-bold text-stone-900">{order.garmentType}</h4>
                      <p className="text-xs text-stone-500">
                        Delivery: {order.deliveryDate || "TBD"} • Stage:{" "}
                        <strong style={{ color: bizColor }}>
                          {ORDER_STAGES[order.stage || 0]?.label}
                        </strong>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {total > 0 && (
                        <div className="text-right text-xs mr-2">
                          <p>Total: {formatINR(total)}</p>
                          <p className="font-bold" style={{ color: bizColor }}>
                            Amount Due: {formatINR(balance)}
                          </p>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => setQrOrderModalData(order)}
                        className="px-3 py-2 rounded-xl border border-stone-300 hover:bg-stone-50 text-xs font-semibold flex items-center gap-1.5"
                      >
                        <QrCode className="w-3.5 h-3.5" style={{ color: bizColor }} />
                        Pickup QR
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenWhatsAppOrderSummary(order, activeBusiness)}
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WhatsApp Summary
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyOrderSummary(order, activeBusiness)}
                        className="px-3 py-2 rounded-xl border border-stone-300 hover:bg-stone-50 text-xs font-semibold text-stone-700 flex items-center gap-1.5"
                      >
                        {copiedOrderId === order.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedOrderId === order.id ? "Copied" : "Copy Summary"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <OrderQrModal
          order={qrOrderModalData}
          brandColor={bizColor}
          onClose={() => setQrOrderModalData(null)}
        />
      </div>
    );
  }

  // ==========================================================================
  // VIEW B: COMBINED CUSTOMER HOME SCREEN
  // ==========================================================================
  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <BrandLogo compact businessName="LD Lakhani Atelier" />
          <div>
            <h2 className="text-2xl font-serif font-bold text-stone-900">
              Welcome, {userProfile?.fullName || user.displayName || "Client"}
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              LD Lakhani Atelier • Connected boutiques, appointments & delivery updates.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Customer Notifications Bell */}
          <button
            type="button"
            onClick={() => {
              if (showNotifDrawer) {
                markNotificationsSeen();
              }
              setShowNotifDrawer(!showNotifDrawer);
            }}
            className="relative px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold flex items-center gap-1.5"
          >
            <Bell className="w-4 h-4 text-amber-700" />
            Notifications
            {unreadNotifCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#5c1218] text-white text-[10px] font-bold">
                {unreadNotifCount}
              </span>
            )}
          </button>

          {/* Scan Studio QR Button */}
          <button
            type="button"
            onClick={() => setShowQrScanner(true)}
            className="px-3.5 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-xs font-semibold flex items-center gap-1.5"
          >
            <QrCode className="w-4 h-4 text-[#5c1218]" />
            Scan Studio QR
          </button>

          <button
            onClick={() => {
              setShowConnectBox(!showConnectBox);
              setPreviewBiz(null);
              setCodeError("");
            }}
            className="px-4 py-2 rounded-xl bg-[#5c1218] hover:bg-[#470d12] text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Enter Studio Code
          </button>
        </div>
      </div>

      {/* Customer Notification Center Drawer */}
      {showNotifDrawer && (
        <div className="bg-amber-50/90 border border-amber-300 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-950 flex items-center gap-1.5">
              <Bell className="w-4 h-4" />
              Customer Order & Appointment Alerts ({customerNotifications.length})
            </h3>
            <button
              onClick={() => {
                markNotificationsSeen();
                setShowNotifDrawer(false);
              }}
            >
              <X className="w-4 h-4 text-amber-900" />
            </button>
          </div>
          {customerNotifications.length === 0 ? (
            <p className="text-xs text-amber-800">No new alerts right now.</p>
          ) : (
            <div className="space-y-2">
              {customerNotifications.map((n) => (
                <div key={n.id} className="bg-white rounded-xl p-3 border border-amber-200 text-xs">
                  <span className="font-bold text-[#5c1218] mr-2">[{n.type}]</span>
                  <span className="text-stone-800">{n.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Customer Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "home", label: "My Studios & Orders", icon: Store },
          { id: "appointments", label: `Appointments (${appointments.length})`, icon: Calendar },
          { id: "chat", label: "Chat with Tailor", icon: MessageSquare }
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                active
                  ? "bg-[#5c1218] text-white border-transparent"
                  : "bg-white text-stone-700 border-stone-200 hover:bg-stone-100"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB: APPOINTMENTS CALENDAR */}
      {activeTab === "appointments" && (
        <AppointmentCalendar
          role="customer"
          appointments={appointments}
          connectedBusinesses={connectedBusinesses}
          user={user}
          userProfile={userProfile}
        />
      )}

      {/* TAB: IN-APP CHAT */}
      {activeTab === "chat" && (
        <InAppChat
          role="customer"
          connectedBusinesses={connectedBusinesses}
          user={user}
          userProfile={userProfile}
        />
      )}

      {/* TAB: HOME (STUDIOS + ORDERS) */}
      {activeTab === "home" && (
        <div className="space-y-6">
          {showConnectBox && (
            <div className="bg-white rounded-3xl border border-[#5c1218]/20 p-6 shadow-md space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-stone-900">
                  Connect Using Tailor Business Code
                </h3>
                <button onClick={() => setShowConnectBox(false)}>
                  <X className="w-4 h-4 text-stone-500" />
                </button>
              </div>
              <p className="text-xs text-stone-500">
                Enter the code shared by your tailor (for example,{" "}
                <span className="font-mono font-bold text-[#5c1218]">LAKH-001</span>) or click{" "}
                <strong>Scan Studio QR</strong> above.
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  lookupBusinessByCode(codeInput);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  placeholder="Enter Business Code (e.g. LAKH-001)"
                  className="flex-1 px-4 py-2.5 rounded-xl border border-stone-300 text-sm font-mono uppercase"
                />
                <button
                  type="submit"
                  disabled={searchingCode}
                  className="px-5 py-2.5 rounded-xl bg-[#5c1218] text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Search className="w-4 h-4" />
                  {searchingCode ? "Finding..." : "Find Tailor"}
                </button>
              </form>

              {codeError && (
                <p className="text-xs text-red-600 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4" />
                  {codeError}
                </p>
              )}

              {previewBiz && (
                <div className="bg-[#fbf8f3] border border-[#5c1218]/20 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                      Verified Business
                    </span>
                    <h4 className="text-base font-bold text-stone-900 mt-1">
                      {previewBiz.businessName}
                    </h4>
                    <p className="text-xs text-stone-600">
                      {previewBiz.address}, {previewBiz.city} • Owner: {previewBiz.ownerName}
                    </p>
                  </div>
                  <button
                    onClick={handleConfirmConnect}
                    disabled={connecting}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 self-start"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {connecting ? "Connecting..." : "Confirm & Connect"}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* MY CONNECTED TAILORS */}
          <div className="space-y-3">
            <h3 className="text-base font-bold text-stone-900">
              My Connected Tailors ({connectedBusinesses.length})
            </h3>

            {connectedBusinesses.length === 0 ? (
              <div className="bg-white rounded-3xl border border-stone-200 p-10 text-center space-y-2">
                <Store className="w-8 h-8 text-[#5c1218] mx-auto" />
                <p className="text-sm font-bold text-stone-900">No tailors connected yet</p>
                <p className="text-xs text-stone-500">
                  Click "Scan Studio QR" or "Enter Studio Code" above to connect with your tailor.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {connectedBusinesses.map((biz) => {
                  const color = biz.brandColor || "#5c1218";
                  return (
                    <div
                      key={biz.id}
                      className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <BrandLogo
                            compact
                            customLogoUrl={biz.logoDataUrl}
                            businessName={biz.businessName}
                          />
                          <div>
                            <h4 className="font-bold text-stone-900">{biz.businessName}</h4>
                            <p className="text-xs text-stone-500">
                              {biz.city} • Code:{" "}
                              <span className="font-mono font-bold">{biz.businessCode}</span>
                            </p>
                          </div>
                        </div>

                        <button
                          onClick={() => handleDisconnectBusiness(biz)}
                          title="Disconnect Business"
                          className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50"
                        >
                          <Unlink className="w-4 h-4" />
                        </button>
                      </div>

                      <button
                        onClick={() => setActiveBusinessId(biz.id)}
                        style={{ backgroundColor: color }}
                        className="w-full py-2.5 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                      >
                        Open Tailor Studio & Book Order
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* RECENT ORDERS ACROSS ALL CONNECTED TAILORS */}
          <div className="space-y-3">
            <h3 className="text-base font-bold text-stone-900">
              Recent Orders Across All Tailors ({orders.length})
            </h3>
            {orders.length === 0 ? (
              <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center text-xs text-stone-500">
                Your orders across connected tailoring studios will appear here.
              </div>
            ) : (
              <div className="space-y-3">
                {orders.map((order) => {
                  const matchedBiz = connectedBusinesses.find((b) => b.id === order.businessId);
                  const total = Number(order.totalAmount) || 0;
                  const paid = Number(order.paidAmount) || 0;
                  const due = Math.max(0, total - paid);

                  return (
                    <div
                      key={order.id}
                      className="bg-white rounded-2xl border border-stone-200 p-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#5c1218]">
                          {order.businessName || "Tailoring Studio"}
                        </span>
                        <h4 className="text-sm font-bold text-stone-900">{order.garmentType}</h4>
                        <p className="text-xs text-stone-500">
                          Delivery: {order.deliveryDate || "TBD"}
                          {total > 0 ? ` • Amount Due: ${formatINR(due)}` : ""}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-3 py-1 rounded-full bg-[#f6efe6] text-[#5c1218] text-xs font-semibold">
                          {ORDER_STAGES[order.stage || 0]?.label}
                        </span>

                        <button
                          type="button"
                          onClick={() => setQrOrderModalData(order)}
                          className="px-2.5 py-1.5 rounded-xl border border-stone-300 hover:bg-stone-50 text-xs font-semibold flex items-center gap-1"
                        >
                          <QrCode className="w-3.5 h-3.5 text-[#5c1218]" />
                          QR
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenWhatsAppOrderSummary(order, matchedBiz)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          WhatsApp
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyOrderSummary(order, matchedBiz)}
                          className="px-3 py-1.5 rounded-xl border border-stone-300 hover:bg-stone-50 text-xs font-semibold text-stone-700 flex items-center gap-1"
                        >
                          {copiedOrderId === order.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedOrderId === order.id ? "Copied" : "Copy"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SCAN STUDIO QR MODAL */}
      {showQrScanner && (
        <QrScannerModal
          title="Scan Tailor Studio QR Code"
          onScanSuccess={handleQrScannedByCustomer}
          onClose={() => setShowQrScanner(false)}
        />
      )}

      {/* ORDER PICKUP QR MODAL */}
      <OrderQrModal
        order={qrOrderModalData}
        onClose={() => setQrOrderModalData(null)}
      />
    </div>
  );
}