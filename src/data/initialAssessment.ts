type AssessmentContent = {
  basic: { letters: string[]; words: string[] };
  intermediate: string[];
  advanced: string;
};

export type KnowledgeLevel = keyof AssessmentContent;
export type AssessmentLanguage = "en" | "ml" | "hi";

const english: AssessmentContent = {
  basic: {
    letters: ["A", "B", "D", "M", "S", "T"],
    words: ["Cat", "Sun", "Book", "Fish", "Apple", "School", "Water", "Tree"],
  },
  intermediate: [
    "The sun rises in the morning.",
    "I have a small red bag.",
    "The children play in the park.",
    "My mother reads a book.",
    "Birds fly high in the sky.",
  ],
  advanced: "Every morning, Anu wakes up early and gets ready for school. She walks to school with her friends. On the way, they see beautiful flowers, tall trees and colourful birds. Anu enjoys reading books and learning new things. Her favourite subject is science because she likes discovering how things work. After school, she helps her mother in the garden and completes her homework.",
};

export const assessmentContent: Record<AssessmentLanguage, AssessmentContent | null> = {
  en: english,
  ml: null,
  hi: null,
};

export function getAssessmentContent(language: AssessmentLanguage = "en") {
  return assessmentContent[language] ?? english;
}
