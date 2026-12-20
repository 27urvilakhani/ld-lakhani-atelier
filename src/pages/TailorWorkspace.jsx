import React, { useState, useEffect, useMemo } from 'react';
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp
} from 'firebase/firestore';
import {
  Scissors,
  Plus,
  Search,
  Calendar,
  Phone,
  Eye,
  IndianRupee,
  Trash2,
  X,
  MessageCircle,
  MessageSquare,
  Users,
  Settings,
  Copy,
  Check,
  UserPlus,
  Link2,
  Upload,
  Hammer,
  AlertCircle,
  CheckCircle2,
  BarChart3
} from 'lucide-react';
import { db } from '../firebase';
import {
  ORDER_STAGES,
  GARMENT_TYPES,
  BOTTOM_STYLES,
  UPPER_MEASUREMENT_FIELDS,
  LOWER_MEASUREMENT_FIELDS,
  EMPTY_MEASUREMENTS,
  validateMandatoryMeasurements
} from '../constants/tailoring';
import { compressImageFile, formatINR } from '../utils/helpers';
import TailorDummyDiagram from '../components/TailorDummyDiagram';
import AIStyleRecommender from '../components/AIStyleRecommender';
import AnalyticsDashboard from '../components/AnalyticsDashboard';
import BrandLogo from '../components/BrandLogo';
import InAppChat from '../components/InAppChat';

function getLocalDateISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function TailorWorkspace({ business, user, userProfile }) {
  const brandColor = business?.brandColor || "#5c1218";
  const [activeTab, setActiveTab] = useState("orders"); // "orders" | "analytics" | "customers" | "chat" | "branding"
  const [chatTargetCustomerId, setChatTargetCustomerId] = useState("");
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);

  const [costModalOrder, setCostModalOrder] = useState(null);
  const [newExpense, setNewExpense] = useState({
    category: "Astar / Lining",
    description: "",
    amount: "",
    karigarName: "",
    workStatus: "Assigned"
  });
  const [confirmDrafts, setConfirmDrafts] = useState({});

  // Orders Tab State
  const [searchTerm, setSearchTerm] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [showNewOrderModal, setShowNewOrderModal] = useState(false);
  const [billingDrafts, setBillingDrafts] = useState({});
  const [savingBillId, setSavingBillId] = useState(null);
  const [copiedOrderId, setCopiedOrderId] = useState(null);

  // Optional Tailor Custom Measurement State
  const [newCustomLabel, setNewCustomLabel] = useState("");
  const [newCustomValue, setNewCustomValue] = useState("");

  // New Order Form State
  const [orderCustId, setOrderCustId] = useState("");
  const [orderClientName, setOrderClientName] = useState("");
  const [orderClientPhone, setOrderClientPhone] = useState("");
  const [orderGarment, setOrderGarment] = useState("");
  const [orderDeliveryDate, setOrderDeliveryDate] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [orderTotal, setOrderTotal] = useState("");
  const [orderPaid, setOrderPaid] = useState("");
  const [measurementMode, setMeasurementMode] = useState("manual");
  const [measurements, setMeasurements] = useState(EMPTY_MEASUREMENTS);
  const [measurementPhoto, setMeasurementPhoto] = useState("");
  const [activeDummyField, setActiveDummyField] = useState("dartLength");
  const [orderFormError, setOrderFormError] = useState("");
  const [savingOrder, setSavingOrder] = useState(false);

  // Walk-in Customer Form State
  const [walkinName, setWalkinName] = useState("");
  const [walkinPhone, setWalkinPhone] = useState("");
  const [walkinNotes, setWalkinNotes] = useState("");
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [walkinGarment, setWalkinGarment] = useState("");
  const [walkinCost, setWalkinCost] = useState("");
  const [walkinPaid, setWalkinPaid] = useState("");
  const [walkinReferral, setWalkinReferral] = useState("");
  const [walkinMeasurements, setWalkinMeasurements] = useState("");

  // Business Profile & Branding State
  const [bizNameDraft, setBizNameDraft] = useState(business?.businessName || "");
  const [bizCityDraft, setBizCityDraft] = useState(business?.city || "");
  const [bizAddressDraft, setBizAddressDraft] = useState(business?.address || "");
  const [bizPhoneDraft, setBizPhoneDraft] = useState(business?.contactPhone || "");
  const [bizColorDraft, setBizColorDraft] = useState(business?.brandColor || "#5c1218");
  const [bizLogoDraft, setBizLogoDraft] = useState(business?.logoDataUrl || "");
  const [servicesDraft, setServicesDraft] = useState(business?.services || []);
  const [newServiceName, setNewServiceName] = useState("");
  const [newServicePrice, setNewServicePrice] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [savingBrand, setSavingBrand] = useState(false);

  useEffect(() => {
    if (!business?.id) return;
    setBizNameDraft(business.businessName || "");
    setBizCityDraft(business.city || "");
    setBizAddressDraft(business.address || "");
    setBizPhoneDraft(business.contactPhone || "");
    setBizColorDraft(business.brandColor || "#5c1218");
    setBizLogoDraft(business.logoDataUrl || "");
    setServicesDraft(business.services || []);
  }, [business]);

  useEffect(() => {
    if (!business?.id) return;

    const qOrders = query(collection(db, "orders"), where("businessId", "==", business.id));
    const unsubOrders = onSnapshot(qOrders, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setOrders(list);
    });

    const qCust = query(collection(db, "customers"), where("businessId", "==", business.id));
    const unsubCust = onSnapshot(qCust, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setCustomers(list);
    });

    return () => {
      unsubOrders();
      unsubCust();
    };
  }, [business?.id]);

  const totalUniqueCustomers = useMemo(() => {
    const phones = new Set();
    customers.forEach((c) => {
      if (c.phone) phones.add(String(c.phone).replace(/\D/g, "").slice(-10));
      else if (c.fullName) phones.add(c.fullName.trim().toLowerCase());
    });
    orders.forEach((o) => {
      if (o.clientPhone) phones.add(String(o.clientPhone).replace(/\D/g, "").slice(-10));
      else if (o.clientName) phones.add(o.clientName.trim().toLowerCase());
    });
    return phones.size;
  }, [customers, orders]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) || null,
    [orders, selectedOrderId]
  );

  // TOP BUSINESS SUMMARY BAR
  const summaryStats = useMemo(() => {
    const todayStr = getLocalDateISO(0);
    const tomorrowStr = getLocalDateISO(1);

    const pendingOrders = orders.filter((o) => (o.stage || 0) < 5).length;
    const dueTodayOrTomorrow = orders.filter(
      (o) =>
        (o.stage || 0) < 5 &&
        (o.deliveryDate === todayStr || o.deliveryDate === tomorrowStr)
    ).length;
    const totalRevenue = orders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);

    return { pendingOrders, dueTodayOrTomorrow, totalRevenue };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const matchesStage = stageFilter === "all" || String(o.stage || 0) === stageFilter;
      const q = searchTerm.toLowerCase();
      const matchesQuery =
        !q ||
        (o.clientName || "").toLowerCase().includes(q) ||
        (o.clientPhone || "").toLowerCase().includes(q) ||
        (o.garmentType || "").toLowerCase().includes(q);
      return matchesStage && matchesQuery;
    });
  }, [orders, searchTerm, stageFilter]);

  const buildOrderSummaryMessage = (order) => {
    const draft = billingDrafts[order.id] ?? {
      totalAmount: order.totalAmount ?? 0,
      paidAmount: order.paidAmount ?? 0
    };
    const total = Number(draft.totalAmount) || 0;
    const paid = Number(draft.paidAmount) || 0;
    const amountDue = Math.max(0, total - paid);
    const stageLabel = ORDER_STAGES[order.stage || 0]?.label || "Order Placed";

    return (
      `*${business.businessName} — Order Summary*\n` +
      `Customer Name: ${order.clientName}\n` +
      `Garment: ${order.garmentType} (${stageLabel})\n` +
      `Delivery Date: ${order.deliveryDate || "As scheduled"}\n` +
      `Amount Due: ${formatINR(amountDue)}`
    );
  };

  const handleOpenWhatsAppSummary = (order) => {
    const cleanPhone = (order.clientPhone || "").replace(/\D/g, "");
    const phoneWithCode = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const msg = buildOrderSummaryMessage(order);
    window.open(`https://wa.me/${phoneWithCode}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  const handleCopyWhatsAppSummary = (order) => {
    const msg = buildOrderSummaryMessage(order);
    navigator.clipboard.writeText(msg);
    setCopiedOrderId(order.id);
    setTimeout(() => setCopiedOrderId(null), 2000);
  };

  const handleSelectCustomerForOrder = (custId) => {
    setOrderCustId(custId);
    const found = customers.find((c) => c.id === custId);
    if (found) {
      setOrderClientName(found.fullName || "");
      setOrderClientPhone(found.phone || "");
    }
  };

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    setOrderFormError("");

    if (!orderClientName.trim() || orderClientPhone.replace(/\D/g, "").length < 10 || !orderGarment) {
      setOrderFormError("Client Name, 10-digit Phone Number, and Outfit Type are mandatory.");
      return;
    }

    const measError = validateMandatoryMeasurements(
      measurementMode,
      measurements,
      measurementPhoto
    );
    if (measError) {
      setOrderFormError(measError);
      return;
    }

    setSavingOrder(true);
    try {
      let linkedCustomerId = orderCustId;
      let linkedClientUid = "";

      if (!linkedCustomerId) {
        const existingMatch = customers.find(
          (c) => (c.phone || "").replace(/\D/g, "") === orderClientPhone.replace(/\D/g, "")
        );
        if (existingMatch) {
          linkedCustomerId = existingMatch.id;
          linkedClientUid = existingMatch.userId || "";
        } else {
          const newCust = await addDoc(collection(db, "customers"), {
            businessId: business.id,
            userId: "",
            fullName: orderClientName.trim(),
            phone: orderClientPhone.trim(),
            notes: "",
            createdAt: serverTimestamp()
          });
          linkedCustomerId = newCust.id;
        }
      } else {
        const found = customers.find((c) => c.id === linkedCustomerId);
        linkedClientUid = found?.userId || "";
      }

      await addDoc(collection(db, "orders"), {
        businessId: business.id,
        businessName: business.businessName,
        customerRecordId: linkedCustomerId,
        clientUid: linkedClientUid,
        clientName: orderClientName.trim(),
        clientPhone: orderClientPhone.trim(),
        garmentType: orderGarment,
        deliveryDate: orderDeliveryDate,
        notes: orderNotes.trim(),
        measurementMode,
        measurements: measurementMode === "manual" ? measurements : EMPTY_MEASUREMENTS,
        measurementPhoto: measurementMode === "photo" ? measurementPhoto : "",
        customMeasurements: [],
        stage: 0,
        totalAmount: Number(orderTotal) || 0,
        paidAmount: Number(orderPaid) || 0,
        createdAt: serverTimestamp()
      });

      setShowNewOrderModal(false);
      setOrderCustId("");
      setOrderClientName("");
      setOrderClientPhone("");
      setOrderGarment("");
      setOrderDeliveryDate("");
      setOrderNotes("");
      setOrderTotal("");
      setOrderPaid("");
      setMeasurements(EMPTY_MEASUREMENTS);
      setMeasurementPhoto("");
    } catch (err) {
      setOrderFormError(err.message);
    } finally {
      setSavingOrder(false);
    }
  };

  const handleAddWalkinCustomer = async (e) => {
    e.preventDefault();
    if (!walkinName.trim() || walkinPhone.replace(/\D/g, "").length < 10) {
      alert("Please enter valid customer name and 10-digit phone number.");
      return;
    }
    setAddingCustomer(true);
    try {
      await addDoc(collection(db, "customers"), {
        businessId: business.id,
        fullName: walkinName.trim(),
        phone: walkinPhone.trim(),
        notes: walkinNotes.trim(),
        garmentType: walkinGarment,
        totalAmount: Number(walkinCost) || 0,
        paidAmount: Number(walkinPaid) || 0,
        referral: walkinReferral.trim(),
        measurementMode,
        measurements: measurementMode === "manual" ? measurements : EMPTY_MEASUREMENTS,
        measurementPhoto: measurementMode === "photo" ? measurementPhoto : "",
        createdAt: serverTimestamp()
      });
      setMeasurements(EMPTY_MEASUREMENTS);
      setMeasurementPhoto("");
      setWalkinName("");
      setWalkinPhone("");
      setWalkinNotes("");
      setWalkinGarment("");
      setWalkinCost("");
      setWalkinPaid("");
      setWalkinReferral("");
      setWalkinMeasurements("");
    } finally {
      setAddingCustomer(false);
    }
  };

  const handleSaveBilling = async (order) => {
    const draft = billingDrafts[order.id] || {
      totalAmount: order.totalAmount || 0,
      paidAmount: order.paidAmount || 0
    };
    setSavingBillId(order.id);
    try {
      await updateDoc(doc(db, "orders", order.id), {
        totalAmount: Number(draft.totalAmount) || 0,
        paidAmount: Number(draft.paidAmount) || 0
      });
    } finally {
      setSavingBillId(null);
    }
  };

  const handleAddCustomMeasurement = async (e) => {
    e.preventDefault();
    if (!selectedOrder || !newCustomLabel.trim() || !newCustomValue.trim()) return;
    const existing = Array.isArray(selectedOrder.customMeasurements)
      ? selectedOrder.customMeasurements
      : [];
    await updateDoc(doc(db, "orders", selectedOrder.id), {
      customMeasurements: [
        ...existing,
        { id: Date.now().toString(), label: newCustomLabel.trim(), value: newCustomValue.trim() }
      ]
    });
    setNewCustomLabel("");
    setNewCustomValue("");
  };

  const handleSaveBranding = async (e) => {
    e.preventDefault();
    setSavingBrand(true);
    try {
      await updateDoc(doc(db, "businesses", business.id), {
        businessName: bizNameDraft.trim(),
        city: bizCityDraft.trim(),
        address: bizAddressDraft.trim(),
        contactPhone: bizPhoneDraft.trim(),
        brandColor: bizColorDraft,
        logoDataUrl: bizLogoDraft,
        services: servicesDraft
      });
      alert("Business branding & services saved!");
    } finally {
      setSavingBrand(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      {/* Business Identity Banner */}
      <div className="bg-white rounded-3xl border border-stone-200 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3.5">
          <BrandLogo
            compact
            customLogoUrl={business.logoDataUrl}
            businessName={business.businessName}
          />
          <div>
            <h2 className="text-xl font-serif font-bold text-stone-900">{business.businessName}</h2>
            <p className="text-xs text-stone-500">
              {business.city} • Business Code:{" "}
              <span className="font-mono font-bold" style={{ color: brandColor }}>
                {business.businessCode}
              </span>
            </p>
          </div>
        </div>

        {/* Workspace Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: "orders", label: "Orders & Billing", icon: Scissors },
            { id: "analytics", label: "Order Analytics", icon: BarChart3 },
            { id: "customers", label: `Customers (${totalUniqueCustomers})`, icon: Users },
            { id: "chat", label: "Chat with Clients", icon: MessageSquare },
            { id: "branding", label: "Business Profile & Code", icon: Settings }
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                style={active ? { backgroundColor: brandColor } : {}}
                className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                  active
                    ? "text-white border-transparent"
                    : "bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TOP BUSINESS SUMMARY BAR */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Pending Orders
          </p>
          <p className="text-3xl font-bold text-stone-900 mt-1">{summaryStats.pendingOrders}</p>
          <p className="text-[11px] text-stone-400 mt-0.5">Active orders in workshop pipeline</p>
        </div>

        <div className="bg-white rounded-2xl border border-amber-200/80 p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">
            Due Today / Tomorrow
          </p>
          <p className="text-3xl font-bold text-amber-600 mt-1">
            {summaryStats.dueTodayOrTomorrow}
          </p>
          <p className="text-[11px] text-amber-700/80 mt-0.5">Priority deliveries in next 48 hrs</p>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: brandColor }}>
            Total Revenue
          </p>
          <p className="text-3xl font-bold mt-1" style={{ color: brandColor }}>
            {formatINR(summaryStats.totalRevenue)}
          </p>
          <p className="text-[11px] text-stone-400 mt-0.5">Total billed order value</p>
        </div>
      </div>

      {/* TAB 1: ORDERS & BILLING */}
      {activeTab === "orders" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search customer name, phone, or outfit..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-stone-200 text-sm"
              />
            </div>
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="px-4 py-2.5 rounded-xl bg-white border border-stone-200 text-sm font-medium"
            >
              <option value="all">All Stages ({orders.length})</option>
              {ORDER_STAGES.map((st) => (
                <option key={st.id} value={String(st.id)}>
                  {st.label}
                </option>
              ))}
            </select>
            <button
              onClick={() => setShowNewOrderModal(true)}
              style={{ backgroundColor: brandColor }}
              className="px-5 py-2.5 rounded-xl text-white text-sm font-semibold flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              New Walk-In / Client Order
            </button>
          </div>

          {/* REQUESTED ORDERS (FROM CUSTOMERS) */}
          {(() => {
            const requestedOrders = orders.filter((o) => o.orderStatus === "Requested");
            if (requestedOrders.length === 0) return null;

            return (
              <div className="bg-amber-50/70 border border-amber-300 rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-bold uppercase tracking-wider text-amber-950">
                  Requested Orders Pending Your Approval ({requestedOrders.length})
                </h3>

                <div className="space-y-3">
                  {requestedOrders.map((order) => {
                    const draft = confirmDrafts[order.id] || {
                      totalAmount: order.totalAmount || "",
                      deliveryDate: order.deliveryDate || ""
                    };

                    return (
                      <div
                        key={order.id}
                        className="bg-white rounded-2xl border border-amber-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="flex items-start gap-3">
                          {order.referencePhoto && (
                            <img
                              src={order.referencePhoto}
                              alt="Reference"
                              className="w-16 h-16 object-cover rounded-xl border border-stone-200 shrink-0"
                            />
                          )}
                          <div>
                            <p className="text-sm font-bold text-stone-900">
                              {order.clientName} — {order.garmentType}
                            </p>
                            <p className="text-xs text-stone-500">
                              Phone: {order.clientPhone} • Mode: {order.measurementMode}
                            </p>
                            {order.notes && (
                              <p className="text-xs text-stone-600 mt-1 italic">"{order.notes}"</p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-end gap-2">
                          <div>
                            <label className="block text-[10px] font-bold text-stone-500 mb-0.5">
                              Final Price (₹)
                            </label>
                            <input
                              type="number"
                              placeholder="e.g. 4500"
                              value={draft.totalAmount}
                              onChange={(e) =>
                                setConfirmDrafts((prev) => ({
                                  ...prev,
                                  [order.id]: { ...draft, totalAmount: e.target.value }
                                }))
                              }
                              className="w-28 px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs font-semibold"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-stone-500 mb-0.5">
                              Delivery Date
                            </label>
                            <input
                              type="date"
                              value={draft.deliveryDate}
                              onChange={(e) =>
                                setConfirmDrafts((prev) => ({
                                  ...prev,
                                  [order.id]: { ...draft, deliveryDate: e.target.value }
                                }))
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={async () => {
                              if (!draft.totalAmount || Number(draft.totalAmount) <= 0) {
                                alert("Please enter the final price before confirming.");
                                return;
                              }
                              await updateDoc(doc(db, "orders", order.id), {
                                orderStatus: "Confirmed",
                                totalAmount: Number(draft.totalAmount),
                                deliveryDate: draft.deliveryDate || order.deliveryDate || ""
                              });
                            }}
                            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Confirm Order
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {filteredOrders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center text-sm text-stone-500">
              No orders found for {business.businessName}.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order) => {
                const draft = billingDrafts[order.id] ?? {
                  totalAmount: order.totalAmount ?? "",
                  paidAmount: order.paidAmount ?? ""
                };
                const total = Number(draft.totalAmount) || 0;
                const paid = Number(draft.paidAmount) || 0;
                const balance = Math.max(0, total - paid);

                return (
                  <div
                    key={order.id}
                    className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs space-y-4"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div>
                        <h4 className="text-base font-bold text-stone-900">{order.clientName}</h4>
                        <p className="text-sm font-semibold" style={{ color: brandColor }}>
                          {order.garmentType}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500 mt-1">
                          <span className="flex items-center gap-1">
                            <Phone className="w-3.5 h-3.5" />
                            {order.clientPhone}
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            Delivery: {order.deliveryDate || "TBD"}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => setSelectedOrderId(order.id)}
                          className="px-3 py-2 rounded-xl border border-stone-300 hover:bg-stone-50 text-xs font-semibold flex items-center gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5" style={{ color: brandColor }} />
                          Measurements
                        </button>
                        <button
                          type="button"
                          onClick={() => setCostModalOrder(order)}
                          className="px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-1.5"
                        >
                          <Hammer className="w-3.5 h-3.5" />
                          + Cost & Karigar ({(order.expenseItems || []).length})
                        </button>
                        {order.clientPhone && (
                          <button
                          type="button"
                          onClick={() => {
                            setChatTargetCustomerId(order.clientUid || order.customerRecordId || order.id);
                            setActiveTab("chat");
                          }}
                          style={{ backgroundColor: brandColor }}
                          className="px-3 py-2 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          Chat
                        </button>
                          
                        )}
                        <button
                          onClick={() => handleCopyWhatsAppSummary(order)}
                          className="px-3 py-2 rounded-xl border border-stone-300 hover:bg-stone-50 text-xs font-semibold text-stone-700 flex items-center gap-1.5"
                        >
                          {copiedOrderId === order.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedOrderId === order.id ? "Copied" : "Copy Summary"}
                        </button>
                        <select
                          value={order.stage || 0}
                          onChange={(e) =>
                            updateDoc(doc(db, "orders", order.id), {
                              stage: Number(e.target.value)
                            })
                          }
                          style={{ backgroundColor: brandColor }}
                          className="px-3 py-2 rounded-xl text-white text-xs font-semibold"
                        >
                          {ORDER_STAGES.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.label}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={async () => {
                            if (window.confirm("Delete this order?")) {
                              await deleteDoc(doc(db, "orders", order.id));
                            }
                          }}
                          className="p-2 rounded-xl text-stone-400 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Billing Bar */}
                    <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-1.5">
                          <label className="text-xs text-stone-600">Total (₹):</label>
                          <input
                            type="number"
                            value={draft.totalAmount}
                            onChange={(e) =>
                              setBillingDrafts({
                                ...billingDrafts,
                                [order.id]: { ...draft, totalAmount: e.target.value }
                              })
                            }
                            className="w-24 px-2.5 py-1 rounded-lg border border-stone-300 bg-white text-xs font-semibold"
                          />
                        </div>
                        <div className="flex items-center gap-1.5">
                          <label className="text-xs text-stone-600">Paid (₹):</label>
                          <input
                            type="number"
                            value={draft.paidAmount}
                            onChange={(e) =>
                              setBillingDrafts({
                                ...billingDrafts,
                                [order.id]: { ...draft, paidAmount: e.target.value }
                              })
                            }
                            className="w-24 px-2.5 py-1 rounded-lg border border-stone-300 bg-white text-xs font-semibold"
                          />
                        </div>
                        <span className="text-xs font-bold" style={{ color: brandColor }}>
                          <IndianRupee className="w-3.5 h-3.5 inline" />
                          Amount Due: {formatINR(balance)}
                        </span>
                      </div>

                      <button
                        onClick={() => handleSaveBilling(order)}
                        disabled={savingBillId === order.id}
                        style={{ backgroundColor: brandColor }}
                        className="px-3.5 py-1.5 rounded-lg text-white text-xs font-semibold"
                      >
                        {savingBillId === order.id ? "Saving..." : "Save Payment"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ORDER ANALYTICS DASHBOARD */}
      {activeTab === "analytics" && (
        <AnalyticsDashboard orders={orders} customers={customers} brandColor={brandColor} />
      )}

      {/* TAB 3: CUSTOMERS */}
      {activeTab === "customers" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddWalkinCustomer}
            className="lg:col-span-4 bg-white rounded-2xl border border-stone-200 p-5 space-y-4 self-start"
          >
            <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <UserPlus className="w-4 h-4" style={{ color: brandColor }} />
              Add Walk-In Customer
            </h3>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Customer Name *
              </label>
              <input
                type="text"
                required
                value={walkinName}
                onChange={(e) => setWalkinName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Phone / WhatsApp *
              </label>
              <input
                type="tel"
                required
                value={walkinPhone}
                onChange={(e) => setWalkinPhone(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Outfit Type
              </label>
              <select
                value={walkinGarment}
                onChange={(e) => setWalkinGarment(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm bg-white"
              >
                <option value="">-- Select Outfit --</option>
                {GARMENT_TYPES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Cost / Fees (₹)
                </label>
                <input
                  type="number"
                  value={walkinCost}
                  onChange={(e) => setWalkinCost(e.target.value)}
                  placeholder="e.g. 3500"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Advance Paid (₹)
                </label>
                <input
                  type="number"
                  value={walkinPaid}
                  onChange={(e) => setWalkinPaid(e.target.value)}
                  placeholder="e.g. 1000"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Referred By (Optional)
              </label>
              <input
                type="text"
                value={walkinReferral}
                onChange={(e) => setWalkinReferral(e.target.value)}
                placeholder="Friend / client name or Instagram"
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
              />
            </div>

            {/* Full Measurements Section (Manual + Photo Upload) */}
            <div className="border-t border-stone-200 pt-3 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-800">Measurements</span>
                <div className="inline-flex bg-stone-100 p-0.5 rounded-lg text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setMeasurementMode("manual")}
                    className={`px-2.5 py-1 rounded-md ${
                      measurementMode === "manual" ? "bg-white shadow-2xs" : "text-stone-600"
                    }`}
                  >
                    Form
                  </button>
                  <button
                    type="button"
                    onClick={() => setMeasurementMode("photo")}
                    className={`px-2.5 py-1 rounded-md ${
                      measurementMode === "photo" ? "bg-white shadow-2xs" : "text-stone-600"
                    }`}
                  >
                    + Photo
                  </button>
                </div>
              </div>

              {measurementMode === "photo" ? (
                <div className="p-3 border border-dashed border-stone-300 rounded-xl text-center">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) setMeasurementPhoto(await compressImageFile(f));
                    }}
                    className="text-xs w-full"
                  />
                  {measurementPhoto && (
                    <img
                      src={measurementPhoto}
                      alt="Measurement slip"
                      className="max-h-36 mx-auto mt-2 rounded-lg border"
                    />
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <TailorDummyDiagram
                    activeField={activeDummyField}
                    bottomStyle={measurements.bottomStyle}
                    brandColor={brandColor}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    {UPPER_MEASUREMENT_FIELDS.map((f) => (
                      <div key={f.key}>
                        <label className="block text-[10px] font-semibold text-stone-600">
                          {f.label}
                        </label>
                        <input
                          type="text"
                          value={measurements[f.key]}
                          onFocus={() => setActiveDummyField(f.key)}
                          onChange={(e) =>
                            setMeasurements({ ...measurements, [f.key]: e.target.value })
                          }
                          placeholder="in"
                          className="w-full mt-0.5 px-2 py-1 rounded-lg border border-stone-300 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-stone-100">
                    <div className="col-span-2">
                      <select
                        value={measurements.bottomStyle}
                        onChange={(e) =>
                          setMeasurements({ ...measurements, bottomStyle: e.target.value })
                        }
                        className="w-full px-2.5 py-1 rounded-lg border border-stone-300 text-xs font-semibold bg-white"
                      >
                        {BOTTOM_STYLES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                    {LOWER_MEASUREMENT_FIELDS.map((f) => (
                      <div key={f.key}>
                        <label className="block text-[10px] font-semibold text-stone-600">
                          {f.key === "bottomLength"
                            ? `${measurements.bottomStyle} Length`
                            : f.label}
                        </label>
                        <input
                          type="text"
                          value={measurements[f.key]}
                          onFocus={() => setActiveDummyField(f.key)}
                          onChange={(e) =>
                            setMeasurements({ ...measurements, [f.key]: e.target.value })
                          }
                          placeholder="in"
                          className="w-full mt-0.5 px-2 py-1 rounded-lg border border-stone-300 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Private Workshop Notes
              </label>
              <textarea
                rows={2}
                value={walkinNotes}
                onChange={(e) => setWalkinNotes(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={addingCustomer}
              style={{ backgroundColor: brandColor }}
              className="w-full py-2.5 rounded-xl text-white text-xs font-semibold"
            >
              {addingCustomer ? "Adding..." : "Save Customer Record"}
            </button>
          </form>

          <div className="lg:col-span-8 space-y-3">
            {customers.map((c) => (
              <div
                key={c.id}
                className="bg-white rounded-2xl border border-stone-200 p-4 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-stone-900">{c.fullName}</h4>
                    {c.userId ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
                        <Link2 className="w-3 h-3" />
                        App Linked
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 text-[11px] font-semibold">
                        Walk-in
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-500 mt-0.5">{c.phone}</p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setChatTargetCustomerId(c.userId || c.id);
                    setActiveTab("chat");
                  }}
                  style={{ backgroundColor: brandColor }}
                  className="px-3.5 py-2 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Chat
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: BUSINESS PROFILE & BRANDING */}
      {activeTab === "branding" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-white rounded-2xl border border-stone-200 p-6 space-y-4 self-start text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Customer Connection Code
            </p>
            <div className="p-4 rounded-2xl bg-stone-50 border border-dashed border-stone-300">
              <p className="text-2xl font-mono font-bold" style={{ color: brandColor }}>
                {business.businessCode}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(business.businessCode || "");
                setCopiedCode(true);
                setTimeout(() => setCopiedCode(false), 2000);
              }}
              style={{ backgroundColor: brandColor }}
              className="w-full py-2.5 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copiedCode ? "Business Code Copied!" : "Copy Business Code"}
            </button>
          </div>

          <form
            onSubmit={handleSaveBranding}
            className="lg:col-span-8 bg-white rounded-2xl border border-stone-200 p-6 space-y-4"
          >
            <h3 className="text-base font-bold text-stone-900">
              Business Identity, Branding & Services
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Business Name *
                </label>
                <input
                  type="text"
                  required
                  value={bizNameDraft}
                  onChange={(e) => setBizNameDraft(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">City *</label>
                <input
                  type="text"
                  required
                  value={bizCityDraft}
                  onChange={(e) => setBizCityDraft(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Shop Address *
                </label>
                <input
                  type="text"
                  required
                  value={bizAddressDraft}
                  onChange={(e) => setBizAddressDraft(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  WhatsApp / Contact Phone
                </label>
                <input
                  type="tel"
                  value={bizPhoneDraft}
                  onChange={(e) => setBizPhoneDraft(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Brand Color</label>
                <input
                  type="color"
                  value={bizColorDraft}
                  onChange={(e) => setBizColorDraft(e.target.value)}
                  className="h-10 w-16 rounded-lg border border-stone-300 cursor-pointer"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Business Logo</label>
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-stone-300 text-xs font-semibold cursor-pointer hover:bg-stone-50">
                <Upload className="w-3.5 h-3.5" />
                Upload Custom Logo
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setBizLogoDraft(await compressImageFile(f, 400, 0.75));
                  }}
                  className="hidden"
                />
              </label>
            </div>

            <div className="border-t border-stone-200 pt-4 space-y-2">
              <p className="text-xs font-bold uppercase text-stone-600">Services & Starting Prices</p>
              <div className="space-y-2">
                {servicesDraft.map((srv, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between text-xs bg-stone-50 px-3 py-2 rounded-xl"
                  >
                    <span className="font-semibold">{srv.name}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-stone-600">
                        {srv.price ? `₹${srv.price}` : "Custom quote"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setServicesDraft(servicesDraft.filter((_, i) => i !== idx))}
                        className="text-red-500"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={newServiceName}
                  onChange={(e) => setNewServiceName(e.target.value)}
                  placeholder="Service name (e.g. Padded Blouse)"
                  className="flex-1 px-3 py-1.5 rounded-xl border border-stone-300 text-xs"
                />
                <input
                  type="number"
                  value={newServicePrice}
                  onChange={(e) => setNewServicePrice(e.target.value)}
                  placeholder="Price (₹)"
                  className="w-28 px-3 py-1.5 rounded-xl border border-stone-300 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newServiceName.trim()) return;
                    setServicesDraft([
                      ...servicesDraft,
                      { name: newServiceName.trim(), price: newServicePrice }
                    ]);
                    setNewServiceName("");
                    setNewServicePrice("");
                  }}
                  className="px-3 py-1.5 rounded-xl bg-stone-800 text-white text-xs font-semibold"
                >
                  Add
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingBrand}
              style={{ backgroundColor: brandColor }}
              className="px-6 py-2.5 rounded-xl text-white text-xs font-semibold"
            >
              {savingBrand ? "Saving..." : "Save Branding & Services"}
            </button>
          </form>
        </div>
      )}

      {/* TAB 5: TAILOR IN-APP CHAT */}
      {activeTab === "chat" && (
        <InAppChat
          role="tailor"
          business={business}
          customers={customers}
          orders={orders}
          user={user}
          userProfile={userProfile}
          brandColor={brandColor}
          initialCustomerId={chatTargetCustomerId}
        />
      )}

      {/* NEW ORDER MODAL */}
      {showNewOrderModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateOrder}
            className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <h3 className="text-lg font-bold text-stone-900">
                New Order — {business.businessName}
              </h3>
              <button type="button" onClick={() => setShowNewOrderModal(false)}>
                <X className="w-5 h-5 text-stone-500" />
              </button>
            </div>

            {orderFormError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{orderFormError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Saved Customer (Optional)
                </label>
                <select
                  value={orderCustId}
                  onChange={(e) => handleSelectCustomerForOrder(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs bg-white"
                >
                  <option value="">-- New / Walk-in Customer --</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName} ({c.phone})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Client Name *
                </label>
                <input
                  type="text"
                  required
                  value={orderClientName}
                  onChange={(e) => setOrderClientName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={orderClientPhone}
                  onChange={(e) => setOrderClientPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Outfit Type *
                </label>
                <select
                  required
                  value={orderGarment}
                  onChange={(e) => setOrderGarment(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs bg-white"
                >
                  <option value="">-- Select Outfit --</option>
                  {GARMENT_TYPES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Delivery Date
                </label>
                <input
                  type="date"
                  value={orderDeliveryDate}
                  onChange={(e) => setOrderDeliveryDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Total (₹)</label>
                  <input
                    type="number"
                    value={orderTotal}
                    onChange={(e) => setOrderTotal(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Paid (₹)</label>
                  <input
                    type="number"
                    value={orderPaid}
                    onChange={(e) => setOrderPaid(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
              </div>
            </div>

            <AIStyleRecommender
              garmentType={orderGarment}
              measurements={measurements}
              brandColor={brandColor}
              onApplyRecommendation={(summary) =>
                setOrderNotes((prev) => (prev ? `${prev}\n${summary}` : summary))
              }
            />

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Stitching & Design Notes
              </label>
              <textarea
                rows={2}
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="Neckline depth, padding, lining, or AI style notes..."
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
              />
            </div>

            <div className="border-t border-stone-200 pt-4 space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase text-stone-700">
                  Mandatory Measurements *
                </p>
                <div className="inline-flex bg-stone-100 p-1 rounded-xl text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setMeasurementMode("manual")}
                    className={`px-3 py-1 rounded-lg ${
                      measurementMode === "manual" ? "bg-white shadow-2xs" : "text-stone-600"
                    }`}
                  >
                    Enter All Fields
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
                <div className="p-5 border border-dashed border-stone-300 rounded-2xl text-center">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) setMeasurementPhoto(await compressImageFile(f));
                    }}
                    className="text-xs"
                  />
                  {measurementPhoto && (
                    <img
                      src={measurementPhoto}
                      alt="Slip"
                      className="max-h-48 mx-auto mt-3 rounded-xl"
                    />
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-5">
                    <TailorDummyDiagram
                      activeField={activeDummyField}
                      bottomStyle={measurements.bottomStyle}
                      brandColor={brandColor}
                    />
                  </div>
                  <div className="lg:col-span-7 space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {UPPER_MEASUREMENT_FIELDS.map((f) => (
                        <div key={f.key} className="p-2 rounded-xl border border-stone-200">
                          <label className="block text-[11px] font-semibold">{f.label} *</label>
                          <input
                            type="text"
                            required
                            value={measurements[f.key]}
                            onFocus={() => setActiveDummyField(f.key)}
                            onChange={(e) =>
                              setMeasurements({ ...measurements, [f.key]: e.target.value })
                            }
                            className="w-full mt-1 px-2 py-1 rounded-lg border border-stone-300 text-xs"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="bg-stone-50 p-3 rounded-xl border border-stone-200 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">Lower Body *</span>
                        <select
                          value={measurements.bottomStyle}
                          onChange={(e) =>
                            setMeasurements({ ...measurements, bottomStyle: e.target.value })
                          }
                          className="px-2.5 py-1 rounded-lg border border-stone-300 text-xs font-semibold bg-white"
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
                                ? `${measurements.bottomStyle} Length`
                                : f.label}{" "}
                              *
                            </label>
                            <input
                              type="text"
                              required
                              value={measurements[f.key]}
                              onFocus={() => setActiveDummyField(f.key)}
                              onChange={(e) =>
                                setMeasurements({ ...measurements, [f.key]: e.target.value })
                              }
                              className="w-full mt-1 px-2 py-1 rounded-lg border border-stone-300 text-xs"
                            />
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
                onClick={() => setShowNewOrderModal(false)}
                className="px-4 py-2 rounded-xl border border-stone-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingOrder}
                style={{ backgroundColor: brandColor }}
                className="px-5 py-2 rounded-xl text-white text-xs font-semibold"
              >
                {savingOrder ? "Saving Order..." : "Create Order"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* VIEW MEASUREMENTS + OPTIONAL TAILOR CUSTOM FIELDS MODAL */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <h3 className="text-lg font-bold text-stone-900">
                {selectedOrder.clientName} — {selectedOrder.garmentType}
              </h3>
              <button onClick={() => setSelectedOrderId(null)}>
                <X className="w-5 h-5 text-stone-500" />
              </button>
            </div>

            {selectedOrder.measurementMode === "photo" && selectedOrder.measurementPhoto ? (
              <img
                src={selectedOrder.measurementPhoto}
                alt="Measurement slip"
                className="max-h-[55vh] mx-auto rounded-2xl border border-stone-300"
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                <div className="md:col-span-5">
                  <TailorDummyDiagram
                    activeField={null}
                    bottomStyle={selectedOrder.measurements?.bottomStyle || "Pant"}
                    brandColor={brandColor}
                  />
                </div>
                <div className="md:col-span-7 space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {UPPER_MEASUREMENT_FIELDS.map((f) => (
                      <div key={f.key} className="p-2.5 rounded-xl bg-stone-50 border border-stone-200">
                        <p className="text-[11px] text-stone-500">{f.label}</p>
                        <p className="text-sm font-bold">{selectedOrder.measurements?.[f.key] || "—"}</p>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {LOWER_MEASUREMENT_FIELDS.map((f) => (
                      <div key={f.key} className="p-2.5 rounded-xl bg-stone-50 border border-stone-200">
                        <p className="text-[11px] text-stone-500">
                          {f.key === "bottomLength"
                            ? `${selectedOrder.measurements?.bottomStyle || "Pant"} Length`
                            : f.label}
                        </p>
                        <p className="text-sm font-bold">{selectedOrder.measurements?.[f.key] || "—"}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="border-t border-stone-200 pt-4 space-y-3">
              <p className="text-xs font-bold uppercase" style={{ color: brandColor }}>
                Optional Additional Tailor Measurements
              </p>
              <div className="flex flex-wrap gap-2">
                {(selectedOrder.customMeasurements || []).map((item) => (
                  <span
                    key={item.id}
                    className="px-3 py-1 rounded-full bg-stone-100 text-xs font-semibold flex items-center gap-2"
                  >
                    {item.label}: {item.value}
                    <button
                      type="button"
                      onClick={() =>
                        updateDoc(doc(db, "orders", selectedOrder.id), {
                          customMeasurements: selectedOrder.customMeasurements.filter(
                            (c) => c.id !== item.id
                          )
                        })
                      }
                      className="text-red-500"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <form onSubmit={handleAddCustomMeasurement} className="flex gap-2">
                <input
                  type="text"
                  value={newCustomLabel}
                  onChange={(e) => setNewCustomLabel(e.target.value)}
                  placeholder="Field name (e.g. Armhole / Ghera)"
                  className="flex-1 px-3 py-1.5 rounded-xl border border-stone-300 text-xs"
                />
                <input
                  type="text"
                  value={newCustomValue}
                  onChange={(e) => setNewCustomValue(e.target.value)}
                  placeholder='Value (e.g. 16")'
                  className="w-28 px-3 py-1.5 rounded-xl border border-stone-300 text-xs"
                />
                <button
                  type="submit"
                  style={{ backgroundColor: brandColor }}
                  className="px-4 py-1.5 rounded-xl text-white text-xs font-semibold"
                >
                  + Add
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* TAILOR-ONLY: + COST & KARIGAR MODAL */}
      {costModalOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  Costing & Karigar Ledger (Private)
                </h3>
                <p className="text-xs text-stone-500">
                  {costModalOrder.clientName} — {costModalOrder.garmentType}
                </p>
              </div>
              <button onClick={() => setCostModalOrder(null)}>
                <X className="w-5 h-5 text-stone-500" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newExpense.amount || Number(newExpense.amount) <= 0) return;
                const item = {
                  id: `${Date.now()}`,
                  category: newExpense.category,
                  description: newExpense.description.trim(),
                  amount: Number(newExpense.amount),
                  karigarName: newExpense.karigarName.trim(),
                  workStatus: newExpense.workStatus
                };
                const updatedItems = [...(costModalOrder.expenseItems || []), item];
                await updateDoc(doc(db, "orders", costModalOrder.id), {
                  expenseItems: updatedItems
                });
                setCostModalOrder({ ...costModalOrder, expenseItems: updatedItems });
                setNewExpense({
                  category: "Astar / Lining",
                  description: "",
                  amount: "",
                  karigarName: "",
                  workStatus: "Assigned"
                });
              }}
              className="bg-stone-50 rounded-2xl p-4 border border-stone-200 space-y-3"
            >
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={newExpense.category}
                  onChange={(e) => setNewExpense({ ...newExpense, category: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-stone-300 text-xs bg-white"
                >
                  <option>Astar / Lining</option>
                  <option>Dyeing</option>
                  <option>Handwork / Zardozi</option>
                  <option>Karigar Stitching</option>
                  <option>Lace / Latkan</option>
                  <option>Fabric / Raw Material</option>
                  <option>Other Material</option>
                </select>
                <input
                  type="number"
                  required
                  placeholder="Amount (₹) *"
                  value={newExpense.amount}
                  onChange={(e) => setNewExpense({ ...newExpense, amount: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-stone-300 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder="Karigar Name (optional)"
                  value={newExpense.karigarName}
                  onChange={(e) => setNewExpense({ ...newExpense, karigarName: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-stone-300 text-xs"
                />
                <select
                  value={newExpense.workStatus}
                  onChange={(e) => setNewExpense({ ...newExpense, workStatus: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-stone-300 text-xs bg-white"
                >
                  <option>Assigned</option>
                  <option>In Progress</option>
                  <option>Completed</option>
                </select>
              </div>

              <input
                type="text"
                placeholder="Notes (e.g. 2m crepe astar, maggam border)"
                value={newExpense.description}
                onChange={(e) => setNewExpense({ ...newExpense, description: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
              />

              <button
                type="submit"
                style={{ backgroundColor: brandColor }}
                className="w-full py-2 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Add Cost / Karigar Entry
              </button>
            </form>

            <div className="space-y-2">
              {(costModalOrder.expenseItems || []).length === 0 ? (
                <p className="text-xs text-stone-400 text-center py-4">
                  No expenses logged for this outfit yet.
                </p>
              ) : (
                (costModalOrder.expenseItems || []).map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl border border-stone-200 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-stone-900">
                        {item.category} — ₹{item.amount}
                      </p>
                      <p className="text-stone-500">
                        {item.karigarName ? `Karigar: ${item.karigarName}` : "Material / Studio"}
                        {item.description ? ` • ${item.description}` : ""}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={async () => {
                        const nextStatus =
                          item.workStatus === "Assigned"
                            ? "In Progress"
                            : item.workStatus === "In Progress"
                              ? "Completed"
                              : "Assigned";
                        const updatedItems = (costModalOrder.expenseItems || []).map((it) =>
                          it.id === item.id ? { ...it, workStatus: nextStatus } : it
                        );
                        await updateDoc(doc(db, "orders", costModalOrder.id), {
                          expenseItems: updatedItems
                        });
                        setCostModalOrder({ ...costModalOrder, expenseItems: updatedItems });
                      }}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        item.workStatus === "Completed"
                          ? "bg-emerald-100 text-emerald-800"
                          : item.workStatus === "In Progress"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-stone-100 text-stone-700"
                      }`}
                    >
                      {item.workStatus}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}