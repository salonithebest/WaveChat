import { useEffect, useState } from "react";

const MOODS = [
  { message: "yo! wanna vibe?", color: "var(--accent-yellow)", ear: true, horn: false },
  { message: "your people are waiting", color: "var(--accent-pink)", ear: false, horn: true },
  { message: "don't ghost the chat", color: "var(--accent-lime)", ear: true, horn: false },
  { message: "main character energy", color: "var(--accent-violet)", ear: false, horn: true },
  { message: "new msg just dropped", color: "var(--accent-yellow)", ear: true, horn: false },
];

function Creature({ color, ear, horn }: { color: string; ear: boolean; horn: boolean }) {
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
      {ear && (
        <>
          <circle cx="14" cy="16" r="8" fill={color} stroke="var(--border)" strokeWidth="2.5" />
          <circle cx="50" cy="16" r="8" fill={color} stroke="var(--border)" strokeWidth="2.5" />
        </>
      )}
      {horn && (
        <path
          d="M32 4 L26 22 L38 22 Z"
          fill="var(--accent-yellow)"
          stroke="var(--border)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      )}
      <circle cx="32" cy="34" r="22" fill={color} stroke="var(--border)" strokeWidth="2.5" />
      <circle cx="24" cy="32" r="3.2" fill="var(--border)" />
      <circle cx="40" cy="32" r="3.2" fill="var(--border)" />
      <path
        d="M24 42 Q32 48 40 42"
        stroke="var(--border)"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="16" cy="40" r="4" fill="#fff" opacity="0.55" />
    </svg>
  );
}

export default function Mascot() {
  const [index, setIndex] = useState(0);
  const [animKey, setAnimKey] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setIndex((i) => (i + 1) % MOODS.length);
      setAnimKey((k) => k + 1);
    }, 4200);
    return () => clearInterval(interval);
  }, []);

  const current = MOODS[index];

  return (
    <div className="mascot-wrap" key={animKey}>
      <div className="mascot-speech">{current.message}</div>
      <div className="mascot-face">
        <Creature color={current.color} ear={current.ear} horn={current.horn} />
      </div>
    </div>
  );
}
