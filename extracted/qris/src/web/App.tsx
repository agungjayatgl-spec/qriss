import { useState, useCallback, useEffect } from "react";
import { parseQRIS, convertQRIS, validateQRIS } from "@core/index";
import type { QRISData, ConvertOptions } from "@core/types";
import { Header } from "./components/Header";
import { QRISInput } from "./components/QRISInput";
import { QRISInfo } from "./components/QRISInfo";
import { ConvertForm } from "./components/ConvertForm";
import { QRISResult } from "./components/QRISResult";
import { Footer } from "./components/Footer";

const SAVED_QRIS_KEY = "qris-dinamis-saved-merchant-qris";
// QRIS decoded from the poster image the user supplied (Toko Xzezz).
const DEFAULT_QRIS = "00020101021126570011ID.DANA.WWW011893600915382490061802098249006180303UMI51440014ID.CO.QRIS.WWW0215ID10253715162910303UMI5204549953033605802ID5910Toko Xzezz6010Kab. Tegal61055218163049137";

function readSavedQRIS(): { value: string; data: QRISData | null; errors: string[] } {
  try {
    const value = localStorage.getItem(SAVED_QRIS_KEY) ?? DEFAULT_QRIS;
    if (!value.trim()) return { value: "", data: null, errors: [] };
    const validation = validateQRIS(value.trim());
    if (!validation.valid) {
      return { value, data: null, errors: validation.errors };
    }
    return { value, data: parseQRIS(value.trim()), errors: [] };
  } catch {
    return { value: "", data: null, errors: ["QRIS tersimpan tidak dapat dibaca. Silakan masukkan ulang QRIS."] };
  }
}

export default function App() {
  const [initial] = useState(readSavedQRIS);
  const [qrisString, setQrisString] = useState(initial.value);
  const [parsed, setParsed] = useState<QRISData | null>(initial.data);
  const [errors, setErrors] = useState<string[]>(initial.errors);
  const [result, setResult] = useState("");

  // Keep the merchant's static QRIS on this device for the next visit.
  useEffect(() => {
    if (qrisString.trim()) {
      localStorage.setItem(SAVED_QRIS_KEY, qrisString.trim());
    } else {
      localStorage.removeItem(SAVED_QRIS_KEY);
    }
  }, [qrisString]);

  const handleQRISInput = useCallback((value: string) => {
    setQrisString(value);
    setResult("");
    setErrors([]);
    setParsed(null);

    if (!value.trim()) return;
    const validation = validateQRIS(value.trim());
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    try {
      setParsed(parseQRIS(value.trim()));
    } catch {
      setErrors(["QRIS tidak dapat dibaca. Periksa kembali kode QRIS."]);
    }
  }, []);

  const handleConvert = useCallback(
    (options: ConvertOptions) => {
      if (!qrisString.trim()) return;
      try {
        setResult(convertQRIS(qrisString.trim(), options));
        setErrors([]);
      } catch {
        setErrors(["QRIS gagal dikonversi. Periksa nominal dan data QRIS."]);
      }
    },
    [qrisString]
  );

  const handleReset = useCallback(() => {
    setQrisString("");
    setParsed(null);
    setErrors([]);
    setResult("");
    localStorage.removeItem(SAVED_QRIS_KEY);
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 py-8 space-y-6">
        <QRISInput
          value={qrisString}
          onChange={handleQRISInput}
          onReset={handleReset}
          errors={errors}
        />

        {parsed && (
          <>
            <div className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800 dark:border-green-900 dark:bg-green-950/30 dark:text-green-300">
              QRIS merchant tersimpan otomatis di perangkat ini.
            </div>
            <QRISInfo data={parsed} />
            <ConvertForm parsed={parsed} onConvert={handleConvert} />
          </>
        )}

        {result && <QRISResult qrisString={result} />}
      </main>
      <Footer />
    </div>
  );
}
