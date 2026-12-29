import { analyzeReading } from "./readingAnalysis";
import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "../firebase";

export type ReadingActivity = { id: string; title: string; passage: string };
export type WordDifference = { expected: string; heard?: string };
export type ReadingProgress = { activityId: string; activityTitle: string; student: string; completed: boolean; accuracy: number | null; expectedWords: number; matchedWords: number; date: string; transcript: string; differences: WordDifference[] };

export const readingActivities: ReadingActivity[] = [
  { id: "little-bird", title: "The Little Bird", passage: "The little bird woke up early in the morning. It flew from its nest and searched for food." },
  { id: "day-at-school", title: "A Day at School", passage: "Maya packed her books and walked to school. She read a story with her friends and learned something new." },
];

type ProgressState = { items: ReadingProgress[]; available: boolean; loading: boolean };
const emptyState: ProgressState = { items: [], available: true, loading: false };
const cache = new Map<string, ProgressState>();
const keyFor = (userId?: string | null) => userId ?? "";
const current = (userId?: string | null) => cache.get(keyFor(userId)) ?? emptyState;

export function useReadingProgress(userId?: string | null) {
  const [state, setState] = useState<ProgressState>(() => current(userId));
  useEffect(() => {
    if (!userId) { setState(emptyState); return; }
    setState({ ...current(userId), loading: true });
    return onSnapshot(collection(db, "users", userId, "readingActivities"), (snapshot) => {
      const next = { items: snapshot.docs.map((entry) => ({ activityId: entry.id, ...(entry.data() as Omit<ReadingProgress, "activityId">) })), available: true, loading: false };
      cache.set(userId, next);
      setState(next);
    }, () => {
      const next = { ...current(userId), available: false, loading: false };
      cache.set(userId, next);
      setState(next);
    });
  }, [userId]);
  return state;
}

export async function saveReadingProgress(progress: ReadingProgress, userId?: string | null) {
  if (!userId) return false;
  const state = current(userId);
  cache.set(userId, { ...state, items: [progress, ...state.items.filter((item) => item.activityId !== progress.activityId)] });
  try { await setDoc(doc(db, "users", userId, "readingActivities", progress.activityId), progress); return true; } catch { return false; }
}

export function compareReading(expectedText: string, transcript: string): { expectedWords: number; matchedWords: number; differences: WordDifference[]; accuracy: number } {
  const metrics = analyzeReading(expectedText, transcript, null, "browser");
  const differences: WordDifference[] = [];
  for (const error of metrics.errors) {
    if (error.type === "skipped") differences.push({ expected: error.expected });
    if (error.type === "substituted") differences.push({ expected: error.expected, heard: error.heard });
  }
  return { expectedWords: metrics.expectedWords, matchedWords: metrics.matchedWords, differences, accuracy: metrics.accuracy };
}
