export type WhisperTranscription = {
  text: string;
  language?: string;
  words?: { word: string; start: number; end: number; probability: number }[];
};

export async function transcribeWithWhisper(blob: Blob, signal?: AbortSignal): Promise<WhisperTranscription | null> {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000").replace(/\/$/, "");
  if (!navigator.onLine) return null;

  const form = new FormData();
  const extension = blob.type.split(";")[0].split("/")[1] || "bin";
  form.append("file", blob, "reading." + extension);
  try {
    const response = await fetch(`${baseUrl}/api/transcribe`, { method: "POST", body: form, signal });
    if (!response.ok) return null;
    const result = await response.json() as Partial<WhisperTranscription>;
    return typeof result.text === "string" ? { text: result.text, language: result.language } : null;
  } catch {
    return null;
  }
}
