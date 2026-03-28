"use client";

import { useEffect, useRef } from "react";

interface Props {
  url: string;
  size?: number;
}

// Simple QR code using a free API
export function QRCode({ url, size = 200 }: Props) {
  return (
    <div className="flex flex-col items-center gap-3">
      <img
        src={`https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(url)}&bgcolor=09090b&color=fafafa&format=svg`}
        alt="QR Code"
        width={size}
        height={size}
        className="rounded-xl border"
        style={{ borderColor: "var(--border)" }}
      />
      <a
        href={`https://api.qrserver.com/v1/create-qr-code/?size=1000x1000&data=${encodeURIComponent(url)}&format=png`}
        download="linkforge-qr.png"
        className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs transition-colors hover:border-[var(--text3)]"
        style={{ borderColor: "var(--border)", color: "var(--text2)" }}
      >
        📥 Download QR Code
      </a>
    </div>
  );
}
