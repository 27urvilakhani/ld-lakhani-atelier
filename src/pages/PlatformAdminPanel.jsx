import React, { useState, useEffect } from 'react';
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  updateDoc,
  serverTimestamp
} from 'firebase/firestore';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  MessageCircle,
  Store,
  ExternalLink,
  Image as ImageIcon
} from 'lucide-react';
import { db } from '../firebase';

export default function PlatformAdminPanel({ onOpenLakhaniWorkspace }) {
  const [businesses, setBusinesses] = useState([]);
  const [unverifiedUsers, setUnverifiedUsers] = useState([]);
  const [statusFilter, setStatusFilter] = useState('Pending');
  const [remarks, setRemarks] = useState({});
  const [updatingId, setUpdatingId] = useState(null);
  const [previewImg, setPreviewImg] = useState(null);

  // Live listener for all Tailor businesses
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'businesses'), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setBusinesses(list);
    });
    return () => unsub();
  }, []);

  // Live listener for unverified WhatsApp users (both Tailors and Customers)
  useEffect(() => {
    const q = query(
      collection(db, 'users'),
      where('role', 'in', ['tailor', 'customer'])
    );
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((u) => u.phoneVerified !== true);
      setUnverifiedUsers(list);
    });
    return () => unsub();
  }, []);

  const handleMarkWhatsAppVerified = async (userId, name) => {
    setUpdatingId(userId);
    try {
      await updateDoc(doc(db, 'users', userId), {
        phoneVerified: true
      });
      alert(`WhatsApp marked as verified for ${name || 'user'}!`);
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleBusinessStatus = async (bizId, newStatus) => {
    setUpdatingId(bizId);
    try {
      const note = (remarks[bizId] || '').trim();
      await updateDoc(doc(db, 'businesses', bizId), {
        verificationStatus: newStatus,
        adminNote: note,
        reviewedAt: serverTimestamp()
      });
      setRemarks((prev) => ({ ...prev, [bizId]: '' }));
    } catch (err) {
      alert('Error updating status: ' + err.message);
    } finally {
      setUpdatingId(null);
    }
  };

  const counts = {
    Pending: businesses.filter((b) => (b.verificationStatus || 'Pending') === 'Pending').length,
    AdditionalInfoRequired: businesses.filter((b) => b.verificationStatus === 'AdditionalInfoRequired').length,
    Approved: businesses.filter((b) => b.verificationStatus === 'Approved').length,
    Rejected: businesses.filter((b) => b.verificationStatus === 'Rejected').length
  };

  const filteredBusinesses = businesses.filter((b) =>
    statusFilter === 'All' ? true : (b.verificationStatus || 'Pending') === statusFilter
  );

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-[#5c1218]" />
            Platform Admin Dashboard
          </h1>
          <p className="text-xs text-stone-500 mt-1">
            Verify WhatsApp numbers (Tailors &amp; Customers) and approve tailoring studios.
          </p>
        </div>

        {onOpenLakhaniWorkspace && (
          <button
            type="button"
            onClick={onOpenLakhaniWorkspace}
            className="px-4 py-2.5 rounded-xl bg-[#5c1218] hover:bg-[#470d12] text-white text-xs font-semibold flex items-center gap-2 transition"
          >
            <Store className="w-4 h-4" />
            Open LD Lakhani Atelier Workspace
          </button>
        )}
      </div>

      {/* Pending WhatsApp Verifications (Tailors + Customers) */}
      <div className="bg-white rounded-2xl border border-emerald-200 p-5 space-y-4 shadow-2xs">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-emerald-600" />
            Pending WhatsApp Verifications ({unverifiedUsers.length})
          </h2>
        </div>

        {unverifiedUsers.length === 0 ? (
          <p className="text-xs text-stone-500">All Tailors and Customers are WhatsApp verified.</p>
        ) : (
          <div className="space-y-2.5">
            {unverifiedUsers.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#fbf8f3] border border-stone-200"
              >
                <div className="text-xs space-y-0.5">
                  <p className="font-bold text-stone-900">
                    {u.fullName || 'Unnamed User'}{' '}
                    <span className="ml-1.5 px-2 py-0.5 rounded-full bg-stone-200 text-stone-700 text-[10px] uppercase">
                      {u.role}
                    </span>
                  </p>
                  <p className="text-stone-600">
                    WhatsApp: <strong>+91 {u.phone || '-'}</strong> · {u.email}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={updatingId === u.id}
                  onClick={() => handleMarkWhatsAppVerified(u.id, u.fullName)}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                >
                  {updatingId === u.id ? 'Updating...' : 'Mark WhatsApp Verified'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Business Approval Status Tabs */}
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'Pending', label: `Pending (${counts.Pending})` },
            { key: 'AdditionalInfoRequired', label: `Info Required (${counts.AdditionalInfoRequired})` },
            { key: 'Approved', label: `Approved (${counts.Approved})` },
            { key: 'Rejected', label: `Rejected (${counts.Rejected})` },
            { key: 'All', label: `All (${businesses.length})` }
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                statusFilter === tab.key
                  ? 'bg-[#5c1218] text-white border-[#5c1218]'
                  : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Business Cards */}
        {filteredBusinesses.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center text-xs text-stone-500">
            No businesses in &quot;{statusFilter}&quot; status.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {filteredBusinesses.map((biz) => {
              const status = biz.verificationStatus || 'Pending';
              const proofUrl = biz.verificationDocUrl || biz.businessProofPhoto;

              return (
                <div
                  key={biz.id}
                  className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4 shadow-2xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-serif font-bold text-stone-900">
                          {biz.businessName || 'Unnamed Studio'}
                        </h3>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            status === 'Approved'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : status === 'Rejected'
                                ? 'bg-red-50 text-red-700 border border-red-200'
                                : status === 'AdditionalInfoRequired'
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : 'bg-blue-50 text-blue-700 border border-blue-200'
                          }`}
                        >
                          {status === 'Approved' && <CheckCircle2 className="w-3 h-3" />}
                          {status === 'Rejected' && <XCircle className="w-3 h-3" />}
                          {status === 'AdditionalInfoRequired' && <AlertTriangle className="w-3 h-3" />}
                          {status === 'Pending' && <Clock className="w-3 h-3" />}
                          {status}
                        </span>
                      </div>

                      <p className="text-xs text-stone-600">
                        Owner: <strong>{biz.ownerName || '-'}</strong> · Phone:{' '}
                        <strong>+91 {biz.ownerPhone || biz.phone || '-'}</strong> ·{' '}
                        {biz.ownerEmail || '-'}
                      </p>
                      <p className="text-xs text-stone-500">
                        {biz.address || biz.shopAddress || '-'}, {biz.city || '-'}
                      </p>
                    </div>

                    {proofUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewImg(proofUrl)}
                        className="px-3 py-1.5 rounded-xl border border-stone-300 text-xs font-semibold text-stone-700 hover:bg-stone-50 flex items-center gap-1.5"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-[#5c1218]" />
                        View Proof
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  {biz.tailorReply && (
                    <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-950">
                      <strong>Tailor Resubmission Note:</strong> {biz.tailorReply}
                    </div>
                  )}

                  {biz.adminNote && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                      <strong>Last Admin Remark:</strong> {biz.adminNote}
                    </div>
                  )}

                  {/* Admin Action Controls */}
                  <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-stone-100">
                    <input
                      type="text"
                      value={remarks[biz.id] || ''}
                      onChange={(e) =>
                        setRemarks((prev) => ({ ...prev, [biz.id]: e.target.value }))
                      }
                      placeholder="Optional remark / reason (shown to tailor)..."
                      className="flex-1 px-3 py-2 rounded-xl border border-stone-300 text-xs"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={updatingId === biz.id}
                        onClick={() => handleBusinessStatus(biz.id, 'Approved')}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={updatingId === biz.id}
                        onClick={() => handleBusinessStatus(biz.id, 'AdditionalInfoRequired')}
                        className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold"
                      >
                        Request Info
                      </button>
                      <button
                        type="button"
                        disabled={updatingId === biz.id}
                        onClick={() => handleBusinessStatus(biz.id, 'Rejected')}
                        className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Proof Image Preview Modal */}
      {previewImg && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setPreviewImg(null)}
        >
          <div
            className="bg-white rounded-2xl p-3 max-w-2xl w-full space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={previewImg}
              alt="Business Verification Proof"
              className="w-full max-h-[75vh] object-contain rounded-xl"
            />
            <button
              type="button"
              onClick={() => setPreviewImg(null)}
              className="w-full py-2 rounded-xl bg-stone-900 text-white text-xs font-semibold"
            >
              Close Preview
            </button>
          </div>
        </div>
      )}
    </div>
  );
}