"use client";

import { Check, Copy, Printer, ShieldCheck, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";

interface LobbyQrModalProps {
  open: boolean;
  neighbourhood: string;
  onClose: () => void;
}

function CnTowerMark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 40"
      fill="none"
      className="mx-auto mb-2 h-8 w-5 text-emerald-700"
    >
      {/* Antenna spire */}
      <path
        d="M12 1.5V11"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {/* SkyPod */}
      <rect
        x="10.2"
        y="11"
        width="3.6"
        height="2.6"
        rx="1.2"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      {/* Main observation pod */}
      <path
        d="M7.5 16.5C7.5 15.1 9.5 14.2 12 14.2C14.5 14.2 16.5 15.1 16.5 16.5C16.5 17.9 14.5 18.8 12 18.8C9.5 18.8 7.5 17.9 7.5 16.5Z"
        stroke="currentColor"
        strokeWidth="1.35"
      />
      <path d="M8.5 16.5H15.5" stroke="currentColor" strokeWidth="1" />
      {/* Tapered shaft */}
      <path
        d="M10.4 18.8L8.6 38H15.4L13.6 18.8"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      <path d="M12 18.8V38" stroke="currentColor" strokeWidth="1" opacity="0.55" />
    </svg>
  );
}

export function LobbyQrModal({
  open,
  neighbourhood,
  onClose,
}: LobbyQrModalProps) {
  const [url, setUrl] = useState("https://rippl.local");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setUrl(window.location.origin);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lobby-qr-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-white/10 p-4 print:static print:bg-white print:p-0"
      onClick={onClose}
    >
      <div
        className="lg-sheet lg-sheen animate-modal-morph relative w-full max-w-[376px] p-6 text-center sm:p-7 print:max-w-none print:rounded-none print:border-0 print:bg-white print:shadow-none"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Lobby QR modal"
          className="lg-surface lg-interactive absolute right-5 top-5 z-20 inline-flex h-8 w-8 items-center justify-center rounded-full text-stone-600 print:hidden"
        >
          <X className="relative z-10 h-4 w-4" />
        </button>

        {/* Printable Toronto mini-poster card */}
        <div className="relative z-10 rounded-[26px] border border-white/90 bg-white/80 p-6 shadow-inner print:border-2 print:border-stone-300 print:bg-white print:p-8">
          <CnTowerMark />
          <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-emerald-800">
            {neighbourhood} · Lobby Bulletin
          </p>
          <h2
            id="lobby-qr-title"
            className="mt-1.5 text-2xl font-bold tracking-tight text-stone-900"
          >
            Rippl
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
            Your building&apos;s front porch — spontaneous coffee runs, dog
            walks &amp; quick favours within 200m.
          </p>

          <div className="mx-auto my-5 inline-flex rounded-3xl border border-stone-200/70 bg-white p-4 shadow-sm">
            <QRCodeSVG
              value={url}
              size={168}
              bgColor="#FFFFFF"
              fgColor="#1C1917"
              level="M"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50/90 px-3 py-1 text-[11px] font-medium text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>No app · 100% anonymous WhatsApp relay</span>
          </div>

          <p className="mt-3 truncate font-mono text-[10px] text-stone-400">
            {url}
          </p>
        </div>

        {/* Non-print Liquid Glass action buttons */}
        <div className="relative z-10 mt-4 flex items-center gap-2.5 print:hidden">
          <button
            type="button"
            onClick={handlePrint}
            className="lg-dark lg-interactive inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold text-white"
          >
            <Printer className="relative z-10 h-3.5 w-3.5" />
            <span className="relative z-10">Print Poster</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="lg-surface lg-interactive inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold text-stone-700"
          >
            {copied ? (
              <>
                <Check className="relative z-10 h-3.5 w-3.5 text-emerald-600" />
                <span className="relative z-10">Copied</span>
              </>
            ) : (
              <>
                <Copy className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">Copy URL</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
