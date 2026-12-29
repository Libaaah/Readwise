import type { ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button, Card, CircularProgress, LinkButton } from "./ui";
import { wordPattern } from "../data/readingAnalysis";
import { getAssessmentContent, type KnowledgeLevel } from "../data/initialAssessment";
import { criteria } from "../data/readingCriteria";
import type { Attempt, InitialAssessmentResult, Review } from "../data/readingPlacement";

function HighlightedReading({ attempt }: { attempt: Attempt }) {
  const entries = attempt.metrics?.alignment.filter(entry => "expected" in entry) ?? [];
  const parts: ReactNode[] = [];
  let offset = 0;
  let index = 0;
  for (const token of attempt.originalText.matchAll(wordPattern)) {
    const entry = entries[index++];
    const style = entry.type === "correct" ? "text-emerald-700" :
      entry.type === "skipped" ? "text-orange-700 underline decoration-dashed" : "text-red-700 underline";
    parts.push(attempt.originalText.slice(offset, token.index),
      <span key={token.index} className={style}>{token[0]}</span>);
    offset = token.index + token[0].length;
  }
  return <p className="whitespace-pre-wrap text-lg font-semibold leading-9">{parts}{attempt.originalText.slice(offset)}</p>;
}

function AttemptFeedback({ attempt }: { attempt: Attempt }) {
  const m = attempt.metrics;
  if (!m) return <div className="space-y-2"><p>{attempt.reason}</p>
    {attempt.transcribedText && <p>Unverified transcript: {attempt.transcribedText}</p>}</div>;
  const count = (type: string) => m.errors.filter(e => e.type === type).length;
  const stats = [
    ["Expected", m.expectedWords], ["Spoken", m.spokenWords], ["Correct", m.matchedWords],
    ["Incorrect (substitutions)", count("substituted")], ["Missing", count("skipped")],
    ["Extra", count("inserted")], ["Repeated", count("repeated")],
    ["Word error rate", m.wordErrorRate.toFixed(1) + "%"],
    ["Duration", attempt.recordingDuration?.toFixed(1) + " s"],
  ];
  return (
    <div className="space-y-5 break-words">
      <div className="grid items-center gap-4 sm:grid-cols-[150px_1fr]">
        <CircularProgress value={Number(m.accuracy.toFixed(1))} label="Accuracy" color="#32A66A" />
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {stats.map(([name, value]) => <div key={name} className="rounded-xl bg-surface p-3">
            <dt className="text-xs font-bold text-muted">{name}</dt><dd className="text-xl font-bold">{value}</dd>
          </div>)}
        </dl>
      </div>
      <p>{m.wcpm === null ? "Speed and fluency are unavailable for mixed letters and words. Accuracy includes letters. Placement checks the words separately."
        : "Preliminary fluency estimate: " + m.wcpm.toFixed(1) + " correct words per minute at " + m.accuracy.toFixed(1) + "% accuracy."}</p>
      <p className="text-sm text-muted">{attempt.reason}</p>
      <h3 className="font-bold">Your reading</h3>
      <p className="text-sm"><span className="text-emerald-700">Matched</span> &middot; <span className="text-red-700">Possible substitution</span> &middot; <span className="text-orange-700">Possibly missed</span></p>
      <HighlightedReading attempt={attempt} />
      <div className="flex flex-wrap gap-2">{m.errors.map((e, i) =>
        <span className="rounded-lg bg-blue-50 px-3 py-1 text-sm" key={i}>
          {e.type === "substituted" ? e.expected + " (heard " + e.heard + ")" :
            e.type === "skipped" ? "Missing: " + e.expected : (e.type === "repeated" ? "Repeated: " : "Extra: ") + e.heard}
        </span>)}</div>
      <div className="rounded-xl bg-surface p-4"><h3 className="font-bold">What the speech service heard</h3>{attempt.transcribedText}</div>
      <p className="text-sm text-muted">Speech recognition can miss or change words, especially letter names. These marks may be wrong. They do not measure pronunciation or expression.</p>
    </div>
  );
}

function TeacherCheck({ onReview }: { onReview: (review: Review) => void }) {
  const { letters, words } = getAssessmentContent().basic;
  return <Card>
    <details>
      <summary className="cursor-pointer font-bold text-primary">Teacher check: letters and words</summary>
      <form className="mt-4 space-y-4" onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        onReview({ letters: Number(data.get("letters")), words: Number(data.get("words")) });
      }}>
        <p>With a teacher, name these letters and read the words aloud. Teacher, enter how many were correct in each group.</p>
        {Object.entries({ letters, words }).map(([name, items]) => <label key={name} className="block">
          <span className="block text-xl font-bold leading-10">{items.join("  ")}</span>
          Correct {name} out of {items.length}
          <input required type="number" min={0} max={items.length} step={1} className="ml-3 w-20 rounded-lg border p-2" name={name} />
        </label>)}
        <Button type="submit">Confirm teacher observations</Button>
      </form>
    </details>
  </Card>;
}

export function AssessmentPage({ result, onNext, onReview }: {
  result: InitialAssessmentResult;
  onNext: (level: KnowledgeLevel) => void;
  onReview: (review: Review) => void;
}) {
  const { next, classificationStatus, assessmentAttempts, assignedReadingLevel } = result;
  const retry = classificationStatus === "retry-required";
  return (
    <div className="space-y-5">
      <Card className="space-y-3">
        <p className="font-bold text-primary capitalize">{result.selectedKnowledgeLevel} selected &middot; English</p>
        <h1 className="text-2xl font-extrabold">{assignedReadingLevel ?? (retry ? "Please try again" : "Reading level pending")}</h1>
        <p role="status">{result.classificationReason}</p>
        {next && next !== "review" && <Button onClick={() => onNext(next)}>
          {retry ? "Retry recording" : "Try " + criteria[next].label.split(" - ")[1]}
        </Button>}
        {assignedReadingLevel === "Beginner - Alphabet Learning" && <LinkButton to="/student/alphabet">Learn the ABCs</LinkButton>}
        <p className="text-sm text-muted">These prototype rules are still being tested. Leaving this assessment clears the results.</p>
      </Card>
      {next === "review" && <TeacherCheck onReview={onReview} />}
      {result.teacherReview && <p>Teacher observed {result.teacherReview.letters} correct letters and {result.teacherReview.words} correct words.</p>}
      {assessmentAttempts.map((attempt, i) => (
        <Card key={i}>
          <details open={i === assessmentAttempts.length - 1 || attempt.assessmentContentId === result.assessmentContentId && attempt.outcome === "pass"}>
            <summary className="mb-4 cursor-pointer font-bold capitalize">Attempt {i + 1} &middot; {attempt.task} &middot; {attempt.outcome === "retry-required" ? "Unavailable" : attempt.metrics?.accuracy.toFixed(1) + "%"}</summary>
            <AttemptFeedback attempt={attempt} />
          </details>
        </Card>
      ))}
      {!!result.recommendations.length && <Card>
        <h2 className="mb-3 font-bold">What to practise next</h2>
        <div className="space-y-3">{result.recommendations.map(item =>
          <div key={item} className="flex gap-3 rounded-xl bg-surface p-4 text-sm font-medium">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />{item}
          </div>)}</div>
      </Card>}
    </div>
  );
}
