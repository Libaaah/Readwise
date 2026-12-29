import { ArrowLeft, ArrowRight, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, Card, LinkButton } from "./ui";

const alphabet = [
  ["Apple", "🍎"], ["Ball", "⚽"], ["Cat", "🐱"], ["Dog", "🐶"],
  ["Elephant", "🐘"], ["Fish", "🐟"], ["Grapes", "🍇"], ["House", "🏠"],
  ["Ice cream", "🍦"], ["Juice", "🧃"], ["Kite", "🪁"], ["Lion", "🦁"],
  ["Moon", "🌙"], ["Nest", "🪺"], ["Orange", "🍊"], ["Penguin", "🐧"],
  ["Queen", "👸"], ["Rabbit", "🐰"], ["Sun", "☀️"], ["Tree", "🌳"],
  ["Umbrella", "☂️"], ["Violin", "🎻"], ["Whale", "🐳"], ["Xylophone", "🎶"],
  ["Yo-yo", "🪀"], ["Zebra", "🦓"],
];

export function AlphabetLesson() {
  const [index, setIndex] = useState(0);
  const [speechError, setSpeechError] = useState(false);
  const [word, picture] = alphabet[index];
  const letter = word[0];

  useEffect(() => () => window.speechSynthesis?.cancel(), [index]);

  function listen() {
    const speech = window.speechSynthesis;
    if (!speech || !window.SpeechSynthesisUtterance) {
      setSpeechError(true);
      return;
    }
    speech.cancel();
    setSpeechError(false);
    const phrase = new SpeechSynthesisUtterance(`${letter}. ${letter} is for ${word}.`);
    phrase.lang = "en-US";
    phrase.rate = 0.8;
    phrase.onerror = event => {
      if (event.error !== "canceled" && event.error !== "interrupted") setSpeechError(true);
    };
    speech.speak(phrase);
  }

  return (
    <main className="mx-auto max-w-2xl space-y-5 px-4 py-6 text-navy">
      <LinkButton to="/student/initial-assessment" variant="outline">
        <ArrowLeft size={18} /> Change level
      </LinkButton>
      <header className="text-center">
        <p className="font-bold text-primary">Beginner</p>
        <h1 className="text-3xl font-extrabold">Let’s learn the ABCs!</h1>
      </header>
      <Card className="space-y-6 text-center">
        <div aria-live="polite" className="space-y-4">
          <div className="text-8xl font-extrabold text-primary">{letter}{letter.toLowerCase()}</div>
          <div aria-hidden="true" className="text-7xl">{picture}</div>
          <p className="text-2xl font-bold">{letter} is for {word}</p>
        </div>
        <Button onClick={listen}><Volume2 /> Listen</Button>
        {speechError && <p role="alert">This device couldn’t play the sound. Ask someone to say the letter with you.</p>}
        <div className="flex items-center justify-between border-t border-border pt-4">
          <Button variant="secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}>
            <ArrowLeft size={18} /> Back
          </Button>
          <span className="text-sm font-bold">{index + 1} / {alphabet.length}</span>
          <Button variant="secondary" onClick={() => setIndex((index + 1) % alphabet.length)}>
            {index === alphabet.length - 1 ? "Again" : "Next"} <ArrowRight size={18} />
          </Button>
        </div>
      </Card>
    </main>
  );
}
