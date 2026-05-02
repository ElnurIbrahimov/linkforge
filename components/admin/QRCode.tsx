"use client";

import { useEffect, useRef, useState } from "react";

interface Props {
  url: string;
  size?: number;
}

export function QRCode({ url, size = 200 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!canvasRef.current || !url) return;

    setLoading(true);

    const style = getComputedStyle(document.documentElement);
    const dark = style.getPropertyValue("--foreground").trim() || "#fafafa";
    const light = style.getPropertyValue("--background").trim() || "#09090b";

    import("qrcode")
      .then(({ default: QRCode }) => {
        QRCode.toCanvas(canvasRef.current!, url, {
          width: size,
          margin: 2,
          color: { dark, light },
        }).then(() => {
          setLoading(false);
        });
      })
      .catch(console.error);
  }, [url, size]);

  const handleDownload = () => {
    if (!canvasRef.current) return;

    const link = document.createElement("a");
    link.download = "linkforge-qr.png";
    link.href = canvasRef.current.toDataURL("image/png");
    link.click();
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className="rounded-xl border flex items-center justify-center relative"
        style={{
          borderColor: "var(--border)",
          width: size,
          height: size,
          backgroundColor: "var(--bg)",
        }}
      >
        {loading && (
          <span className="absolute inset-0 flex items-center justify-center" style={{ color: "var(--text2)" }}>Generating...</span>
        )}
        <canvas ref={canvasRef} style={{ opacity: loading ? 0 : 1 }} />
      </div>
      <button
        onClick={handleDownload}
        disabled={loading}
        className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs transition-colors hover:border-[var(--text3)] disabled:opacity-50"
        style={{ borderColor: "var(--border)", color: "var(--text2)" }}
      >
        📥 Download QR Code
      </button>
    </div>
  );
}