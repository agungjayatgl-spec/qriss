import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { parseQRIS } from "@core/index";

interface Props {
  qrisString: string;
}

export function QRISResult({ qrisString }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const parsed = parseQRIS(qrisString);
  const amount = Number(parsed.amount ?? 0).toLocaleString("id-ID");

  useEffect(() => {
    let cancelled = false;

    const renderPoster = async () => {
      try {
        setError("");
        const template = new Image();
        template.src = "/template-qris.webp";
        await new Promise<void>((resolve, reject) => {
          template.onload = () => resolve();
          template.onerror = () => reject(new Error("Template tidak ditemukan. Pastikan public/template-qris.webp sudah dipasang."));
        });

        const qrCanvas = document.createElement("canvas");
        await QRCode.toCanvas(qrCanvas, qrisString, {
          width: 900,
          margin: 2,
          color: { dark: "#000000", light: "#FFFFFF" },
          errorCorrectionLevel: "M",
        });

        if (cancelled || !canvasRef.current) return;
        const canvas = canvasRef.current;
        const width = template.naturalWidth;
        const height = template.naturalHeight;
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Browser tidak mendukung Canvas.");

        ctx.drawImage(template, 0, 0, width, height);

        // Coordinates are proportional to the supplied 9:?? QRIS poster.
        const qrSize = width * 0.485;
        const qrX = width * 0.257;
        const qrY = height * 0.348;
        const pad = width * 0.012;
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(qrX - pad, qrY - pad, qrSize + pad * 2, qrSize + pad * 2);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);
        ctx.imageSmoothingEnabled = true;

        // Put the amount immediately above the poster's “SATU QRIS UNTUK SEMUA” line.
        ctx.fillStyle = "#222222";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `500 ${Math.round(width * 0.030)}px Arial, sans-serif`;
        ctx.fillText(`Rp ${amount}`, width / 2, height * 0.724);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Gagal membuat gambar QRIS.");
      }
    };

    renderPoster();
    return () => { cancelled = true; };
  }, [qrisString, amount]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(qrisString);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Clipboard tidak tersedia di browser ini.");
    }
  };

  const downloadPoster = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `qris-${parsed.merchantName.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${parsed.amount ?? "nominal"}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const saveToGallery = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob(async (blob) => {
      if (!blob) {
        downloadPoster();
        return;
      }
      const file = new File([blob], `qris-${parsed.amount ?? "nominal"}.png`, { type: "image/png" });
      try {
        if (navigator.share && navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title: "QRIS Pembayaran" });
        } else {
          // Browsers without file sharing save the image to Downloads instead.
          downloadPoster();
        }
      } catch (err) {
        if (err instanceof Error && err.name !== "AbortError") downloadPoster();
      }
    }, "image/png");
  };

  return (
    <div className="rounded-xl border bg-white dark:bg-gray-900 overflow-hidden">
      <div className="px-4 py-3 border-b bg-gray-50 dark:bg-gray-900/50">
        <h2 className="text-sm font-semibold">Hasil QRIS Dinamis</h2>
      </div>
      <div className="p-4 sm:p-6 flex flex-col items-center gap-4">
        {error && <p className="w-full rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <canvas ref={canvasRef} className="block h-auto w-full max-w-[480px] rounded-lg border bg-white" />
        <p className="text-center text-sm font-medium">{parsed.merchantName} · Rp {amount}</p>
        <div className="grid grid-cols-2 gap-2 w-full max-w-[480px]">
          <button onClick={downloadPoster} disabled={Boolean(error)} className="rounded-lg bg-red-600 px-3 py-3 text-sm font-semibold text-white disabled:opacity-50">
            Download Gambar
          </button>
          <button onClick={saveToGallery} disabled={Boolean(error)} className="rounded-lg border px-3 py-3 text-sm font-semibold disabled:opacity-50">
            Simpan ke Galeri
          </button>
          <button onClick={handleCopy} className="col-span-2 rounded-lg border px-3 py-2.5 text-sm font-medium">
            {copied ? "QRIS tersalin" : "Salin kode QRIS"}
          </button>
        </div>
        <p className="text-xs text-center text-gray-500">Tombol Simpan ke Galeri membuka menu berbagi Android jika didukung. Jika tidak, gambar diunduh ke folder Download.</p>
      </div>
    </div>
  );
}
