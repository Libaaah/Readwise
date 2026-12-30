import {
  collection,
  getDocs,
  query,
  where,
} from "firebase/firestore";

import { db } from "../firebase";
import type { Lesson } from "../types";

export async function getLessons(
  language: string,
  level: number
): Promise<Lesson[]> {
  const lessonsRef = collection(db, "lessons");

  const q = query(
    lessonsRef,
    where("language", "==", language),
    where("level", "==", level),
    where("isActive", "==", true)
  );

  const snapshot = await getDocs(q);

  return snapshot.docs.map((doc) => {
    const data = doc.data();

    const passage =
      data.passage
        ? Array.isArray(data.passage)
          ? data.passage
          : [data.passage]
        : data.sentences
          ? data.sentences
          : data.practiceWords ?? [];

    return {
      id: doc.id,
      title: data.title ?? "Reading Lesson",
      category: data.category ?? "Reading",
      description: data.description ?? "Practice your reading skills.",
      level: `Level ${data.level}`,
      difficulty: "Easy",
      duration: 5,
      progress: 0,
      rating: 0,
      status: "Not Started",
      color: "bg-[#E8F7EF]",
      passage,
    };
  });
}