// Provisional English prototype settings, not validated grade or language norms.
// Speed only screens for implausibly short recordings; slow readers are never penalized.
export const criteria = {
  basic: { label: "Level 1 - Letters and Words", accuracy: 75, maxWer: 30, minSpoken: 5, maxWcpm: null },
  intermediate: { label: "Level 2 - Sentences", accuracy: 80, maxWer: 25, minSpoken: 10, maxWcpm: 320 },
  advanced: { label: "Level 3 - Paragraphs", accuracy: 85, maxWer: 20, minSpoken: 22, maxWcpm: 350 },
} as const;

export const evidence = {
  minSeconds: 2, minBasicWordsSpoken: 3, minConfidence: 0.45, minComprehension: 60,
  minOverlap: 0.1, maxSpokenRatio: 2, maxSpeechTokensPerSecond: 8,
  reviewPassFraction: 0.75, reviewBeginnerFraction: 0.25,
};
