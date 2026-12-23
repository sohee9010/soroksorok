export type Emotion =
  | "love"
  | "joy"
  | "sadness"
  | "anger"
  | "anxiety"
  | "longing"
  | "excitement"
  | "calm"
  | "scene"
  | "life";

export interface Word {
  id: string;
  word: string;
  /** 일기에서 이 단어(활용형 포함)를 찾기 위한 어간·활용형 */
  stems: string[];
  /** 겹치면 무시할 문자열 (예: 덤덤 ↔ 무덤덤) */
  excludes?: string[];
  pos: string;
  meaning: string;
  example: string;
  /** 분류: 감정 8가지와 풍경·일상 */
  emotion?: Emotion;
}

export interface VagueExpression {
  id: string;
  label: string;
  /**
   * 찾을 표현. "-다"로 끝나면 기본형으로 보고 활용형을 자동으로 만들어 찾는다.
   * "-다"로 끝나지 않으면 명사로 보고 글자 그대로 찾는다.
   */
  patterns: string[];
  /** 이 문자열과 겹치는 자리는 밑줄을 긋지 않는다 (예: 좋아하다) */
  exclude?: string[];
  suggestions: string[];
}

export type NoteType = "diary" | "letter" | "poem" | "free";

/** 글의 양식. 고르지 않으면 메모(free)이고, 양식은 모양만 바꿀 뿐 글을 나누지 않는다 */
export const NOTE_TYPES: { id: NoteType; label: string }[] = [
  { id: "free", label: "메모" },
  { id: "diary", label: "일기" },
  { id: "letter", label: "편지" },
  { id: "poem", label: "시" },
];

export function noteTypeLabel(t: NoteType): string {
  return NOTE_TYPES.find((x) => x.id === t)?.label ?? t;
}

export function isNoteType(s: string | null | undefined): s is NoteType {
  return NOTE_TYPES.some((x) => x.id === s);
}

/** 소중한 기록의 노트 한 장 */
export interface Note {
  id: string;
  type: NoteType;
  title: string;
  /** 편지 받는 사람 */
  to: string;
  /** 편지 보내는 사람 */
  from: string;
  /** 글씨체 */
  font: FontId;
  /** 종이 색 */
  paper: PaperId;
  /** 종이 모양: 줄 공책 (없으면 편지지) */
  ruled?: boolean;
  content: string;
  /** 이 장을 쓸 때 함께한 단어 (오늘의 단어) */
  wordId: string;
  /** 쓴 날짜 "YYYY-MM-DD" (기기 로컬) */
  date: string;
  createdAt: string;
  updatedAt: string;
  /** 기록 고정: 목록 맨 위에 책갈피를 꽂아 둔다 */
  pinned?: boolean;
  /** 바꾸기로 고른 단어 (기록용) */
  pickedWordIds: string[];
}

export const EMOTIONS: { id: Emotion; label: string }[] = [
  { id: "love", label: "사랑" },
  { id: "joy", label: "기쁨" },
  { id: "sadness", label: "슬픔" },
  { id: "anger", label: "화남" },
  { id: "anxiety", label: "불안" },
  { id: "longing", label: "그리움" },
  { id: "excitement", label: "들뜸" },
  { id: "calm", label: "평온" },
  { id: "scene", label: "풍경" },
  { id: "life", label: "일상" },
];

export function emotionLabel(e: Emotion | undefined): string | undefined {
  return e ? EMOTIONS.find((x) => x.id === e)?.label : undefined;
}


export type FontId = "sans" | "batang" | "pen";

export const FONTS: { id: FontId; label: string; family: string; size: number }[] = [
  { id: "sans", label: "또박또박", family: '"Gowun Dodum", sans-serif', size: 17 },
  { id: "batang", label: "바탕", family: '"Gowun Batang", serif', size: 17 },
  { id: "pen", label: "손글씨", family: '"Nanum Pen Script", cursive', size: 23 },
];

export function fontOf(id: FontId | undefined) {
  return FONTS.find((f) => f.id === id) ?? FONTS[0];
}

export type PaperId = "ivory" | "white" | "blossom" | "sage" | "dusk";

/** 종이 색. 글자는 모두 같은 먹색이라 대비가 유지된다 */
export const PAPERS: { id: PaperId; label: string; color: string; line: string }[] = [
  { id: "ivory", label: "포근함", color: "#fbf6ea", line: "#e9e0cc" },
  { id: "white", label: "숫눈", color: "#ffffff", line: "#ebe7df" },
  { id: "blossom", label: "설렘", color: "#fbefec", line: "#efd9d3" },
  { id: "sage", label: "풋풋함", color: "#eff2e6", line: "#dbe0cc" },
  { id: "dusk", label: "그리움", color: "#eeece8", line: "#dcd8d0" },
];

export function paperOf(id: PaperId | undefined) {
  return PAPERS.find((p) => p.id === id) ?? PAPERS[0];
}

/** 시는 바탕체로 시작하고, 나머지는 또박또박으로 시작한다 */
export function defaultFont(type: NoteType): FontId {
  return type === "poem" ? "batang" : "sans";
}