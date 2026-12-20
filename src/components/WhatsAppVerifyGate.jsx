import React from 'react';
import { MessageCircle, RefreshCw, LogOut } from 'lucide-react';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';

const ADMIN_WHATSAPP_NUMBER = "919324696674"; // <-- Put your Admin WhatsApp number here

export default function WhatsAppVerifyGate({ userData, businessName, onRefresh }) {
  const cleanPhone = String(userData?.phone || "").replace(/\D/g, "");
  const message = encodeURIComponent(
    `Hello LD Lakhani Atelier Admin,\nPlease verify my WhatsApp number for my account.\n\nName: ${userData?.fullName || "-"}\nStudio: ${businessName || "-"}\nPhone: +91 ${cleanPhone}\nEmail: ${userData?.email || "-"}`
  );
  const whatsappUrl = `https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${message}`;

  return (
    <div className="min-h-screen bg-[#faf7f2] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl border border-[#5c1218]/20 p-8 shadow-xl text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
          <MessageCircle className="w-7 h-7" />
        </div>

        <h2 className="text-xl font-serif font-bold text-stone-900">
          Verify Your WhatsApp Number
        </h2>

        <p className="text-xs text-stone-600 leading-relaxed">
          To complete your registration and unlock your account, send a quick verification message
          from <strong>+91 {cleanPhone}</strong> to our Admin on WhatsApp.
        </p>

        <div className="flex flex-col gap-2.5 pt-2">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-2 transition"
          >
            <MessageCircle className="w-4 h-4" />
            Send WhatsApp Verification Message
          </a>

          <button
            type="button"
            onClick={onRefresh || (() => window.location.reload())}
            className="w-full py-2.5 rounded-xl border border-stone-300 text-xs font-semibold text-stone-700 hover:bg-stone-50 flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Admin Has Verified Me — Check Status
          </button>

          <button
            type="button"
            onClick={() => signOut(auth)}
            className="text-xs text-stone-500 hover:underline pt-1 flex items-center justify-center gap-1"
          >
            <LogOut className="w-3 h-3" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}