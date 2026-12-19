"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/client/api";
import { normalizeBarcode } from "@/core/barcode";
import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";

type CatalogHit = {
  title: string;
  artist: string;
  year: number | null;
  releaseGroupId: string;
  releaseId: string;
  catalogNumber: string | null;
  tracks: Array<{
    discNumber: number;
    ordinal: number;
    positionText: string | null;
    side: string | null;
    title: string;
    durationMs: number | null;
  }>;
};

type Lookup = {
  alreadyOwned: boolean;
  owned: Array<{ id: string; album_id: string; location: string | null }>;
  catalog: CatalogHit[];
};

export function BarcodeShop({ householdId }: { householdId: string }) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const [scanning, setScanning] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  async function runLookup(raw: string) {
    const parsed = normalizeBarcode(raw);
    if (!parsed) {
      setLookup(null);
      setMessage("That barcode is not valid");
      return;
    }
    try {
      const result = await api<Lookup>(
        `/api/v1/households/${householdId}/barcode/${encodeURIComponent(parsed.digits)}`,
      );
      setLookup(result);
      if (result.alreadyOwned) {
        const locations = result.owned.map((copy) => copy.location || "No location").join(", ");
        setMessage(`Already on your shelf: ${result.owned.length} ${result.owned.length === 1 ? "copy" : "copies"} • ${locations}`);
      } else if (!result.catalog.length) {
        setMessage("Not on your shelf. No catalog match. You can enter it by hand.");
      } else if (result.catalog.length > 1) {
        setMessage("Several editions match this barcode. Choose one.");
      } else {
        setMessage("Not on your shelf.");
      }
    } catch (err) {
      setLookup(null);
      setMessage(err instanceof ApiError ? err.message : "Could not look up that barcode");
    }
  }

  async function startScan() {
    setScanning(true);
    setMessage(null);
    try {
      const { BarcodeDetector, prepareZXingModule } = await import("barcode-detector/ponyfill");
      prepareZXingModule({
        overrides: {
          locateFile: (path: string, prefix: string) =>
            path.endsWith(".wasm") ? "/zxing_reader.wasm" : prefix + path,
        },
      });
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const detector = new BarcodeDetector({
        formats: ["ean_13", "ean_8", "upc_a", "upc_e"],
      });
      const started = Date.now();
      while (Date.now() - started < 20000 && streamRef.current) {
        if (videoRef.current && videoRef.current.readyState >= 2) {
          const found = await detector.detect(videoRef.current);
          const value = found[0]?.rawValue;
          if (value) {
            setCode(value);
            stream.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
            setScanning(false);
            await runLookup(value);
            return;
          }
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      setMessage("No barcode found. Type the numbers instead.");
    } catch {
      setMessage("Camera scanning is unavailable. Type the barcode instead.");
    } finally {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setScanning(false);
    }
  }

  async function addHit(item: CatalogHit) {
    try {
      const saved = await api<{ albumId?: string }>(`/api/v1/households/${householdId}/copies`, {
        method: "POST",
        body: JSON.stringify({
          creationKey: crypto.randomUUID(),
          artistKind: "credited",
          artistCredit: item.artist,
          title: item.title,
          originalYear: item.year,
          tracks: item.tracks,
          releaseGroupId: item.releaseGroupId,
        }),
      });
      if (saved.albumId) {
        await api(`/api/v1/households/${householdId}/albums/${saved.albumId}/catalog`, {
          method: "POST",
          body: JSON.stringify({ releaseId: item.releaseId }),
        });
        router.push(`/h/${householdId}/albums/${saved.albumId}`);
      }
    } catch (err) {
      setMessage(err instanceof ApiError ? err.message : "Could not add that record");
    }
  }

  return (
    <section id="barcode" className="space-y-3">
      <h2 className="font-display text-2xl">Barcode and shop mode</h2>
      <p className="text-muted">Scan a barcode in the shop, or type it if the camera cannot read it.</p>
      <video ref={videoRef} playsInline muted className={`aspect-video w-full bg-ink ${scanning ? "" : "hidden"}`} />
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={() => void startScan()} disabled={scanning}>
          {scanning ? "Scanning…" : "Scan barcode"}
        </Button>
      </div>
      <Field label="Type a barcode" value={code} onChange={(e) => setCode(e.target.value)} />
      <Button type="button" variant="secondary" onClick={() => void runLookup(code)}>
        Look up barcode
      </Button>
      {message ? <p>{message}</p> : null}
      {lookup?.owned.length ? (
        <ul className="space-y-2">
          {lookup.owned.map((copy) => (
            <li key={copy.id}>
              <Button variant="secondary" onClick={() => router.push(`/h/${householdId}/albums/${copy.album_id}`)}>
                Open owned copy{copy.location ? ` • ${copy.location}` : ""}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {lookup && !lookup.alreadyOwned
        ? lookup.catalog.map((item) => (
            <div key={item.releaseId} className="rounded-[10px] border border-divider p-3">
              <p>
                {item.title} • {item.artist}
                {item.year ? ` • ${item.year}` : ""}
              </p>
              <Button className="mt-2" onClick={() => void addHit(item)}>
                Add this edition
              </Button>
            </div>
          ))
        : null}
    </section>
  );
}
