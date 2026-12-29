import { Mic, RotateCcw, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { KnowledgeLevel } from "../data/initialAssessment";
import { evaluateAttempt, type Attempt } from "../data/readingPlacement";
import { transcribeWithWhisper } from "../data/speech";
import { useAudioRecorder } from "../useAudioRecorder";
import { Button, Card } from "./ui";

export function AssessmentRecorder({ level, onAttempt }: { level: KnowledgeLevel; onAttempt: (attempt: Attempt) => void }) {
  const { phase, seconds, clip, error, start, stop } = useAudioRecorder();
  const [playable, setPlayable] = useState(false);
  const [playbackError, setPlaybackError] = useState(false);
  const request = useRef<AbortController | null>(null);
  const [processing, setProcessing] = useState(false);
  useEffect(() => () => { request.current?.abort(); request.current = null; }, []);

  async function submit() {
    if (!clip || request.current || !playable || playbackError) return;
    const controller = new AbortController();
    request.current = controller;
    setProcessing(true);
    const timeout = window.setTimeout(() => controller.abort(), 120000);
    try {
      const speech = await transcribeWithWhisper(clip.blob, controller.signal);
      if (request.current === controller) onAttempt(evaluateAttempt(level, speech, clip.durationSeconds));
    } finally {
      window.clearTimeout(timeout);
      request.current = null;
      setProcessing(false);
    }
  }
  const recording = phase === "recording";
  const busy = phase === "requesting" || phase === "stopping";
  const time = [seconds / 60, seconds % 60].map(n => String(Math.floor(n)).padStart(2, "0")).join(":");

  function record() {
    setPlayable(false);
    setPlaybackError(false);
    void start();
  }

  return (
    <Card className="space-y-4 text-center">
      <div className="flex items-center justify-center gap-3 font-bold">
        {recording && <span className="flex items-center gap-2 text-red-700">
          <span className="h-3 w-3 animate-pulse rounded-full bg-red-600" /> Recording
        </span>}
        <span role="timer" className="text-xl tabular-nums">{time}</span>
      </div>
      {clip && (
        <audio controls preload="auto" aria-label="Your reading" className="mx-auto w-full max-w-md"
          src={clip.url} onCanPlay={() => setPlayable(true)}
          onError={() => { setPlaybackError(true); setPlayable(false); }} />
      )}
      <div className="flex flex-col justify-center gap-3 sm:flex-row">
        {recording ? (
          <Button variant="danger" onClick={stop}><Square size={18} /> Stop Recording</Button>
        ) : (
          <Button variant={clip ? "outline" : "primary"} disabled={processing} loading={busy} onClick={record}>
            {phase === "requesting" ? "Waiting for microphone..." : phase === "stopping" ? "Preparing audio..."
              : clip ? <><RotateCcw size={18} /> Retry Recording</> : <><Mic size={18} /> Start Recording</>}
          </Button>
        )}
        <Button loading={processing} disabled={!clip || !playable || playbackError} onClick={submit}>
          {processing ? "Checking your reading..." : "Submit Assessment"}
        </Button>
      </div>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {playbackError && <p role="alert" className="text-red-700">We couldn't play that recording. Please try again.</p>}
      <p className="text-sm text-muted">Submit sends this recording to the speech service for transcription. Results stay in this session.</p>
    </Card>
  );
}
