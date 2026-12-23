/**
 * 재미 삼아 해 보는 어휘력 테스트.
 * 쉬움 3 · 보통 3 ·어려움 4 문제를 골라, 단어를 보고 뜻 4개 중 하나를 고른다.
 */
import quizJson from "../data/quiz.json";
import { WORDS, getWord } from "./data";
import type { Word } from "./types";

export interface QuizQuestion {
  word: Word;
  level: 1 | 2 | 3;
  /** 보기 (뜻) */
  options: string[];
  answer: number;
}

export interface QuizTier {
  id: string;
  name: string;
  description: string;
}

const LEVELS = quizJson as Record<"1" | "2" | "3", string[]>;
const PER_LEVEL: Record<1 | 2 | 3, number> = { 1: 3, 2: 3, 3: 4 };
export const QUIZ_LENGTH = 10;

/** 보기에는 첫 문장만 쓴다 (길섶처럼 풀이가 두 문장인 낱말) */
export function shortMeaning(w: Word): string {
  const first = w.meaning.split(". ")[0];
  return first.endsWith(".") ? first : `${first}.`;
}

function shuffle<T>(list: T[], rand: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 헷갈릴 만큼 비슷한 단어(같은 감정 분류, 서로 포함되는 말)는 오답 보기에서 뺀다 */
function canBeDistractor(answer: Word, other: Word): boolean {
  if (other.id === answer.id) return false;
  if (answer.emotion && other.emotion === answer.emotion) return false;
  const a = answer.stems[0];
  const b = other.stems[0];
  if (a.includes(b) || b.includes(a)) return false;
  return shortMeaning(other) !== shortMeaning(answer);
}

export function buildQuiz(rand: () => number = Math.random): QuizQuestion[] {
  const questions: QuizQuestion[] = [];
  for (const level of [1, 2, 3] as const) {
    const ids = shuffle(LEVELS[level], rand).slice(0, PER_LEVEL[level]);
    for (const id of ids) {
      const word = getWord(id);
      if (!word) continue;
      const pool = shuffle(
        WORDS.filter((w) => canBeDistractor(word, w)),
        rand,
      );
      const distractors: string[] = [];
      for (const w of pool) {
        const m = shortMeaning(w);
        if (!distractors.includes(m)) distractors.push(m);
        if (distractors.length === 3) break;
      }
      const options = shuffle([shortMeaning(word), ...distractors], rand);
      questions.push({ word, level, options, answer: options.indexOf(shortMeaning(word)) });
    }
  }
  return questions;
}

const TIERS: (QuizTier & { min: number })[] = [
  {
    min: 9,
    id: "sobok",
    name: "소복소복 단계",
    description: "단어가 소복소복 쌓여 있네요. 드문 우리말도 잘 알고 있어요. 이제 그 단어들로 글을 지어 볼 차례예요.",
  },
  {
    min: 7,
    id: "hambak",
    name: "함박눈 단계",
    description: "마음을 꽤 섬세한 말로 표현할 줄 알아요. 낯선 단어 몇 개만 더 만나면 금세 소복해질 거예요.",
  },
  {
    min: 4,
    id: "ssarak",
    name: "싸락눈 단계",
    description: "익숙한 말은 잘 알고 있어요. 매일 받는 단어 하나로 어휘가 조금씩 쌓여 갈 거예요.",
  },
  {
    min: 0,
    id: "cheotnun",
    name: "첫눈 단계",
    description: "이제 막 첫눈이 내리기 시작했어요. 모르는 단어가 많다는 건 만날 단어가 많다는 뜻이에요.",
  },
];

export function tierFor(score: number): QuizTier {
  const t = TIERS.find((x) => score >= x.min) ?? TIERS[TIERS.length - 1];
  return { id: t.id, name: t.name, description: t.description };
}
