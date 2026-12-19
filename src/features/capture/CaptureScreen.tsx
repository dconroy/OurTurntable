"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/client/api";
import { Button } from "@/ui/Button";
import { features } from "@/core/features";
import { createStabilityState, observeFrame, resetStability } from "@/core/stability";
import { dHashFromGray } from "@/core/dhash";

type QueueItem = { uuid: string; blob: Blob; status: "Uploading" | "Captured" | "Retry" | "Waiting" };

const MAX_PARALLEL = 3;
const MAX_UNSENT = 10;
const DISCLOSURE_KEY = "or-vision-disclosure";

export function CaptureScreen({ householdId }: { householdId: string }) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [handsFree, setHandsFree] = useState(false);
  const [disclosed, setDisclosed] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);
  const stability = useRef(createStabilityState());
  const queueRef = useRef<QueueItem[]>([]);
  const inflight = useRef(0);
  const sessionRef = useRef<string | null>(null);

  useEffect(() => {
    setDisclosed(window.localStorage.getItem(DISCLOSURE_KEY) === "yes");
  }, []);

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  useEffect(() => {
    sessionRef.current = sessionId;
  }, [sessionId]);

  useEffect(() => {
    if (!disclosed) return;
    let cancelled = false;
    async function start() {
      try {
        const session = await api<{ id: string }>(`/api/v1/households/${householdId}/scan-sessions`, {
          method: "POST",
          body: JSON.stringify({}),
        });
        if (!cancelled) setSessionId(session.id);
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" } },
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch {
        setError("Camera access failed. You can still upload photos or enter a record by hand.");
      }
    }
    void start();
    const stop = () => streamRef.current?.getTracks().forEach((t) => t.stop());
    const onHide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      cancelled = true;
      stop();
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [householdId, disclosed]);

  async function captureBlob(): Promise<Blob | null> {
    const video = videoRef.current;
    if (!video) return null;
    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 1280;
    const scale = Math.min(1, 1280 / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", 0.82));
  }

  async function pump() {
    if (!sessionRef.current) return;
    const next = queueRef.current.find((item) => item.status === "Waiting" || item.status === "Retry");
    if (!next || inflight.current >= MAX_PARALLEL) return;
    inflight.current += 1;
    setQueue((items) => items.map((item) => (item.uuid === next.uuid ? { ...item, status: "Uploading" } : item)));
    const body = new FormData();
    body.set("captureUuid", next.uuid);
    body.set("image", next.blob, "cover.jpg");
    try {
      await api(`/api/v1/scan-sessions/${sessionRef.current}/captures`, { method: "POST", body });
      setQueue((items) => items.map((item) => (item.uuid === next.uuid ? { ...item, status: "Captured" } : item)));
    } catch {
      setQueue((items) => items.map((item) => (item.uuid === next.uuid ? { ...item, status: "Retry" } : item)));
    } finally {
      inflight.current -= 1;
      void pump();
    }
  }

  async function enqueue(blob: Blob) {
    const unsent = queueRef.current.filter((item) => item.status !== "Captured").length;
    if (unsent >= MAX_UNSENT) {
      setError("Intake paused until uploads catch up.");
      return;
    }
    const uuid = crypto.randomUUID();
    setQueue((items) => [...items, { uuid, blob, status: "Waiting" }]);
    queueMicrotask(() => void pump());
  }

  useEffect(() => {
    if (sessionId) void pump();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, queue.length]);

  useEffect(() => {
    if (!handsFree || !features.handsFree()) return;
    const timer = window.setInterval(async () => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;
      const canvas = document.createElement("canvas");
      canvas.width = 9;
      canvas.height = 8;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, 9, 8);
      const data = ctx.getImageData(0, 0, 9, 8).data;
      const gray = new Uint8Array(72);
      for (let i = 0; i < 72; i += 1) {
        gray[i] = data[i * 4] ?? 0;
      }
      const hash = dHashFromGray(gray);
      const result = observeFrame(stability.current, { at: Date.now(), hash }, { stableMs: 10000 });
      stability.current = result.state;
      if (result.shouldCapture) {
        const blob = await captureBlob();
        if (blob) await enqueue(blob);
      }
    }, 200);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handsFree, sessionId]);

  const unsent = queue.filter((q) => q.status !== "Captured").length;

  if (!disclosed) {
    return (
      <div className="space-y-4">
        <h1 className="font-display text-3xl">Scan covers</h1>
        <p>
          Cover photos are stored privately for this household and deleted after you confirm a match,
          discard the photo, or seven days pass. Recognition suggests a match. Nothing is saved until
          you confirm.
        </p>
        <Button
          onClick={() => {
            window.localStorage.setItem(DISCLOSURE_KEY, "yes");
            setDisclosed(true);
          }}
        >
          Continue to camera
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl">Scan covers</h1>
      {error ? <p>{error}</p> : null}
      <video ref={videoRef} playsInline muted autoPlay className="aspect-square w-full bg-ink object-cover" />
      <div className="flex items-center justify-center gap-4">
        <button
          className="h-[72px] w-[72px] rounded-full bg-rust text-on-rust"
          disabled={unsent >= MAX_UNSENT}
          onClick={async () => {
            const blob = await captureBlob();
            if (blob) await enqueue(blob);
          }}
        >
          Capture
        </button>
      </div>
      {features.handsFree() ? (
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setHandsFree((v) => !v)}>
            {handsFree ? "Pause hands-free" : "Hands-free"}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              stability.current = resetStability(stability.current);
            }}
          >
            Capture again
          </Button>
        </div>
      ) : null}
      <p aria-live="polite">
        {queue.length} captured • {unsent} uploading
      </p>
      {unsent >= MAX_UNSENT ? <p>Intake paused until uploads catch up.</p> : null}
      {queue.some((item) => item.status === "Retry") ? (
        <Button variant="secondary" onClick={() => void pump()}>
          Retry failed uploads
        </Button>
      ) : null}
      <label className="block">
        Choose photos
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={async (event) => {
            const files = [...(event.target.files ?? [])];
            for (const file of files) await enqueue(file);
          }}
        />
      </label>
      <Button
        variant="secondary"
        onClick={async () => {
          if (sessionId) await api(`/api/v1/scan-sessions/${sessionId}`, { method: "POST" });
          router.push(`/h/${householdId}/review`);
        }}
      >
        Finish
      </Button>
    </div>
  );
}
