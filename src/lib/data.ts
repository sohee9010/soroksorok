import wordsJson from "../data/words.json";
import vagueJson from "../data/vague-expressions.json";
import promptsJson from "../data/prompts.json";
import type { NoteType, VagueExpression, Word } from "./types";

export const WORDS = wordsJson as Word[];
export const VAGUE_EXPRESSIONS = vagueJson as VagueExpression[];
export const PROMPTS = promptsJson as Record<NoteType, string[]>;

const byId = new Map(WORDS.map((w) => [w.id, w]));
const vagueById = new Map(VAGUE_EXPRESSIONS.map((v) => [v.id, v]));

export function getWord(id: string | null | undefined): Word | undefined {
  return id ? byId.get(id) : undefined;
}

export function getVague(id: string): VagueExpression | undefined {
  return vagueById.get(id);
}
