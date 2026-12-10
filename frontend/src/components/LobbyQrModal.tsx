"use client";

import { Check, Copy, Printer, ShieldCheck, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";

interface LobbyQrModalProps {
  open: boolean;
  onClose: () => void;
}

export function LobbyQrModal({ open, onClose }: LobbyQrModalProps) {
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
        className="lg-sheet lg-sheen animate-modal-morph relative w-full max-w-[370px] p-6 text-center sm:p-7 print:max-w-none print:rounded-none print:border-0 print:bg-white print:shadow-none"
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

        {/* Printable mini-poster card */}
        <div className="relative z-10 rounded-[26px] border border-white/90 bg-white/75 p-5 shadow-inner print:border-2 print:border-stone-300 print:bg-white print:p-8">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.22em] text-emerald-700">
            Condo Lobby Bulletin
          </p>
          <h2
            id="lobby-qr-title"
            className="mt-1 text-2xl font-bold tracking-tight text-stone-900"
          >
            Rippl
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-stone-600">
            Spontaneous coffee runs, dog walks &amp; quick neighbour favours —
            within 200m of this lobby.
          </p>

          <div className="mx-auto my-5 inline-flex rounded-3xl border border-white/95 bg-white/90 p-4 shadow-sm">
            <QRCodeSVG
              value={url}
              size={168}
              bgColor="#FFFFFF"
              fgColor="#1C1917"
              level="M"
            />
          </div>

          <ol className="mx-auto max-w-[230px] space-y-1.5 text-left text-xs text-stone-700">
            <li className="flex items-start gap-2">
              <span className="font-semibold text-stone-400">1.</span>
              <span>Scan to see live circles within 200m</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-semibold text-stone-400">2.</span>
              <span>Tap any glass orb to join via WhatsApp</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-semibold text-stone-400">3.</span>
              <span>Circles auto-expire after 2 hours</span>
            </li>
          </ol>

          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-50/90 px-3 py-1 text-[11px] font-medium text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>No app · 100% anonymous relay</span>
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
