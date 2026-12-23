import { PROMPTS, WORDS } from "./data";
import { dayNumber } from "./date";
import type { NoteType, Word } from "./types";

/** 시드가 같으면 항상 같은 순서를 만드는 셔플 (mulberry32) */
function seededOrder(length: number, seed: number): number[] {
  let a = seed >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const order = Array.from({ length }, (_, i) => i);
  for (let i = length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

const WORD_ORDER = seededOrder(WORDS.length, 20261216);
const PROMPT_SEEDS: Record<NoteType, number> = { diary: 5221, letter: 812, poem: 1207, free: 33 };
const promptOrders = new Map<NoteType, number[]>();

function pick<T>(list: T[], order: number[], dateKey: string): T {
  const n = dayNumber(dateKey);
  const i = ((n % list.length) + list.length) % list.length;
  return list[order[i]];
}

/** 날짜 → 오늘의 단어 (같은 날짜면 항상 같은 단어) */
export function wordForDate(dateKey: string): Word {
  return pick(WORDS, WORD_ORDER, dateKey);
}

/** 날짜·형식 → 글감 질문 */
export function promptForDate(dateKey: string, type: NoteType = "diary"): string {
  const list = PROMPTS[type];
  let order = promptOrders.get(type);
  if (!order) {
    order = seededOrder(list.length, PROMPT_SEEDS[type]);
    promptOrders.set(type, order);
  }
  return pick(list, order, dateKey);
}
