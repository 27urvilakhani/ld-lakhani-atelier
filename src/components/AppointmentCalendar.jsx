import React, { useState, useMemo } from 'react';
import {
  collection,
  addDoc,
  updateDoc,
  doc,
  serverTimestamp
} from 'firebase/firestore';
import { Calendar, Clock, Plus, CheckCircle2, XCircle } from 'lucide-react';
import { db } from '../firebase';
import { APPOINTMENT_TYPES } from '../constants/tailoring';

const TIME_SLOTS = [
  "10:30 AM",
  "11:30 AM",
  "12:30 PM",
  "02:30 PM",
  "04:00 PM",
  "05:30 PM",
  "07:00 PM"
];

function getTodayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

export default function AppointmentCalendar({
  role,
  appointments = [],
  business,
  connectedBusinesses = [],
  user,
  userProfile,
  brandColor = "#5c1218"
}) {
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [selectedBizId, setSelectedBizId] = useState(
    business?.id || connectedBusinesses[0]?.id || ""
  );
  const [apptType, setApptType] = useState(APPOINTMENT_TYPES[0]);
  const [apptDate, setApptDate] = useState(getTodayISO());
  const [apptSlot, setApptSlot] = useState(TIME_SLOTS[0]);
  const [apptNotes, setApptNotes] = useState("");
  const [clientNameInput, setClientNameInput] = useState(userProfile?.fullName || "");
  const [clientPhoneInput, setClientPhoneInput] = useState(userProfile?.phone || "");
  const [saving, setSaving] = useState(false);

  const activeBizId = business?.id || selectedBizId || connectedBusinesses[0]?.id || "";

  const filteredAppointments = useMemo(() => {
    return appointments
      .filter((a) => !selectedDate || a.date === selectedDate)
      .sort((a, b) => (a.timeSlot || "").localeCompare(b.timeSlot || ""));
  }, [appointments, selectedDate]);

  const handleBookAppointment = async (e) => {
    e.preventDefault();
    const targetBiz =
      business || connectedBusinesses.find((b) => b.id === activeBizId);
    if (!targetBiz) {
      alert("Please select a tailoring studio first.");
      return;
    }

    setSaving(true);
    try {
      await addDoc(collection(db, "appointments"), {
        businessId: targetBiz.id,
        businessName: targetBiz.businessName,
        clientUid: role === "customer" ? user.uid : "",
        clientName:
          role === "customer"
            ? userProfile?.fullName || user.displayName || user.email
            : clientNameInput.trim(),
        clientPhone:
          role === "customer" ? userProfile?.phone || "" : clientPhoneInput.trim(),
        type: apptType,
        date: apptDate,
        timeSlot: apptSlot,
        notes: apptNotes.trim(),
        status: "Pending",
        requestedBy: role,
        createdAt: serverTimestamp()
      });
      setApptNotes("");
      if (role === "tailor") {
        setClientNameInput("");
        setClientPhoneInput("");
      }
      setSelectedDate(apptDate);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form
        onSubmit={handleBookAppointment}
        className="lg:col-span-5 bg-white rounded-2xl border border-stone-200 p-5 space-y-4 self-start"
      >
        <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
          <Plus className="w-4 h-4" style={{ color: brandColor }} />
          {role === "tailor" ? "Schedule Studio Appointment" : "Book Fitting / Measurement Visit"}
        </h3>

        {role === "customer" && (
          <div>
            <label className="block text-xs font-medium text-stone-700 mb-1">
              Select Tailoring Studio *
            </label>
            <select
              required
              value={activeBizId}
              onChange={(e) => setSelectedBizId(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-xs bg-white"
            >
              {connectedBusinesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.businessName} ({b.city})
                </option>
              ))}
            </select>
          </div>
        )}

        {role === "tailor" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Client Name *
              </label>
              <input
                type="text"
                required
                value={clientNameInput}
                onChange={(e) => setClientNameInput(e.target.value)}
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
                value={clientPhoneInput}
                onChange={(e) => setClientPhoneInput(e.target.value.replace(/\D/g, "").slice(0, 10))}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
              />
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-stone-700 mb-1">Visit Purpose *</label>
          <select
            value={apptType}
            onChange={(e) => setApptType(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-xs bg-white"
          >
            {APPOINTMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-stone-700 mb-1">Date *</label>
            <input
              type="date"
              required
              min={getTodayISO()}
              value={apptDate}
              onChange={(e) => setApptDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700 mb-1">Time Slot *</label>
            <select
              value={apptSlot}
              onChange={(e) => setApptSlot(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs bg-white"
            >
              {TIME_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-stone-700 mb-1">Notes (Optional)</label>
          <input
            type="text"
            value={apptNotes}
            onChange={(e) => setApptNotes(e.target.value)}
            placeholder="e.g. Bridal blouse first trial"
            className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-xs"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          style={{ backgroundColor: brandColor }}
          className="w-full py-2.5 rounded-xl text-white text-xs font-semibold"
        >
          {saving ? "Booking..." : "Confirm Appointment Slot"}
        </button>
      </form>

      <div className="lg:col-span-7 bg-white rounded-2xl border border-stone-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4" style={{ color: brandColor }} />
            <h3 className="text-base font-bold text-stone-900">Calendar Schedule</h3>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-stone-300 text-xs font-semibold"
            />
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate("")}
                className="px-2.5 py-1.5 rounded-xl bg-stone-100 text-xs font-semibold text-stone-700"
              >
                Show All ({appointments.length})
              </button>
            )}
          </div>
        </div>

        {filteredAppointments.length === 0 ? (
          <div className="py-10 text-center text-xs text-stone-500">
            No appointments scheduled for this date.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredAppointments.map((appt) => (
              <div
                key={appt.id}
                className="p-3.5 rounded-2xl border border-stone-200 bg-stone-50/70 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className="text-xs font-bold px-2.5 py-0.5 rounded-full text-white"
                      style={{ backgroundColor: brandColor }}
                    >
                      <Clock className="w-3 h-3 inline mr-1" />
                      {appt.timeSlot}
                    </span>
                    <span className="text-xs font-semibold text-stone-600">{appt.date}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        appt.status === "Confirmed"
                          ? "bg-emerald-100 text-emerald-800"
                          : appt.status === "Cancelled"
                          ? "bg-red-100 text-red-700"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {appt.status}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-stone-900 mt-1">
                    {appt.type} — {role === "tailor" ? appt.clientName : appt.businessName}
                  </p>
                  {appt.notes && <p className="text-xs text-stone-500 mt-0.5">{appt.notes}</p>}
                </div>

                {appt.status !== "Cancelled" &&
                  (appt.status !== "Confirmed" &&
                    ((role === "tailor" && appt.requestedBy !== "tailor") ||
                      (role === "customer" && appt.requestedBy === "tailor"))) && (
                  <div className="flex items-center gap-1.5">
                    {appt.status === "Pending" && appt.requestedBy === role && (
                  <span className="text-[11px] font-semibold text-amber-700">
                    Waiting for {role === "customer" ? "tailor" : "client"} to confirm
                  </span>
                )}
                    {appt.status !== "Confirmed" && (
                      <button
                        type="button"
                        onClick={() =>
                          updateDoc(doc(db, "appointments", appt.id), { status: "Confirmed" })
                        }
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Confirm
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        updateDoc(doc(db, "appointments", appt.id), { status: "Cancelled" })
                      }
                      className="px-2.5 py-1.5 rounded-xl border border-stone-300 text-xs font-semibold text-stone-600 hover:text-red-600 flex items-center gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}