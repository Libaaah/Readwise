import type { KnowledgeLevel } from "./initialAssessment";
import { getAssessmentContent } from "./initialAssessment";
import { analyzeReading, wordsFrom } from "./readingAnalysis";
import { criteria, evidence } from "./readingCriteria";
import type { WhisperTranscription } from "./speech";
import type { ReadingMetrics } from "../types";

const levels: KnowledgeLevel[] = ["basic", "intermediate", "advanced"];
export type Review = { letters: number; words: number };
export type Attempt = {
  task: KnowledgeLevel;
  assessmentContentId: string;
  originalText: string;
  transcribedText: string;
  recordingDuration: number | null;
  timestamps: NonNullable<WhisperTranscription["words"]>;
  comprehension: number | null;
  assessmentDate: string;
  metrics: ReadingMetrics | null;
  outcome: "pass" | "struggle" | "retry-required";
  reason: string;
};

export function taskText(task: KnowledgeLevel) {
  const sample = getAssessmentContent()[task];
  return typeof sample === "string" ? sample : Array.isArray(sample) ? sample.join("\n")
    : [sample.letters.join(" "), sample.words.join(" ")].join("\n");
}

export function evaluateAttempt(task: KnowledgeLevel, speech: WhisperTranscription | null,
  seconds: number, comprehension: number | null = null): Attempt {
  const originalText = taskText(task);
  const transcribedText = speech?.text ?? "";
  const timestamps = Array.isArray(speech?.words) ? speech.words.filter(w =>
    w && typeof w.word === "string" && Number.isFinite(w.start) && Number.isFinite(w.end)
    && w.start >= 0 && w.end >= w.start && Number.isFinite(w.probability)) : [];
  const base = {
    task, assessmentContentId: "initial-en-" + task + "-v1", originalText, transcribedText,
    recordingDuration: Number.isFinite(seconds) && seconds > 0 ? seconds : null,
    timestamps, comprehension, assessmentDate: new Date().toISOString(),
  };
  const retry = (reason: string): Attempt => ({ ...base, metrics: null, outcome: "retry-required", reason });
  if (!speech) return retry("The transcription service did not respond. Check the connection and try again.");
  if (!base.recordingDuration || seconds < evidence.minSeconds) return retry("Record the full reading before stopping.");
  if (speech.language && speech.language !== "en") return retry("The recording language was uncertain. Try again in English.");
  const rule = criteria[task];
  const count = wordsFrom(transcribedText).length;
  if (count < rule.minSpoken) return retry("We heard too little speech. Read the full activity again.");
  if (count > wordsFrom(originalText).length * evidence.maxSpokenRatio ||
      count / seconds > evidence.maxSpeechTokensPerSecond) return retry("The transcript and recording do not match well enough. Try a quieter place.");
  if (timestamps.length && timestamps.reduce((sum, w) => sum + w.probability, 0) / timestamps.length < evidence.minConfidence)
    return retry("Speech recognition was uncertain. Please record again in a quiet place.");

  const metrics = analyzeReading(originalText, transcribedText, task === "basic" ? null : seconds, "whisper");
  if (metrics.matchedWords < metrics.expectedWords * evidence.minOverlap ||
      (rule.maxWcpm && metrics.wcpm && metrics.wcpm > rule.maxWcpm))
    return retry("We could not reliably match this recording to the activity. Please try again.");

  let accuracy = metrics.accuracy;
  let wer = metrics.wordErrorRate;
  if (task === "basic") {
    // Keep full feedback, but judge the word section separately from isolated letter names.
    const { letters, words } = getAssessmentContent().basic;
    let position = 0;
    const wordSection = metrics.alignment.filter(entry => {
      if ("expected" in entry) position++;
      return position > letters.length;
    });
    if (wordSection.filter(entry => "heard" in entry).length < evidence.minBasicWordsSpoken)
      return retry("We need to hear the words as well as the letters. Please try the full activity again.");
    const correct = wordSection.filter(entry => entry.type === "correct").length;
    accuracy = 100 * correct / words.length;
    wer = 100 * (wordSection.length - correct) / words.length;
  }
  const passed = accuracy >= rule.accuracy && wer <= rule.maxWer &&
    (comprehension === null || comprehension >= evidence.minComprehension);
  const reason = (task === "basic" ? "Words only" : criteria[task].label) +
    ": " + accuracy.toFixed(1) + "% matched, " + wer.toFixed(1) + "% word error rate" +
    (comprehension === null ? "." : ", comprehension " + comprehension + "%.");
  return { ...base, metrics, outcome: passed ? "pass" : "struggle", reason };
}

type Decision = {
  classificationStatus: "pending" | "retry-required" | "confirmed";
  assignedReadingLevel: typeof criteria[KnowledgeLevel]["label"] | "Beginner - Alphabet Learning" | null;
  next: KnowledgeLevel | "review" | null;
  classificationReason: string;
};

export function classify(attempts: Attempt[], review: Review | null = null): Decision {
  const last = attempts[attempts.length - 1];
  const pending = (next: Decision["next"], classificationReason: string): Decision =>
    ({ next, classificationStatus: "pending", assignedReadingLevel: null, classificationReason });
  const confirm = (assignedReadingLevel: NonNullable<Decision["assignedReadingLevel"]>, classificationReason: string): Decision =>
    ({ next: null, classificationStatus: "confirmed", assignedReadingLevel, classificationReason });
  if (!last) return pending(null, "Waiting for a reading.");
  if (last.outcome === "retry-required") return { ...pending(last.task, last.reason), classificationStatus: "retry-required" };
  const reliable = attempts.filter(a => a.outcome !== "retry-required");
  const highest = [...levels].reverse().find(task => reliable.some(a => a.task === task && a.outcome === "pass"));
  const adjacent = levels[levels.indexOf(last.task) + (last.outcome === "pass" ? 1 : -1)];
  if (adjacent && !reliable.some(a => a.task === adjacent)) {
    return pending(adjacent, last.reason + (last.outcome === "pass" ? " Try a longer reading." : " Let's check a shorter reading."));
  }
  if (highest) return confirm(criteria[highest].label, "Highest task meeting the prototype criteria. " +
    reliable.find(a => a.task === highest && a.outcome === "pass")!.reason);

  if (!review) return pending("review", "Let's check letters and words with a teacher before choosing a level.");
  const basic = getAssessmentContent().basic;
  if (!Number.isInteger(review.letters) || !Number.isInteger(review.words) ||
      review.letters < 0 || review.letters > basic.letters.length || review.words < 0 || review.words > basic.words.length)
    return pending("review", "Please check the teacher observations.");
  const letters = review.letters / basic.letters.length;
  const words = review.words / basic.words.length;
  if (Math.min(letters, words) >= evidence.reviewPassFraction)
    return confirm(criteria.basic.label, "A teacher confirmed recognition of both letters and words.");
  if (Math.max(letters, words) <= evidence.reviewBeginnerFraction)
    return confirm("Beginner - Alphabet Learning", "The word reading and teacher check both indicate that alphabet practice would help.");
  return pending(null, "The evidence is mixed. Ask your teacher to review your reading before choosing a level.");
}

export function buildResult(userId: string | null, selectedKnowledgeLevel: KnowledgeLevel,
  assessmentAttempts: Attempt[], teacherReview: Review | null = null) {
  const decision = classify(assessmentAttempts, teacherReview);
  const last = assessmentAttempts[assessmentAttempts.length - 1];
  if (!last) throw new Error("An assessment result needs at least one recording attempt.");
  const selected = assessmentAttempts.find(a => a.outcome === "pass" && criteria[a.task].label === decision.assignedReadingLevel) ?? last;
  const m = selected.metrics;
  const count = (type: string) => m ? m.errors.filter(e => e.type === type).length : null;
  const recommendations = [...(m?.recommendations ?? [])];
  const followUp = [...assessmentAttempts].reverse().find(a => a.outcome === "struggle");
  if (selected !== followUp && followUp?.metrics && decision.classificationStatus === "confirmed") {
    recommendations.splice(0, recommendations.length, ...followUp.metrics.recommendations);
  }
  if (decision.assignedReadingLevel === criteria.intermediate.label) recommendations.unshift("Practise whole sentences before moving on to paragraphs.");
  if (decision.assignedReadingLevel === criteria.basic.label) recommendations.unshift("Practise familiar words, then combine them in a short sentence.");
  if (decision.assignedReadingLevel === criteria.advanced.label) recommendations.unshift("Read another paragraph and retell it in your own words.");
  if (decision.assignedReadingLevel === "Beginner - Alphabet Learning") recommendations.unshift("Match letters with pictures in the alphabet lesson.");
  return {
    userId, selectedLanguage: "en" as const, selectedKnowledgeLevel, ...decision,
    assessmentContentId: selected.assessmentContentId, originalText: selected.originalText,
    transcribedText: selected.transcribedText, recordingDuration: selected.recordingDuration,
    readingAccuracy: m?.accuracy ?? null, wordsCorrectPerMinute: m?.wcpm ?? null,
    wordErrorRate: m?.wordErrorRate ?? null, correctWords: m?.matchedWords ?? null,
    totalExpectedWords: wordsFrom(selected.originalText).length, totalSpokenWords: m?.spokenWords ?? null,
    incorrectWords: count("substituted"), substitutedWords: count("substituted"),
    missingWords: count("skipped"), additionalWords: count("inserted"), repeatedWords: count("repeated"),
    fluencyEstimate: m?.wcpm == null ? null : m.wcpm.toFixed(1) + " correct/min at " + m.accuracy.toFixed(1) + "% accuracy",
    teacherReview, assessmentAttempts, recommendations, assessmentDate: last.assessmentDate,
  };
}
export type InitialAssessmentResult = ReturnType<typeof buildResult>;
