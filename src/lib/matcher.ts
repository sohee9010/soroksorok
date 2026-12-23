import { conjugate, VERB_FORM_KEYS, type FormKey } from "./hangul";
import type { VagueExpression, Word } from "./types";

export interface VagueMatch {
  start: number;
  end: number;
  text: string;
  expressionId: string;
  form: FormKey;
}

interface Surface {
  text: string;
  expressionId: string;
  form: FormKey;
}

/** 표현의 기본형에서 일기에서 찾을 활용형 목록을 만든다 */
export function surfacesOf(pattern: string): { text: string; form: FormKey }[] {
  if (!pattern.endsWith("다")) return [{ text: pattern, form: "noun" }];
  const seen = new Set<string>();
  const out: { text: string; form: FormKey }[] = [];
  for (const form of VERB_FORM_KEYS) {
    const text = conjugate(pattern, form);
    if (seen.has(text)) continue;
    seen.add(text);
    out.push({ text, form });
  }
  return out;
}

const indexCache = new WeakMap<VagueExpression[], Map<string, Surface[]>>();

/** 첫 글자 → (긴 것부터 정렬된) 활용형 목록 */
function buildIndex(expressions: VagueExpression[]): Map<string, Surface[]> {
  const cached = indexCache.get(expressions);
  if (cached) return cached;
  const index = new Map<string, Surface[]>();
  for (const expr of expressions) {
    for (const p of expr.patterns) {
      for (const s of surfacesOf(p)) {
        const key = s.text[0];
        const list = index.get(key) ?? [];
        list.push({ ...s, expressionId: expr.id });
        index.set(key, list);
      }
    }
  }
  for (const list of index.values()) list.sort((a, b) => b.text.length - a.text.length);
  indexCache.set(expressions, index);
  return index;
}

/** 문자열이 등장하는 모든 [start, end) 구간 */
function occurrences(text: string, needle: string): [number, number][] {
  const out: [number, number][] = [];
  if (!needle) return out;
  let i = text.indexOf(needle);
  while (i !== -1) {
    out.push([i, i + needle.length]);
    i = text.indexOf(needle, i + 1);
  }
  return out;
}

function overlaps(a: [number, number], b: [number, number]): boolean {
  return a[0] < b[1] && b[0] < a[1];
}

/** 일기에서 뭉뚱그린 감정 표현을 찾는다 (겹치지 않게, 왼쪽부터, 긴 표현 우선) */
export function findVagueMatches(text: string, expressions: VagueExpression[]): VagueMatch[] {
  const index = buildIndex(expressions);
  const excluded = new Map<string, [number, number][]>();
  for (const expr of expressions) {
    if (!expr.exclude?.length) continue;
    excluded.set(expr.id, expr.exclude.flatMap((e) => occurrences(text, e)));
  }

  const matches: VagueMatch[] = [];
  let i = 0;
  while (i < text.length) {
    const candidates = index.get(text[i]);
    let found: VagueMatch | null = null;
    if (candidates) {
      for (const c of candidates) {
        if (!text.startsWith(c.text, i)) continue;
        const range: [number, number] = [i, i + c.text.length];
        const ex = excluded.get(c.expressionId);
        if (ex?.some((r) => overlaps(r, range))) continue;
        found = { start: i, end: range[1], text: c.text, expressionId: c.expressionId, form: c.form };
        break;
      }
    }
    if (found) {
      matches.push(found);
      i = found.end;
    } else {
      i += 1;
    }
  }
  return matches;
}

/** 단어(활용형 포함)가 일기에 쓰인 자리 */
export function findWordOccurrences(text: string, word: Word): [number, number][] {
  const excluded = (word.excludes ?? []).flatMap((e) => occurrences(text, e));
  const ranges = word.stems
    .flatMap((s) => occurrences(text, s))
    .filter((r) => !excluded.some((e) => overlaps(e, r)))
    .sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  // 겹치는 구간 합치기
  const merged: [number, number][] = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] < last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  return merged;
}

export function containsWord(text: string, word: Word): boolean {
  return findWordOccurrences(text, word).length > 0;
}

/** 찾은 표현 자리에 넣을 새 단어의 활용형 (어미는 원래 문장 그대로 이어진다) */
export function replacementFor(match: VagueMatch, word: Word): string {
  return conjugate(word.word, match.form, word.pos);
}

export interface ReplaceResult {
  text: string;
  /** 새로 넣은 글자의 범위 (커서 이동용) */
  start: number;
  end: number;
}

export function applyReplacement(text: string, match: VagueMatch, word: Word): ReplaceResult {
  const inserted = replacementFor(match, word);
  return {
    text: text.slice(0, match.start) + inserted + text.slice(match.end),
    start: match.start,
    end: match.start + inserted.length,
  };
}
