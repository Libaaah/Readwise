import { ArrowLeft, ArrowRight, BookOpen, BookText, CaseUpper, Sprout } from "lucide-react";
import { useState } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { Button, Card, ProgressBar } from "./ui";
import { getAssessmentContent, type KnowledgeLevel } from "../data/initialAssessment";
import { AssessmentPage } from "./AssessmentPage";
import { buildResult, type Attempt, type Review } from "../data/readingPlacement";
import { criteria } from "../data/readingCriteria";
import { AssessmentRecorder } from "./AssessmentRecorder";
import { useAuth } from "../auth";

const options = [
  {
    value: "beginner", title: "Beginner", icon: Sprout, color: "bg-amber-100 text-amber-700",
    description: "I am just starting to learn my letters.",
    content: "Learn the ABCs without a test",
  },
  {
    value: "basic", title: "Basic", icon: CaseUpper, color: "bg-blue-100 text-primary",
    description: "I can recognise letters and read simple words.",
    content: "Letters and Words",
  },
  {
    value: "intermediate", title: "Intermediate", icon: BookText, color: "bg-violet-100 text-purple",
    description: "I can read simple sentences.",
    content: "Sentences",
  },
  {
    value: "advanced", title: "Advanced", icon: BookOpen, color: "bg-emerald-100 text-emerald-700",
    description: "I can read paragraphs and understand what I read.",
    content: "Paragraphs",
  },
] as const;

function ReadingSample({ level }: { level: KnowledgeLevel }) {
  const content = getAssessmentContent();
  if (level === "advanced") return <p className="text-xl leading-10">{content.advanced}</p>;
  if (level === "intermediate") {
    return (
      <ol className="list-decimal space-y-4 pl-7 text-xl leading-8 marker:font-bold marker:text-primary">
        {content.intermediate.map(sentence => <li key={sentence}>{sentence}</li>)}
      </ol>
    );
  }
  return (
    <div className="space-y-6">
      {[content.basic.letters, content.basic.words].map((items, index) => (
        <section key={index}>
          <h2 className="mb-3 font-bold text-muted">{index === 0 ? "Letters" : "Words"}</h2>
          <ul className={index === 0 ? "grid grid-cols-3 gap-3 sm:grid-cols-6" : "grid grid-cols-2 gap-3 sm:grid-cols-4"}>
            {items.map(item => (
              <li key={item} className="rounded-xl bg-blue-50 py-4 text-center text-xl font-bold text-navy sm:text-2xl">{item}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function AssessmentSession({ start }: { start: KnowledgeLevel }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [task, setTask] = useState<KnowledgeLevel | null>(start);
  const [review, setReview] = useState<Review | null>(null);
  const result = attempts.length ? buildResult(user?.uid ?? null, start, attempts, review) : null;
  function receive(attempt: Attempt) {
    setAttempts(previous => [...previous, attempt]);
    setTask(null);
    window.scrollTo(0, 0);
  }
  return (
    <div className="space-y-5">
      <Button variant="outline" onClick={() => navigate(-1)}><ArrowLeft size={18} /> Back to choices</Button>
      {task ? (
        <>
          <header className="text-center">
            <h1 className="text-2xl font-extrabold sm:text-4xl">Initial Reading Assessment</h1>
            <p className="mt-3 font-bold capitalize text-primary">{task} &middot; {criteria[task].label.split(" - ")[1]}</p>
            <p className="mt-2 text-muted">Read the text below aloud. Take your time and use a clear voice.</p>
          </header>
          <Card><ReadingSample level={task} /></Card>
          <AssessmentRecorder key={task} level={task} onAttempt={receive} />
        </>
      ) : result && (
        <AssessmentPage result={result} onNext={next => { setTask(next); window.scrollTo(0, 0); }}
          onReview={value => { setReview(value); window.scrollTo(0, 0); }} />
      )}
    </div>
  );
}

export function InitialAssessment() {
  const { profile, signOut, setAlphabetPreference } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const choice = options.find(option => option.value === location.state?.selectedKnowledgeLevel);
  const [selectedKnowledgeLevel, setSelectedKnowledgeLevel] = useState<typeof options[number]["value"] | null>(
    choice?.value ?? (profile?.startWithAlphabet ? "beginner" : null)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  async function continueLearning() {
    if (!selectedKnowledgeLevel || saving) return;
    const beginner = selectedKnowledgeLevel === "beginner";
    setSaving(true);
    setError(false);
    try {
      await setAlphabetPreference(beginner);
      navigate(beginner ? "/student/alphabet" : "/student/initial-assessment/next", {
        state: { selectedKnowledgeLevel },
      });
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 text-navy sm:px-8">
      <div className="mb-5 flex items-center justify-between">
        <span className="font-extrabold text-primary">READWISE</span>
        {profile?.initialAssessmentCompleted
          ? <Button variant="outline" onClick={() => navigate("/student/dashboard")}>Dashboard</Button>
          : <Button variant="outline" onClick={async () => {
              if (profile) await signOut();
              navigate("/login", { replace: true });
            }}>{profile ? "Sign out" : "Back to login"}</Button>}
      </div>
      <p className="mb-2 text-sm font-bold text-muted">{choice ? "Reading activities" : "Choose your starting point"}</p>
      {!choice && <ProgressBar value={50} className="mb-6" />}
      <Routes>
        <Route index element={
          <div className="mx-auto max-w-5xl">
            <header className="my-7 text-center md:my-10">
              <h1 className="text-2xl font-extrabold text-navy md:text-4xl">Let's Find Your Reading Level!</h1>
              <p className="mt-3 text-muted">Choose the option that best describes your current reading ability.</p>
            </header>
            <fieldset disabled={saving} className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <legend className="sr-only">Current reading ability</legend>
              {options.map(({ value, title, icon: Icon, color, description, content }) => (
                <label key={value} className="relative cursor-pointer">
                  <input
                    type="radio"
                    name="selectedKnowledgeLevel"
                    value={value}
                    checked={selectedKnowledgeLevel === value}
                    onChange={() => setSelectedKnowledgeLevel(value)}
                    className="peer absolute right-4 top-4 h-5 w-5 cursor-pointer accent-primary"
                  />
                  <span className="flex h-full flex-col rounded-2xl border-2 border-border bg-white p-5 shadow-soft transition hover:border-primary peer-checked:border-primary peer-checked:bg-blue-50 peer-focus-visible:ring-4 peer-focus-visible:ring-blue-200 md:items-center md:pt-10 md:text-center">
                    <span className={`grid h-12 w-12 place-items-center rounded-2xl md:h-16 md:w-16 ${color}`}>
                      <Icon size={32} aria-hidden="true" />
                    </span>
                    <strong className="mt-3 text-xl text-navy">{title}</strong>
                    <span className="mb-5 mt-2 flex-1 text-sm leading-6 text-muted">{description}</span>
                    <span className="w-full border-t border-border pt-4 text-sm font-bold text-navy">{content}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="mt-7 text-center">
              <p className="mb-4 text-sm text-muted">This choice only sets where you start. Your reading level stays the same.</p>
              {error && <p role="alert" className="mb-3 text-danger">Could not save your choice. Please try again.</p>}
              <Button className="w-full sm:w-52" loading={saving} disabled={!selectedKnowledgeLevel} onClick={continueLearning}>
                {selectedKnowledgeLevel === "beginner" ? "Start learning" : "Continue"} <ArrowRight size={18} />
              </Button>
            </div>
          </div>
        } />
        <Route path="next" element={choice && choice.value !== "beginner" ? (
          <AssessmentSession key={choice.value} start={choice.value} />
        ) : <Navigate to="/student/initial-assessment" replace />} />
      </Routes>
    </main>
  );
}
