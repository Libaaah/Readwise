import type { LucideIcon } from "lucide-react";

export type Role = "student" | "teacher" | "parent" | "admin";

export type NavItem = {
  label: string;
  path: string;
  icon: LucideIcon;
};

export type Lesson = {
  id: string;
  title: string;
  category: string;
  description: string;
  level: string;
  difficulty: "Easy" | "Medium" | "Challenging";
  duration: number;
  progress: number;
  rating: number;
  status: "In Progress" | "Completed" | "Not Started";
  color: string;
  passage: string[];
};

export type Assessment = {
  id: string;
  lessonId: string;
  lesson: string;
  date: string;
  duration: string;
  wordsRead: number;
  overall: number;
  accuracy: number;
  wcpm: number;
  pronunciation: number | null;
  kind?: "lesson" | "initial";
  fluency?: number | null;
  readingLevel?: string | null;
  transcript?: string;
  errors?: ReadingError[];
  recommendations?: string[];
  source?: ReadingMetrics["source"];
};

export type Student = {
  id: string;
  name: string;
  grade: string;
  className: string;
  level: string;
  accuracy: number;
  wcpm: number;
  fluency: number;
  progress: number;
  lessonsCompleted: number;
  status: string;
};

export type Assignment = {
  id: string;
  title: string;
  lesson: string;
  className: string;
  dueDate: string;
  completion: number;
  status: "Active" | "Draft" | "Due Soon";
};

export type ReadingError =
  | { type: "substituted"; expected: string; heard: string }
  | { type: "skipped"; expected: string }
  | { type: "inserted" | "repeated"; heard: string };

export type Alignment = ReadingError | { type: "correct"; expected: string; heard: string };
export type ReadingMetrics = {
  expectedWords: number;
  spokenWords: number;
  matchedWords: number;
  accuracy: number;
  wordErrorRate: number;
  wcpm: number | null;
  errors: ReadingError[];
  alignment: Alignment[];
  transcript: string;
  recommendations: string[];
  source: "manual" | "whisper" | "browser";
};
