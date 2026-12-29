import { useEffect, useRef, useState } from "react";

type Phase = "idle" | "requesting" | "recording" | "stopping";
type Session = {
  recorder?: MediaRecorder;
  startedAt?: number;
  duration?: number;
  timer?: number;
};

function release(session: Session) {
  window.clearInterval(session.timer);
  const recorder = session.recorder;
  if (!recorder) return;
  recorder.ondataavailable = recorder.onstop = recorder.onerror = null;
  recorder.stream.getTracks().forEach(track => track.stop());
}

export function useAudioRecorder() {
  const active = useRef<Session | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [clip, setClip] = useState<{ blob: Blob; url: string; durationSeconds: number } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => () => {
    if (clip) URL.revokeObjectURL(clip.url);
  }, [clip]);

  useEffect(() => () => {
    const session = active.current;
    active.current = null;
    if (session) release(session);
  }, []);

  function fail(session: Session, message: string) {
    if (active.current !== session) return;
    active.current = null;
    release(session);
    setPhase("idle");
    setError(message);
  }

  async function start() {
    if (active.current) return false;
    setClip(null);
    setError("");
    setSeconds(0);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Recording needs a supported browser on HTTPS or localhost. Try Chrome or Edge.");
      return false;
    }
    const session: Session = {};
    active.current = session;
    setPhase("requesting");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Permission may have arrived after navigation.
      if (active.current !== session) {
        stream.getTracks().forEach(track => track.stop());
        return false;
      }
      const mimeType = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"]
        .find(type => MediaRecorder.isTypeSupported?.(type));
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      session.recorder = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = event => {
        if (event.data.size) chunks.push(event.data);
      };
      recorder.onerror = () => fail(session, "Recording stopped unexpectedly. Please try again.");
      recorder.onstop = () => {
        if (active.current !== session) return;
        const type = chunks[0]?.type || recorder.mimeType;
        if (!session.duration || !chunks.length || !type) {
          fail(session, "We couldn't capture your reading. Check your microphone and try again.");
          return;
        }
        const blob = new Blob(chunks, { type });
        release(session);
        active.current = null;
        setClip({ blob, url: URL.createObjectURL(blob), durationSeconds: session.duration });
        setPhase("idle");
      };
      recorder.start();
      const startedAt = performance.now();
      session.startedAt = startedAt;
      session.timer = window.setInterval(() => setSeconds((performance.now() - startedAt) / 1000), 200);
      setPhase("recording");
      return true;
    } catch (reason) {
      stream?.getTracks().forEach(track => track.stop());
      const denied = reason instanceof DOMException && ["NotAllowedError", "PermissionDeniedError"].includes(reason.name);
      fail(session, denied
        ? "Microphone permission was denied. Allow microphone access in your browser settings and try again."
        : "Could not start recording. Check your microphone and try again.");
      return false;
    }
  }

  function stop() {
    const session = active.current;
    if (!session?.recorder || session.startedAt === undefined || session.duration !== undefined) return;
    window.clearInterval(session.timer);
    session.duration = (performance.now() - session.startedAt) / 1000;
    setSeconds(session.duration);
    setPhase("stopping");
    try {
      session.recorder.stop();
      session.recorder.stream.getTracks().forEach(track => track.stop());
    } catch {
      fail(session, "Could not finish the recording. Please try again.");
    }
  }

  return { phase, seconds, clip, error, start, stop };
}
