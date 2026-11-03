export type Tier = "entrada" | "intermedia" | "profesional";

export type QuestionId = "uso" | "presupuesto" | "resolucion";

export type QuizOption = {
  value: string;
  label: string;
  hint?: string;
  /** 0 = entrada, 1 = intermedia, 2 = profesional. null = no sabe. */
  level: 0 | 1 | 2 | null;
};

export type QuizQuestion = {
  id: QuestionId;
  step: string;
  title: string;
  subtitle: string;
  options: QuizOption[];
};

export type QuizAnswers = Partial<Record<QuestionId, string>>;

export type TierRecommendation = {
  tier: Tier;
  primary: boolean;
  reason: string;
};

export const TIER_ORDER: Tier[] = ["entrada", "intermedia", "profesional"];

export const TIER_LABEL: Record<Tier, string> = {
  entrada: "PC Gamer de entrada",
  intermedia: "PC Gamer intermedia",
  profesional: "PC Gamer profesional",
};

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: "uso",
    step: "Uso",
    title: "¿Cuál será el uso principal de tu PC?",
    subtitle: "Elige la opción que más se parezca a lo que harás.",
    options: [
      {
        value: "esports",
        label: "Juegos ligeros y eSports",
        hint: "Fortnite, Valorant, LoL, Minecraft",
        level: 0,
      },
      {
        value: "aaa",
        label: "Juegos AAA recientes",
        hint: "Títulos exigentes en calidad alta",
        level: 1,
      },
      {
        value: "stream",
        label: "Jugar y hacer stream o editar video",
        hint: "Transmitir mientras juegas, editar clips",
        level: 1,
      },
      {
        value: "trabajo",
        label: "Jugar y trabajar",
        hint: "Oficina, escuela, programación o diseño",
        level: 1,
      },
      {
        value: "pro",
        label: "Todo al máximo y trabajo pesado",
        hint: "Render, 3D, IA, gráficos en ultra",
        level: 2,
      },
    ],
  },
  {
    id: "presupuesto",
    step: "Presupuesto",
    title: "¿Cuál es tu presupuesto aproximado?",
    subtitle: "Precios en pesos mexicanos (MXN).",
    options: [
      { value: "bajo", label: "Hasta $15,999", hint: "Para empezar con buen rendimiento", level: 0 },
      { value: "medio", label: "$16,000 a $39,999", hint: "El mejor equilibrio precio/rendimiento", level: 1 },
      { value: "alto", label: "Desde $40,000", hint: "Sin límites de potencia", level: 2 },
      { value: "nose", label: "Aún no lo sé", hint: "Te recomendamos según tu uso", level: null },
    ],
  },
  {
    id: "resolucion",
    step: "Resolución",
    title: "¿En qué resolución vas a jugar?",
    subtitle: "Si no estás seguro, revisa la etiqueta de tu monitor.",
    options: [
      { value: "1080p", label: "1080p (Full HD)", hint: "El monitor más común", level: 0 },
      { value: "1440p", label: "1440p (2K)", hint: "Más nitidez, pide más tarjeta de video", level: 1 },
      { value: "4k", label: "4K", hint: "Máxima calidad de imagen", level: 2 },
      { value: "nose", label: "Aún no lo sé", hint: "Lo ajustamos con tus otras respuestas", level: null },
    ],
  },
];

function levelOf(answers: QuizAnswers, id: QuestionId): 0 | 1 | 2 | null {
  const question = QUIZ_QUESTIONS.find((item) => item.id === id);
  const option = question?.options.find((item) => item.value === answers[id]);
  return option?.level ?? null;
}

const NEED_REASON: Record<Tier, string> = {
  entrada: "Rinde muy bien en eSports y juegos populares en 1080p.",
  intermedia: "Equilibrio entre precio y rendimiento para juegos AAA, stream y 1440p.",
  profesional: "Potencia de sobra para 4K, juegos en ultra y trabajo pesado.",
};

export function answerLabels(answers: QuizAnswers): string[] {
  return QUIZ_QUESTIONS.flatMap((question) => {
    const option = question.options.find((item) => item.value === answers[question.id]);
    return option && option.level != null ? [option.label] : [];
  });
}

export function isQuizComplete(answers: QuizAnswers): boolean {
  return QUIZ_QUESTIONS.every((question) =>
    question.options.some((option) => option.value === answers[question.id]),
  );
}

/** Nivel que pide el uso, recortado por el presupuesto, con una alternativa si conviene. */
export function recommendTiers(answers: QuizAnswers): TierRecommendation[] {
  const usage = levelOf(answers, "uso") ?? 0;
  const resolution = levelOf(answers, "resolucion");
  const budget = levelOf(answers, "presupuesto");
  const need = Math.max(usage, resolution ?? 0);

  if (budget == null) {
    return [{ tier: TIER_ORDER[need], primary: true, reason: NEED_REASON[TIER_ORDER[need]] }];
  }

  if (need > budget) {
    const stretch = TIER_ORDER[budget + 1];
    return [
      {
        tier: TIER_ORDER[budget],
        primary: true,
        reason: "La mejor opción dentro de tu presupuesto. Puedes priorizar la tarjeta de video.",
      },
      {
        tier: stretch,
        primary: false,
        reason:
          budget + 1 === need
            ? `Ideal para lo que buscas si puedes ampliar tu presupuesto. ${NEED_REASON[stretch]}`
            : "Si puedes ampliar un poco tu presupuesto, te acerca más a lo que buscas.",
      },
    ];
  }

  const result: TierRecommendation[] = [
    { tier: TIER_ORDER[need], primary: true, reason: NEED_REASON[TIER_ORDER[need]] },
  ];
  if (budget > need) {
    const next = TIER_ORDER[need + 1];
    result.push({
      tier: next,
      primary: false,
      reason: "Tu presupuesto te permite subir de nivel y tener margen para juegos futuros.",
    });
  }
  return result;
}
