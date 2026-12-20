import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'react-qr-code';
import { Html5Qrcode } from 'html5-qrcode';
import { QrCode, Camera, ImageUp, X, CheckCircle2, AlertCircle } from 'lucide-react';

export function BusinessQrBadge({ businessCode, businessName, brandColor = "#5c1218" }) {
  const qrPayload = `LAKHANI_BIZ:${businessCode}`;

  return (
    <div className="bg-white p-4 rounded-2xl border border-stone-200 inline-flex flex-col items-center gap-2 shadow-2xs">
      <div className="p-3 bg-white rounded-xl border border-stone-100">
        <QRCode value={qrPayload} size={148} fgColor={brandColor} bgColor="#FFFFFF" />
      </div>
      <p className="text-xs font-bold text-stone-900">{businessName}</p>
      <p className="text-[11px] font-mono font-semibold" style={{ color: brandColor }}>
        Code: {businessCode}
      </p>
      <p className="text-[10px] text-stone-400">Customers scan to connect instantly</p>
    </div>
  );
}

export function OrderQrModal({ order, brandColor = "#5c1218", onClose }) {
  if (!order) return null;
  const payload = `LAKHANI_ORDER:${order.id}`;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider" style={{ color: brandColor }}>
            Order Pickup QR Pass
          </span>
          <button onClick={onClose} className="p-1 text-stone-400 hover:text-stone-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-stone-200 inline-block mx-auto">
          <QRCode value={payload} size={176} fgColor={brandColor} bgColor="#FFFFFF" />
        </div>

        <div>
          <h4 className="font-bold text-stone-900">{order.clientName}</h4>
          <p className="text-xs text-stone-600">{order.garmentType}</p>
          <p className="text-[11px] text-stone-400 mt-1">
            Show this QR at {order.businessName || "the studio"} for instant order lookup
          </p>
        </div>
      </div>
    </div>
  );
}

export function QrScannerModal({ title = "Scan QR Code", brandColor = "#5c1218", onScanSuccess, onClose }) {
  const [scanError, setScanError] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const scannerRef = useRef(null);
  const regionId = "lakhani-qr-reader";

  const stopCamera = async () => {
    const instance = scannerRef.current;
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop();
        }
        instance.clear();
      } catch {
        // Ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      const instance = scannerRef.current;
      if (instance) {
        try {
          if (instance.isScanning) {
            instance.stop().catch(() => {});
          }
          instance.clear();
        } catch {
          // Ignore unmount cleanup errors
        }
        scannerRef.current = null;
      }
    };
  }, []);

  const startCameraScan = async () => {
    setScanError("");
    try {
      const html5Qr = new Html5Qrcode(regionId);
      scannerRef.current = html5Qr;
      setCameraActive(true);
      await html5Qr.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        async (decodedText) => {
          await stopCamera();
          onScanSuccess(decodedText);
        },
        () => {}
      );
    } catch {
      setCameraActive(false);
      setScanError("Camera access unavailable or blocked. You can upload a QR screenshot/photo below instead.");
    }
  };

  const handleFileScan = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError("");
    try {
      await stopCamera();
      const html5Qr = new Html5Qrcode(regionId);
      const decodedText = await html5Qr.scanFile(file, true);
      html5Qr.clear();
      onScanSuccess(decodedText);
    } catch {
      setScanError("Could not detect a valid QR code in that image. Please try a clearer photo.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-200 pb-3">
          <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <QrCode className="w-5 h-5" style={{ color: brandColor }} />
            {title}
          </h3>
          <button
            onClick={async () => {
              await stopCamera();
              onClose();
            }}
          >
            <X className="w-5 h-5 text-stone-500" />
          </button>
        </div>

        <div id={regionId} className="w-full rounded-2xl overflow-hidden bg-stone-100 min-h-45" />

        {scanError && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{scanError}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={startCameraScan}
            disabled={cameraActive}
            style={{ backgroundColor: brandColor }}
            className="py-2.5 px-3 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            <Camera className="w-4 h-4" />
            {cameraActive ? "Scanning Camera..." : "Use Live Camera"}
          </button>

          <label className="py-2.5 px-3 rounded-xl border border-stone-300 hover:bg-stone-50 text-stone-800 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
            <ImageUp className="w-4 h-4" style={{ color: brandColor }} />
            Scan QR Image
            <input type="file" accept="image/*" onChange={handleFileScan} className="hidden" />
          </label>
        </div>

        <p className="text-[11px] text-stone-400 text-center flex items-center justify-center gap-1">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          Supports both Studio Connection QRs & Order Pickup QRs
        </p>
      </div>
    </div>
  );
}