import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: "custom" });
after(() => server.close());
const { analyzeReading, wordsFrom } = await server.ssrLoadModule("/src/data/readingAnalysis.ts");
const { classify, evaluateAttempt, taskText, buildResult } = await server.ssrLoadModule("/src/data/readingPlacement.ts");
const { criteria } = await server.ssrLoadModule("/src/data/readingCriteria.ts");
const attempt = (task, text = taskText(task)) => evaluateAttempt(task, { text }, 45);
const struggle = task => attempt(task, wordsFrom(taskText(task)).map((w, i) => i % 2 ? "other" : w).join(" "));
const basic = attempt("basic");
const sentences = attempt("intermediate");
const paragraph = attempt("advanced");

test("Basic passes and offers sentences without an automatic placement", () => {
  assert.equal(classify([basic]).next, "intermediate");
  assert.equal(classify([basic]).assignedReadingLevel, null);
  assert.equal(basic.metrics.wcpm, null);
  assert.equal(classify([basic, struggle("intermediate")]).assignedReadingLevel, criteria.basic.label);
});
test("Basic can demonstrate sentence skills and reach Level 2", () => {
  const attempts = [basic, sentences, struggle("advanced")];
  const result = buildResult(null, "basic", attempts);
  assert.equal(result.assignedReadingLevel, criteria.intermediate.label);
  assert.equal(result.selectedKnowledgeLevel, "basic");
  assert.equal(result.assessmentAttempts.length, 3);
  assert.equal(result.originalText, taskText("intermediate"));
});
test("Intermediate struggle branches down without repeating sentences", () => {
  const first = struggle("intermediate");
  assert.equal(classify([first]).next, "basic");
  assert.equal(classify([first, basic]).assignedReadingLevel, criteria.basic.label);
});
test("Intermediate advances to paragraphs", () => {
  assert.equal(classify([sentences]).next, "advanced");
  assert.equal(classify([sentences, paragraph]).assignedReadingLevel, criteria.advanced.label);
});
test("Advanced struggle branches to sentences and then words if needed", () => {
  const first = struggle("advanced");
  assert.equal(classify([first]).next, "intermediate");
  assert.equal(classify([first, sentences]).assignedReadingLevel, criteria.intermediate.label);
  assert.equal(classify([first, struggle("intermediate")]).next, "basic");
});
test("Advanced success confirms Level 3", () => {
  assert.equal(classify([paragraph]).assignedReadingLevel, criteria.advanced.label);
});
test("Missing word does not shift later matches", () => {
  const m = analyzeReading("the big red cat", "the red cat", 6);
  assert.deepEqual(m.errors, [{ type: "skipped", expected: "big" }]);
  assert.equal(m.accuracy, 75);
  assert.equal(m.wcpm, 30);
  assert.equal(m.wordErrorRate, 25);
});
test("Substitution", () => assert.deepEqual(analyzeReading("one two", "one three", 2).errors,
  [{ type: "substituted", expected: "two", heard: "three" }]));
test("Repeated words count once as insertions", () => {
  const m = analyzeReading("one two", "one one two", 2);
  assert.equal(m.errors[0].type, "repeated");
  assert.equal(m.accuracy, 100);
  assert.equal(m.wordErrorRate, 50);
});
test("Extra words increase WER but preserve matched accuracy", () => {
  const m = analyzeReading("one two", "one extra two", 3);
  assert.equal(m.errors[0].type, "inserted");
  assert.equal(m.accuracy, 100);
  assert.equal(m.wordErrorRate, 50);
});
test("Empty transcription requests retry", () => {
  assert.equal(classify([attempt("advanced", "")]).classificationStatus, "retry-required");
});
test("Technical failure has no score and can be retried", () => {
  const failed = evaluateAttempt("advanced", null, 30);
  const result = buildResult(null, "advanced", [failed]);
  assert.equal(result.readingAccuracy, null);
  assert.equal(result.assignedReadingLevel, null);
  assert.equal(result.next, "advanced");
  assert.equal(classify([failed, paragraph]).classificationStatus, "confirmed");
});
test("Letter transcription alone cannot cause Beginner classification", () => {
  const words = attempt("basic", "Cat Sun Book Fish Apple School Water Tree");
  assert.equal(classify([words]).next, "intermediate");
  const poor = struggle("basic");
  assert.equal(classify([poor]).next, "review");
  assert.equal(classify([poor], { letters: 0, words: 1 }).assignedReadingLevel, "Beginner - Alphabet Learning");
  assert.equal(classify([poor], { letters: 6, words: 1 }).classificationStatus, "pending");
  assert.equal(classify([poor], { letters: 6, words: 8 }).assignedReadingLevel, criteria.basic.label);
});
test("Invalid duration, insufficient or uncertain speech never cause a downgrade", () => {
  const text = taskText("advanced");
  for (const seconds of [0, -1, NaN, Infinity, 0.1, 4]) {
    assert.equal(evaluateAttempt("advanced", { text }, seconds).outcome, "retry-required");
  }
  for (const speech of [{ text: "hello" }, { text, language: "hi" },
    { text, words: [{ word: "hello", start: 0, end: 1, probability: 0.1 }] }]) {
    assert.equal(evaluateAttempt("advanced", speech, 40).metrics, null);
  }
});
test("Preserves Indic marks, punctuation boundaries, case and whitespace", () => {
  const text = "\u0d2e\u0d32\u0d2f\u0d3e\u0d33\u0d02 \u0939\u093f\u0902\u0926\u0940";
  assert.equal(analyzeReading("Hello,world! " + text, "  HELLO world   " + text, 3).accuracy, 100);
  assert.equal(analyzeReading("\u0915\u093f", "\u0915\u0940", 2).accuracy, 0);
});
test("Optional comprehension evidence is considered only when supplied", () => {
  assert.equal(evaluateAttempt("advanced", { text: taskText("advanced") }, 50, 40).outcome, "struggle");
});

test("Isolated letters alone cannot establish word reading", () => {
  const result = classify([attempt("basic", "A B D M S T")]);
  assert.equal(result.classificationStatus, "retry-required");
  assert.equal(result.assignedReadingLevel, null);
});
test("Retry retains prior evidence and does not change the starting choice", () => {
  const failure = evaluateAttempt("intermediate", null, 25);
  const pending = buildResult("student", "basic", [basic, failure]);
  assert.equal(pending.readingAccuracy, null);
  assert.equal(pending.next, "intermediate");
  const result = buildResult("student", "basic", [basic, failure, sentences, paragraph]);
  assert.equal(result.assignedReadingLevel, criteria.advanced.label);
  assert.equal(result.assessmentAttempts.length, 4);
  assert.equal(result.selectedKnowledgeLevel, "basic");
});
test("WER counts repeated and extra words even when every expected word is matched", () => {
  const extra = taskText("intermediate").split(" ").map((word, i) => i % 3 ? word : word + " extra").join(" ");
  const result = attempt("intermediate", extra);
  assert.equal(result.metrics.accuracy, 100);
  assert.equal(result.outcome, "struggle");
});
