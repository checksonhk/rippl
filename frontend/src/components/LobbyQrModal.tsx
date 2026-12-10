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
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/25 p-4 backdrop-blur-sm print:static print:bg-white print:p-0"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up relative w-full max-w-sm rounded-[32px] border border-white/85 bg-cream p-6 text-center shadow-[0_24px_70px_-20px_rgba(28,25,23,0.28)] print:max-w-none print:rounded-none print:border-0 print:shadow-none"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Lobby QR modal"
          className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-stone-500 transition hover:bg-stone-100 hover:text-stone-800 print:hidden"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Printable mini-poster card */}
        <div className="rounded-[24px] border border-stone-200/80 bg-white p-6 shadow-sm print:border-2 print:border-stone-300 print:p-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-emerald-700">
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

          <div className="mx-auto my-5 inline-flex rounded-2xl border border-stone-100 bg-cream p-4 shadow-inner">
            <QRCodeSVG
              value={url}
              size={176}
              bgColor="#FAF9F6"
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
              <span>Tap any bubble to join via WhatsApp</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-semibold text-stone-400">3.</span>
              <span>Circles auto-expire after 2 hours</span>
            </li>
          </ol>

          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>No app · 100% anonymous relay</span>
          </div>

          <p className="mt-3 truncate font-mono text-[10px] text-stone-400">
            {url}
          </p>
        </div>

        {/* Non-print action buttons */}
        <div className="mt-4 flex items-center gap-2.5 print:hidden">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-stone-900 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-stone-800 active:scale-95"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Poster
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-stone-200 bg-white px-4 py-2.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-50 active:scale-95"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy URL
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
