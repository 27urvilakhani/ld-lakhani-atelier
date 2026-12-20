import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp
} from "firebase/firestore";
import { db } from "../firebase";
import { Send, MessageSquare, AlertCircle, User, Store } from "lucide-react";

function formatChatTimestamp(ms) {
  if (!ms) return "";
  const d = new Date(ms);
  const now = new Date();

  const timeStr = d.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit"
  });

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfMsgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfMsgDay) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return `Today ${timeStr}`;
  if (diffDays === 1) return `Yesterday ${timeStr}`;
  if (diffDays >= 2 && diffDays < 7) {
    const weekday = d.toLocaleDateString([], { weekday: "long" });
    return `${weekday} ${timeStr}`;
  }
  const dateStr = d.toLocaleDateString([], { day: "numeric", month: "short" });
  return `${dateStr} ${timeStr}`;
}

export default function InAppChat({
  role,
  business,
  customers = [],
  orders = [],
  connectedBusinesses = [],
  user,
  userProfile,
  brandColor = "#5c1218",
  initialCustomerId = ""
}) {
  const isTailor = role === "tailor";

  const [selectedCustomerId, setSelectedCustomerId] = useState(initialCustomerId || "");
  const [selectedBusinessId, setSelectedBusinessId] = useState("");
  const [allBusinessMessages, setAllBusinessMessages] = useState([]);
  const [clientMessages, setClientMessages] = useState([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState("");
  const bottomRef = useRef(null);

  // Sync when Tailor clicks the "Chat" button beside a specific customer
  useEffect(() => {
    if (isTailor && initialCustomerId) {
      setSelectedCustomerId(initialCustomerId);
    }
  }, [isTailor, initialCustomerId]);

  // Auto-select first connected studio on Customer side
  useEffect(() => {
    if (!isTailor && !selectedBusinessId && connectedBusinesses.length > 0) {
      setSelectedBusinessId(connectedBusinesses[0].id);
    }
  }, [isTailor, connectedBusinesses, selectedBusinessId]);

  const effectiveBusinessId = isTailor
    ? business?.id || ""
    : selectedBusinessId || "";

  // 1) TAILOR SIDE: Listen to ALL messages for this businessId so no message is ever missed
  useEffect(() => {
    if (!isTailor || !effectiveBusinessId) {
      setAllBusinessMessages([]);
      return;
    }

    const q = query(
      collection(db, "messages"),
      where("businessId", "==", effectiveBusinessId)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        setChatError("");
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => {
            const ta = a.createdAtMs || a.createdAt?.toMillis?.() || 0;
            const tb = b.createdAtMs || b.createdAt?.toMillis?.() || 0;
            return ta - tb;
          });
        setAllBusinessMessages(list);
      },
      (err) => {
        console.error("Tailor chat listener error:", err);
        setChatError(err.message || "Could not load messages. Check Firestore rules.");
      }
    );

    return () => unsub();
  }, [isTailor, effectiveBusinessId]);

  // Merge registered/walk-in customers with anyone who sent a message to this studio
const tailorClientList = useMemo(() => {
    if (!isTailor) return [];
    const map = new Map();

    // 1. Add from customers collection
    customers.forEach((c) => {
      const id = c.userId || c.id;
      if (!id) return;
      map.set(id, {
        id,
        fullName: c.fullName || "Client",
        phone: c.phone || "Client"
      });
    });

    // 2. Add from orders (in case a client placed an order without a customer record)
    orders.forEach((o) => {
      const id = o.clientUid || o.customerRecordId || o.id;
      if (!id) return;
      if (!map.has(id)) {
        map.set(id, {
          id,
          fullName: o.clientName || "Client",
          phone: o.clientPhone || "Order Client"
        });
      }
    });

    // 3. Add anyone who has messaged this business
    allBusinessMessages.forEach((m) => {
      if (!m.customerId) return;
      if (!map.has(m.customerId)) {
        map.set(m.customerId, {
          id: m.customerId,
          fullName: m.customerName || "Customer",
          phone: "App Message"
        });
      }
    });

    return Array.from(map.values());
  }, [isTailor, customers, orders, allBusinessMessages]);

  // Auto-select first client on Tailor side if none selected yet
  useEffect(() => {
    if (isTailor && !selectedCustomerId && tailorClientList.length > 0) {
      setSelectedCustomerId(tailorClientList[0].id);
    }
  }, [isTailor, tailorClientList, selectedCustomerId]);

  const activeCustomer = useMemo(
    () => tailorClientList.find((c) => c.id === selectedCustomerId) || null,
    [tailorClientList, selectedCustomerId]
  );

  const activeBusiness = useMemo(
    () =>
      isTailor
        ? business
        : connectedBusinesses.find((b) => b.id === selectedBusinessId) || null,
    [isTailor, business, connectedBusinesses, selectedBusinessId]
  );

  const effectiveCustomerId = isTailor
    ? activeCustomer?.id || ""
    : user?.uid || "";

  const threadId =
    effectiveBusinessId && effectiveCustomerId
      ? `${effectiveBusinessId}__${effectiveCustomerId}`
      : "";

  // 2) CUSTOMER SIDE: Listen to this specific threadId
  useEffect(() => {
    if (isTailor || !threadId) {
      setClientMessages([]);
      return;
    }

    const q = query(
      collection(db, "messages"),
      where("threadId", "==", threadId)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        setChatError("");
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => {
            const ta = a.createdAtMs || a.createdAt?.toMillis?.() || 0;
            const tb = b.createdAtMs || b.createdAt?.toMillis?.() || 0;
            return ta - tb;
          });
        setClientMessages(list);
      },
      (err) => {
        console.error("Customer chat listener error:", err);
        setChatError(err.message || "Could not load messages. Check Firestore rules.");
      }
    );

    return () => unsub();
  }, [isTailor, threadId]);

  const messages = useMemo(() => {
    if (isTailor) {
      return allBusinessMessages.filter((m) => m.customerId === selectedCustomerId);
    }
    return clientMessages;
  }, [isTailor, allBusinessMessages, selectedCustomerId, clientMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    if (!user?.uid) {
      setChatError("You must be signed in to send a message.");
      return;
    }
    if (!threadId) {
      setChatError("Select a conversation first.");
      return;
    }

    setSending(true);
    setChatError("");

    try {
      await addDoc(collection(db, "messages"), {
        threadId,
        businessId: effectiveBusinessId,
        businessName: activeBusiness?.businessName || "Studio",
        customerId: effectiveCustomerId,
        customerName: isTailor
          ? activeCustomer?.fullName || "Client"
          : userProfile?.fullName || user?.displayName || "Customer",
        senderUid: user.uid,
        senderRole: isTailor ? "tailor" : "customer",
        senderName: isTailor
          ? activeBusiness?.businessName || "Tailor"
          : userProfile?.fullName || user?.displayName || "Customer",
        text: clean,
        createdAtMs: Date.now(),
        createdAt: serverTimestamp()
      });
      setText("");
    } catch (err) {
      console.error("Send message error:", err);
      setChatError(err.message || "Failed to send message. Check Firestore rules.");
    } finally {
      setSending(false);
    }
  };

  const partnerList = isTailor ? tailorClientList : connectedBusinesses;

  return (
    <div
      style={{ minHeight: 460 }}
      className="grid grid-cols-1 md:grid-cols-12 gap-4 bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-xs"
    >
      {/* Left Sidebar: Conversations */}
      <div
        style={{ maxHeight: 460 }}
        className="md:col-span-4 border-b md:border-b-0 md:border-r border-stone-200 bg-stone-50/60 p-3 space-y-2 overflow-y-auto"
      >
        <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500 px-2 pt-1">
          {isTailor ? "Clients" : "Connected Studios"} ({partnerList.length})
        </p>

        {partnerList.length === 0 ? (
          <p className="text-xs text-stone-400 px-2 py-4">
            {isTailor
              ? "No customers yet."
              : "Connect with a tailor studio first to start chatting."}
          </p>
        ) : (
          partnerList.map((item) => {
            const id = item.id;
            const active = isTailor
              ? selectedCustomerId === id
              : selectedBusinessId === id;
            const label = isTailor ? item.fullName : item.businessName;
            const sub = isTailor ? item.phone || "Client" : item.city || "Studio";

            return (
              <button
                key={id}
                type="button"
                onClick={() =>
                  isTailor
                    ? setSelectedCustomerId(id)
                    : setSelectedBusinessId(id)
                }
                style={active ? { backgroundColor: brandColor } : {}}
                className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-2.5 transition ${
                  active
                    ? "text-white"
                    : "bg-white border border-stone-200 text-stone-800 hover:bg-stone-100"
                }`}
              >
                {isTailor ? (
                  <User className="w-4 h-4 shrink-0" />
                ) : (
                  <Store className="w-4 h-4 shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">{label}</p>
                  <p
                    className={`text-[10px] truncate ${
                      active ? "text-white/80" : "text-stone-400"
                    }`}
                  >
                    {sub}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Right Pane: Messages */}
      <div style={{ height: 460 }} className="md:col-span-8 flex flex-col">
        <div className="px-4 py-3 border-b border-stone-200 bg-[#faf7f2] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4" style={{ color: brandColor }} />
            <span className="text-sm font-semibold text-stone-900">
              {isTailor
                ? activeCustomer?.fullName || "Select a client"
                : activeBusiness?.businessName || "Select a studio"}
            </span>
          </div>
          <span className="text-[10px] uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full font-semibold">
            Live
          </span>
        </div>

        {chatError && (
          <div className="mx-3 mt-2 p-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{chatError}</span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-stone-50/40">
          {!threadId ? (
            <p className="text-xs text-stone-400 text-center py-10">
              Select a conversation on the left to start chatting.
            </p>
          ) : messages.length === 0 ? (
            <p className="text-xs text-stone-400 text-center py-10">
              No messages yet. Say hi to start the conversation!
            </p>
          ) : (
            messages.map((m) => {
              const isMine = m.senderUid === user?.uid;
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
                >
                  <div
                    style={isMine ? { backgroundColor: brandColor } : {}}
                    className={`max-w-[80%] px-3.5 py-2 rounded-2xl text-sm shadow-xs ${
                      isMine
                        ? "text-white rounded-br-sm"
                        : "bg-white border border-stone-200 text-stone-800 rounded-bl-sm"
                    }`}
                  >
                    {m.text}
                  </div>
                  <span className="text-[10px] text-stone-400 mt-0.5 px-1">
                    {m.senderName || (isMine ? "You" : "Atelier")} •{" "}
                    {formatChatTimestamp(m.createdAtMs || m.createdAt?.toMillis?.())}
                  </span>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={handleSend}
          className="p-2.5 border-t border-stone-200 bg-white flex items-center gap-2"
        >
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type a message..."
            className="flex-1 px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-[#5c1218]"
          />
          <button
            type="submit"
            disabled={sending || !text.trim() || !threadId}
            style={{ backgroundColor: brandColor }}
            className="px-3.5 py-2 rounded-xl text-white text-sm font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
}