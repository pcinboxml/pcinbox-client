"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  CircleHelp,
  Cpu,
  Gamepad2,
  Gem,
  LayoutGrid,
  Monitor,
  MonitorPlay,
  PiggyBank,
  Rocket,
  RotateCcw,
  Sparkles,
  Swords,
  Tv,
  Video,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import LandingImage from "./LandingImage";
import {
  answerLabels,
  isQuizComplete,
  QUIZ_QUESTIONS,
  recommendTiers,
  TIER_LABEL,
  TIER_ORDER,
  type QuizAnswers,
  type Tier,
} from "./gamerQuizRules";

const TIER_IMAGE: Record<Tier, string> = {
  entrada: "/PC_Gamer_de_Entrada.png",
  intermedia: "/PC_Gamer_Intermedia.png",
  profesional: "/PC_Gamer_Profesional.png",
};

const OPTION_ICON: Record<string, LucideIcon> = {
  "uso:esports": Gamepad2,
  "uso:aaa": Swords,
  "uso:stream": Video,
  "uso:trabajo": Briefcase,
  "uso:pro": Rocket,
  "presupuesto:bajo": PiggyBank,
  "presupuesto:medio": Wallet,
  "presupuesto:alto": Gem,
  "presupuesto:nose": CircleHelp,
  "resolucion:1080p": Monitor,
  "resolucion:1440p": MonitorPlay,
  "resolucion:4k": Tv,
  "resolucion:nose": CircleHelp,
};

const STORAGE_KEY = "arma-tu-pc-gamer:quiz";
const PICK_DELAY_MS = 320;
const ANALYZE_DELAY_MS = 1100;

type View = "quiz" | "analyzing" | "result" | "all";

type Stored = { answers: QuizAnswers; view: "quiz" | "result" | "all"; step?: number };

function hasAnswer(answers: QuizAnswers, index: number): boolean {
  const question = QUIZ_QUESTIONS[index];
  return question.options.some((option) => option.value === answers[question.id]);
}

/** No deja saltar a una pregunta si alguna anterior quedó sin responder. */
function resumeStep(answers: QuizAnswers, step: unknown): number {
  const wanted = Number.isInteger(step) ? (step as number) : 0;
  const last = QUIZ_QUESTIONS.length - 1;
  let index = 0;
  while (index < Math.min(Math.max(wanted, 0), last) && hasAnswer(answers, index)) index += 1;
  return index;
}

function readStored(): Stored | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Stored;
    const answers = parsed.answers && typeof parsed.answers === "object" ? parsed.answers : {};
    if (parsed.view === "all") return { answers, view: "all" };
    if (parsed.view === "result" && isQuizComplete(answers)) return { answers, view: "result" };
    if (parsed.view === "quiz") return { answers, view: "quiz", step: resumeStep(answers, parsed.step) };
  } catch {
    return null;
  }
  return null;
}

function writeStored(value: Stored | null) {
  try {
    if (value) window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    else window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    return;
  }
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function stagger(index: number): CSSProperties {
  return { "--i": index } as CSSProperties;
}

export default function GamerQuiz() {
  const rootRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const viewChangedRef = useRef(false);
  const [view, setView] = useState<View>("quiz");
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<"next" | "back">("next");
  const [picking, setPicking] = useState<string | null>(null);
  const [answers, setAnswers] = useState<QuizAnswers>({});
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    const stored = readStored();
    if (stored) {
      setAnswers(stored.answers);
      setStep(stored.step ?? 0);
      setView(stored.view);
    }
    setRestored(true);
    return () => {
      if (timerRef.current != null) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!viewChangedRef.current) return;
    viewChangedRef.current = false;
    const root = rootRef.current;
    if (!root || root.getBoundingClientRect().top >= 0) return;
    root.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  }, [view, step]);

  const total = QUIZ_QUESTIONS.length;
  const question = QUIZ_QUESTIONS[step];

  function later(fn: () => void, ms: number) {
    if (timerRef.current != null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(fn, prefersReducedMotion() ? 0 : ms);
  }

  function goTo(next: View) {
    viewChangedRef.current = true;
    setView(next);
  }

  function choose(value: string) {
    if (picking) return;
    const next = { ...answers, [question.id]: value };
    setAnswers(next);
    setPicking(value);
    if (step < total - 1) writeStored({ answers: next, view: "quiz", step: step + 1 });
    later(() => {
      setPicking(null);
      if (step < total - 1) {
        setDirection("next");
        viewChangedRef.current = true;
        setStep(step + 1);
        return;
      }
      writeStored({ answers: next, view: "result" });
      goTo("analyzing");
      later(() => goTo("result"), ANALYZE_DELAY_MS);
    }, PICK_DELAY_MS);
  }

  function back() {
    if (picking || step === 0) return;
    setDirection("back");
    setStep(step - 1);
    writeStored({ answers, view: "quiz", step: step - 1 });
  }

  function restart() {
    if (timerRef.current != null) window.clearTimeout(timerRef.current);
    setAnswers({});
    setPicking(null);
    setDirection("next");
    setStep(0);
    goTo("quiz");
    writeStored(null);
  }

  function showAll() {
    if (timerRef.current != null) window.clearTimeout(timerRef.current);
    setPicking(null);
    goTo("all");
    writeStored({ answers, view: "all" });
  }

  return (
    <div className="arma-quiz" ref={rootRef} data-view={view}>
      <div className="arma-quiz-glow" aria-hidden="true">
        <span />
        <span />
      </div>

      <header className="arma-quiz-hero">
        <span className="arma-quiz-chip">
          <Sparkles size={14} aria-hidden="true" />
          Asistente PCInbox
        </span>
        <h1 className="arma-quiz-hero-title">
          Arma tu <span>PC Gamer</span>
        </h1>
        <p className="arma-quiz-hero-text">
          {view === "all"
            ? "Elige el nivel con el que quieres empezar a armar tu PC."
            : "Responde 3 preguntas rápidas y te decimos qué PC es para ti."}
        </p>
      </header>

      {restored && view === "quiz" ? (
        <QuizStep
          step={step}
          total={total}
          direction={direction}
          picking={picking}
          answers={answers}
          onChoose={choose}
          onBack={back}
          onSkip={showAll}
        />
      ) : null}

      {view === "analyzing" ? (
        <div className="arma-quiz-analyzing arma-quiz-enter" role="status" aria-live="polite">
          <span className="arma-quiz-analyzing-ring">
            <Cpu size={30} aria-hidden="true" />
          </span>
          <p>
            Analizando tus respuestas
            <span className="arma-quiz-dots" aria-hidden="true">
              <span>.</span>
              <span>.</span>
              <span>.</span>
            </span>
          </p>
        </div>
      ) : null}

      {view === "result" ? (
        <QuizResult answers={answers} onRestart={restart} onShowAll={showAll} />
      ) : null}

      {view === "all" ? <AllTiers answers={answers} onRestart={restart} /> : null}
    </div>
  );
}

function TierBadge({ primary }: { primary: boolean }) {
  return (
    <span className="arma-quiz-tier-badge">
      {primary ? <Sparkles size={13} aria-hidden="true" /> : null}
      <span className="arma-quiz-badge-long">{primary ? "Recomendada para ti" : "Alternativa"}</span>
      <span className="arma-quiz-badge-short" aria-hidden="true">
        {primary ? "Para ti" : "Alternativa"}
      </span>
    </span>
  );
}

function Stepper({ step }: { step: number }) {
  return (
    <ol className="arma-quiz-stepper" aria-label={`Pregunta ${step + 1} de ${QUIZ_QUESTIONS.length}`}>
      {QUIZ_QUESTIONS.map((item, index) => {
        const state = index < step ? "is-done" : index === step ? "is-current" : "";
        return (
          <li key={item.id} className={state} aria-current={index === step ? "step" : undefined}>
            <span className="arma-quiz-stepper-dot">
              {index < step ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : index + 1}
            </span>
            <span className="arma-quiz-stepper-label">{item.step}</span>
          </li>
        );
      })}
    </ol>
  );
}

function QuizStep({
  step,
  total,
  direction,
  picking,
  answers,
  onChoose,
  onBack,
  onSkip,
}: {
  step: number;
  total: number;
  direction: "next" | "back";
  picking: string | null;
  answers: QuizAnswers;
  onChoose: (value: string) => void;
  onBack: () => void;
  onSkip: () => void;
}) {
  const question = QUIZ_QUESTIONS[step];
  return (
    <section className="arma-quiz-card">
      <Stepper step={step} />
      <div className="arma-quiz-panel" key={question.id} data-dir={direction}>
        <p className="arma-quiz-count">
          Pregunta {step + 1} de {total}
        </p>
        <h2 className="arma-quiz-title">{question.title}</h2>
        <p className="arma-quiz-subtitle">{question.subtitle}</p>
        <div className="arma-quiz-options" role="group" aria-label={question.title}>
          {question.options.map((option, index) => {
            const Icon = OPTION_ICON[`${question.id}:${option.value}`] ?? CircleHelp;
            const selected = answers[question.id] === option.value;
            const classes = [
              "arma-quiz-option",
              selected ? "is-selected" : "",
              picking === option.value ? "is-picking" : "",
              option.level == null ? "is-unsure" : "",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <button
                type="button"
                key={option.value}
                className={classes}
                style={stagger(index)}
                aria-pressed={selected}
                disabled={picking != null && picking !== option.value}
                onClick={() => onChoose(option.value)}
              >
                <span className="arma-quiz-option-icon">
                  <Icon size={22} aria-hidden="true" />
                </span>
                <span className="arma-quiz-option-text">
                  <strong>{option.label}</strong>
                  {option.hint ? <span>{option.hint}</span> : null}
                </span>
                <span className="arma-quiz-option-check" aria-hidden="true">
                  <Check size={14} strokeWidth={3} />
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="arma-quiz-footer">
        <button
          type="button"
          className="arma-quiz-ghost"
          onClick={onBack}
          disabled={step === 0}
          aria-hidden={step === 0}
          tabIndex={step === 0 ? -1 : undefined}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Anterior
        </button>
        <button type="button" className="arma-quiz-skip" onClick={onSkip}>
          <span className="arma-quiz-skip-icon">
            <LayoutGrid size={16} aria-hidden="true" />
          </span>
          <span className="arma-quiz-skip-text">
            <strong>Ya sé lo que quiero</strong>
            <span>Ver las 3 PCs</span>
          </span>
          <ArrowRight className="arma-quiz-skip-arrow" size={16} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

function QuizResult({
  answers,
  onRestart,
  onShowAll,
}: {
  answers: QuizAnswers;
  onRestart: () => void;
  onShowAll: () => void;
}) {
  const recommended = recommendTiers(answers);
  const labels = answerLabels(answers);
  return (
    <section className="arma-quiz-result arma-quiz-enter" data-count={recommended.length}>
      <div className="arma-quiz-result-head">
        <p className="arma-quiz-count">Tu recomendación</p>
        <h2 className="arma-quiz-title">
          {recommended.length > 1
            ? "Estas son las opciones que mejor se ajustan a ti"
            : "Esta es la PC Gamer ideal para ti"}
        </h2>
        {labels.length ? (
          <ul className="arma-quiz-summary" aria-label="Tus respuestas">
            {labels.map((label) => (
              <li key={label}>{label}</li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className={`arma-quiz-result-grid count-${recommended.length}`}>
        {recommended.map((item, index) => (
          <Link
            key={item.tier}
            href={`/arma-tu-pc-gamer/${item.tier}`}
            className={`arma-quiz-tier${item.primary ? " is-primary" : ""}`}
            style={stagger(index)}
          >
            <LandingImage src={TIER_IMAGE[item.tier]} alt={TIER_LABEL[item.tier]} aspect="1060 / 1484" />
            <span className="arma-quiz-tier-body">
              <TierBadge primary={item.primary} />
              <strong>{TIER_LABEL[item.tier]}</strong>
              <span>{item.reason}</span>
              <span className="arma-quiz-cta">
                Armar esta PC
                <ArrowRight size={16} aria-hidden="true" />
              </span>
            </span>
          </Link>
        ))}
      </div>
      <p className="arma-quiz-note">
        Los rangos de presupuesto son orientativos: el precio final depende de las piezas que elijas.
      </p>
      <div className="arma-quiz-footer is-centered">
        <button type="button" className="arma-quiz-ghost" onClick={onRestart}>
          <RotateCcw size={16} aria-hidden="true" />
          Volver a responder
        </button>
        <button type="button" className="arma-quiz-ghost" onClick={onShowAll}>
          <LayoutGrid size={16} aria-hidden="true" />
          Ver las 3 opciones
        </button>
      </div>
    </section>
  );
}

function AllTiers({ answers, onRestart }: { answers: QuizAnswers; onRestart: () => void }) {
  const recommended = isQuizComplete(answers) ? recommendTiers(answers) : [];
  const railRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail || rail.scrollWidth <= rail.clientWidth) return;
    const primary = rail.querySelector<HTMLElement>(".is-primary");
    if (!primary) return;
    rail.scrollLeft = primary.offsetLeft - (rail.clientWidth - primary.offsetWidth) / 2;
  }, []);

  return (
    <section className="arma-quiz-all arma-quiz-enter">
      <p className="arma-quiz-swipe" aria-hidden="true">
        <ArrowLeft size={14} />
        Desliza para ver las 3 PCs
        <ArrowRight size={14} />
      </p>
      <div className="arma-tu-pc-tiers arma-quiz-rail" ref={railRef}>
        {TIER_ORDER.map((tier, index) => {
          const hit = recommended.find((item) => item.tier === tier);
          const badge = hit ? (hit.primary ? "Recomendada para ti" : "Alternativa") : null;          return (
            <Link
              key={tier}
              href={`/arma-tu-pc-gamer/${tier}`}
              className={`arma-tu-pc-tier arma-quiz-pop${hit?.primary ? " is-primary" : ""}`}
              style={stagger(index)}
              aria-label={[TIER_LABEL[tier], badge].filter(Boolean).join(" · ")}
            >
              {hit ? <TierBadge primary={hit.primary} /> : null}
              <LandingImage src={TIER_IMAGE[tier]} alt={TIER_LABEL[tier]} aspect="1060 / 1484" />
            </Link>
          );
        })}
      </div>
      <div className="arma-quiz-footer is-centered">
        <button type="button" className="arma-quiz-ghost" onClick={onRestart}>
          {recommended.length ? (
            <RotateCcw size={16} aria-hidden="true" />
          ) : (
            <Sparkles size={16} aria-hidden="true" />
          )}
          {recommended.length ? "Volver a responder" : "Ayúdame a elegir"}
        </button>
      </div>
    </section>
  );
}
