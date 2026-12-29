import type { Alignment, Lesson, ReadingError, ReadingMetrics } from "../types";

// Keep combining signs and joiners in Indic scripts. Preserve original spans for feedback.
export const wordPattern = /[\p{L}\p{N}][\p{L}\p{M}\p{N}\u200C\u200D]*(?:['\u2019][\p{L}\p{M}\p{N}]+)*/gu;
export function wordsFrom(text: string) {
  return text.match(wordPattern) ?? [];
}

function normalizeWord(word: string) {
  return word.normalize("NFC").toLowerCase().replace(/['\u2019]/g, "");
}

function recommendationsFor(metrics: Pick<ReadingMetrics, "accuracy" | "wcpm" | "errors">) {
  const recommendations: string[] = [];
  const errorTypes = new Set(metrics.errors.map((error) => error.type));
  if (metrics.accuracy < 80 || errorTypes.has("substituted")) recommendations.push("Practice the highlighted words slowly, then read the passage again.");
  if (errorTypes.has("skipped")) recommendations.push("Use your finger or the word highlight to keep your place and avoid skipped words.");
  if (errorTypes.has("inserted") || errorTypes.has("repeated")) recommendations.push("Pause briefly at punctuation and keep a steady pace between words.");
  if (!recommendations.length) recommendations.push("Keep reading aloud every day and try a slightly longer passage next.");
  return recommendations.slice(0, 3);
}

export function analyzeReading(referenceText: string, transcript: string, secondsRead: number | null, source: ReadingMetrics["source"] = "manual"): ReadingMetrics {
  const expected = wordsFrom(referenceText);
  const heard = wordsFrom(transcript);
  const a = expected.map(normalizeWord);
  const b = heard.map(normalizeWord);
  // One edit always costs more than all possible tie breaks combined.
  // Among minimum-edit paths prefer the one preserving more exact matches.
  const unit = expected.length + heard.length + 1;
  const rows = expected.length + 1;
  const columns = heard.length + 1;
  const costs = Array.from({ length: rows }, () => Array<number>(columns).fill(0));

  for (let row = 0; row < rows; row += 1) costs[row][0] = row * unit;
  for (let column = 0; column < columns; column += 1) costs[0][column] = column * unit;
  for (let row = 1; row < rows; row += 1) {
    for (let column = 1; column < columns; column += 1) {
      const same = a[row - 1] === b[column - 1];
      costs[row][column] = Math.min(
        costs[row - 1][column] + unit,
        costs[row][column - 1] + unit,
        costs[row - 1][column - 1] + (same ? 0 : unit + 1),
      );
    }
  }

  let row = expected.length;
  let column = heard.length;
  let matchedWords = 0;
  const alignment: Alignment[] = [];
  while (row > 0 || column > 0) {
    if (row > 0 && column > 0 && a[row - 1] === b[column - 1] && costs[row][column] === costs[row - 1][column - 1]) {
      alignment.unshift({ type: "correct", expected: expected[row - 1], heard: heard[column - 1] });
      matchedWords += 1;
      row -= 1;
      column -= 1;
    } else if (row > 0 && column > 0 && costs[row][column] === costs[row - 1][column - 1] + unit + 1) {
      alignment.unshift({ type: "substituted", expected: expected[row - 1], heard: heard[column - 1] });
      row -= 1;
      column -= 1;
    } else if (row > 0 && costs[row][column] === costs[row - 1][column] + unit) {
      alignment.unshift({ type: "skipped", expected: expected[row - 1] });
      row -= 1;
    } else {
      const repeated = b[column - 1] === b[column - 2] || b[column - 1] === b[column];
      alignment.unshift({ type: repeated ? "repeated" : "inserted", heard: heard[column - 1] });
      column -= 1;
    }
  }

  const errors = alignment.filter((entry): entry is ReadingError => entry.type !== "correct");
  const metrics: ReadingMetrics = {
    expectedWords: expected.length, spokenWords: heard.length, matchedWords,
    accuracy: expected.length ? 100 * matchedWords / expected.length : 0,
    wordErrorRate: expected.length ? 100 * errors.length / expected.length : 0,
    wcpm: secondsRead && Number.isFinite(secondsRead) && secondsRead > 0 ? matchedWords * 60 / secondsRead : null,
    errors, alignment, recommendations: [], transcript, source,
  };
  metrics.recommendations = recommendationsFor(metrics);
  return metrics;
}

export function analyzeLesson(lesson: Lesson, transcript: string, secondsRead: number, source: ReadingMetrics["source"] = "manual") {
  return analyzeReading(lesson.passage.join(" "), transcript, secondsRead, source);
}
