/**
 * 기록은 기기 안에만 저장한다 (앱인토스 공식 저장소 Storage, 안 되면 localStorage).
 * 기록은 민감한 정보이므로 어떤 서버로도 보내지 않는다.
 *
 * 저장소 호출은 비동기라서, 앱을 열 때 initStorage()로 한 번 모두 읽어 메모리에 두고
 * 화면은 메모리에서 바로 읽는다. 쓸 때는 메모리를 먼저 바꾸고 저장소에 이어서 쓴다.
 * 같은 키를 연달아 쓰면 마지막 값만 쓴다 (저장소 호출을 줄이려고). 실패해도 자동으로
 * 다시 시도하지 않고, 다음 저장 때 최신 값 전체를 다시 쓴다.
 */
import { WORDS } from "./data";
import { toDateKey } from "./date";
import { containsWord } from "./matcher";
import { defaultFont, type Note, type Word } from "./types";

export const KEYS = {
  notes: "sorok:v2:notes",
  welcomeRead: "sorok:v2:welcome-read",
  started: "sorok:v2:started",
  quiz: "sorok:v2:quiz",
  kept: "sorok:v2:kept",
  welcomeDismissed: "sorok:v2:welcome-dismissed",
  /** 오늘의 낱말 편지를 연 날짜 "YYYY-MM-DD" */
  dailyOpened: "sorok:v2:daily-opened",
} as const;

/** 예전 버전이 localStorage에 남긴 키 */
const LEGACY = {
  v1Diaries: "sorok:v1:diaries",
  v1Collection: "sorok:v1:collection",
} as const;

const ALL_KEYS = Object.values(KEYS);

export interface StorageBackend {
  name: "sdk" | "local";
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

/* ---------- localStorage (공식 저장소를 못 쓸 때, 테스트) ---------- */

function lsGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function lsRemove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* 무시 */
  }
}

export const localBackend: StorageBackend = {
  name: "local",
  getItem: async (key) => lsGet(key),
  setItem: async (key, value) => {
    localStorage.setItem(key, value);
  },
  removeItem: async (key) => lsRemove(key),
};

/* ---------- 메모리 캐시와 이어 쓰기 ---------- */

let backend: StorageBackend = localBackend;
const mem = new Map<string, string | null>();
const pending = new Map<string, string | null>();
const inflight = new Map<string, Promise<boolean>>();
const lastResult = new Map<string, boolean>();

function read(key: string): string | null {
  return mem.get(key) ?? null;
}

async function flush(key: string): Promise<boolean> {
  while (inflight.has(key)) await inflight.get(key);
  if (!pending.has(key)) return lastResult.get(key) ?? true;
  const value = pending.get(key) ?? null;
  pending.delete(key);
  const p = (value === null ? backend.removeItem(key) : backend.setItem(key, value)).then(
    () => true,
    () => false,
  );
  inflight.set(key, p);
  const ok = await p;
  inflight.delete(key);
  lastResult.set(key, ok);
  return ok;
}

function write(key: string, value: string | null): Promise<boolean> {
  mem.set(key, value);
  pending.set(key, value);
  return flush(key);
}

/** 아직 저장소에 쓰는 중인 값을 모두 기다린다 */
export async function flushStorage(): Promise<void> {
  await Promise.all([...new Set([...pending.keys(), ...inflight.keys()])].map(flush));
}

export function storageBackendName(): StorageBackend["name"] {
  return backend.name;
}

/* ---------- 처음 읽기 · 옮기기 ---------- */

type NoteMap = Record<string, Note>;

interface V1Diary {
  date: string;
  content: string;
  todayWordId: string;
  pickedWordIds?: string[];
  updatedAt?: string;
}

function parseObject<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    return v && typeof v === "object" ? (v as T) : null;
  } catch {
    return null;
  }
}

/** 두 노트 묶음을 합친다. 같은 장이면 더 나중에 고친 쪽을 남긴다 */
function mergeNotes(a: NoteMap, b: NoteMap): NoteMap {
  const out = { ...a };
  for (const [id, n] of Object.entries(b)) {
    const cur = out[id];
    if (!cur || (n.updatedAt ?? "") > (cur.updatedAt ?? "")) out[id] = n;
  }
  return out;
}

/** v1(날짜별 일기) → v2(노트) */
function v1Notes(): NoteMap {
  const old = parseObject<Record<string, V1Diary>>(lsGet(LEGACY.v1Diaries));
  const map: NoteMap = {};
  if (!old) return map;
  for (const d of Object.values(old)) {
    if (!d?.date || !d.content?.trim()) continue;
    const id = `d-${d.date}`;
    const at = d.updatedAt || `${d.date}T21:00:00`;
    map[id] = {
      id,
      type: "diary",
      title: "",
      to: "",
      from: "",
      font: "sans",
      paper: "ivory",
      content: d.content,
      wordId: d.todayWordId,
      date: d.date,
      createdAt: at,
      updatedAt: at,
      pickedWordIds: d.pickedWordIds ?? [],
    };
  }
  return map;
}

/**
 * 저장소를 정하고 모두 읽어 둔다. 앱을 그리기 전에 한 번 기다린다.
 * localStorage에 남은 예전 기록(v1, 그리고 공식 저장소로 바꾸기 전의 v2)은
 * 지금 저장소로 옮기고, 옮겨 쓰기가 성공한 뒤에만 localStorage에서 지운다.
 */
export async function initStorage(next: StorageBackend): Promise<void> {
  backend = next;
  mem.clear();
  pending.clear();
  inflight.clear();
  lastResult.clear();

  const values = await Promise.all(ALL_KEYS.map((k) => backend.getItem(k).catch(() => null)));
  ALL_KEYS.forEach((k, i) => mem.set(k, values[i]));

  // localStorage에서 옮겨 올 것 모으기
  const fromLocal = new Map<string, string>();
  const local = backend.name === "local";
  let notes = parseObject<NoteMap>(read(KEYS.notes)) ?? {};
  let notesChanged = false;

  const legacyNotes = v1Notes();
  if (!local) {
    const lsNotes = parseObject<NoteMap>(lsGet(KEYS.notes));
    if (lsNotes) Object.assign(legacyNotes, lsNotes);
  }
  for (const [id, n] of Object.entries(legacyNotes)) {
    if (!notes[id] || (n.updatedAt ?? "") > (notes[id].updatedAt ?? "")) {
      notes = mergeNotes(notes, { [id]: n });
      notesChanged = true;
    }
  }
  if (notesChanged) fromLocal.set(KEYS.notes, JSON.stringify(notes));

  if (!local) {
    for (const k of [KEYS.welcomeRead, KEYS.started, KEYS.quiz, KEYS.kept, KEYS.welcomeDismissed, KEYS.dailyOpened]) {
      const v = lsGet(k);
      if (v !== null && read(k) === null) fromLocal.set(k, v);
    }
  }

  let allOk = true;
  for (const [k, v] of fromLocal) {
    if (!(await write(k, v))) allOk = false;
  }
  if (!allOk) return; // 다음에 열 때 다시 옮긴다

  lsRemove(LEGACY.v1Diaries);
  lsRemove(LEGACY.v1Collection);
  if (!local) for (const k of ALL_KEYS) lsRemove(k);
}

/**
 * 웹에서 탭을 여러 개 열었을 때: 다른 탭이 저장한 값을 이 탭의 메모리에도 넣는다.
 * 그러지 않으면 이 탭이 다음에 저장할 때 다른 탭에서 쓴 기록을 덮어쓴다.
 */
export function syncAcrossTabs(): void {
  window.addEventListener("storage", (e) => {
    if (backend.name !== "local") return;
    if (e.key === null) ALL_KEYS.forEach((k) => mem.set(k, null));
    else if ((ALL_KEYS as string[]).includes(e.key)) mem.set(e.key, e.newValue);
  });
}

/* ---------- 기록 ---------- */

/** 예전 버전에서 쓴 기록에는 없는 칸(보내는 사람, 글씨체, 종이)을 채운다 */
function normalize(n: Note): Note {
  return {
    ...n,
    from: n.from ?? "",
    font: n.font ?? defaultFont(n.type),
    paper: n.paper ?? "ivory",
  };
}

function readNotes(): NoteMap {
  const raw = parseObject<NoteMap>(read(KEYS.notes)) ?? {};
  const out: NoteMap = {};
  for (const [id, n] of Object.entries(raw)) out[id] = normalize(n);
  return out;
}

function writeNotes(map: NoteMap): Promise<boolean> {
  return write(KEYS.notes, JSON.stringify(map));
}

export function newNoteId(): string {
  return `n-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** 고정한 기록이 먼저, 그다음 쓴 순서의 역순 (최근 것이 먼저) */
export function loadNotes(): Note[] {
  return Object.values(readNotes()).sort(
    (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.createdAt.localeCompare(a.createdAt),
  );
}

/** 기록 고정하기 / 풀기. 고친 시각은 바꾸지 않는다 */
export function setPinned(id: string, pinned: boolean): Promise<boolean> {
  const map = readNotes();
  const n = map[id];
  if (!n) return Promise.resolve(false);
  map[id] = { ...n, pinned };
  return writeNotes(map);
}

export function getNote(id: string): Note | undefined {
  return readNotes()[id];
}

/** 화면에는 바로 반영되고, 저장소에 쓰기를 마치면 성공 여부를 알려 준다. 제목과 내용이 모두 비면 그 장을 지운다 */
export function saveNote(note: Note): Promise<boolean> {
  const map = readNotes();
  if (!note.content.trim() && !note.title.trim()) {
    delete map[note.id];
  } else {
    map[note.id] = { ...note, updatedAt: new Date().toISOString() };
  }
  return writeNotes(map);
}

export function deleteNote(id: string): Promise<boolean> {
  const map = readNotes();
  delete map[id];
  return writeNotes(map);
}

export function emptyNote(partial: Partial<Note> & Pick<Note, "id" | "wordId">): Note {
  const now = new Date();
  const type = partial.type ?? "diary";
  return {
    type,
    title: "",
    to: "",
    from: "",
    font: defaultFont(type),
    paper: "ivory",
    content: "",
    date: toDateKey(now),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    pickedWordIds: [],
    ...partial,
  };
}

/* ---------- 처음 시작 · 첫 편지 · 어휘력 테스트 ---------- */

export function isWelcomeRead(): boolean {
  return read(KEYS.welcomeRead) === "1";
}

export function markWelcomeRead(): void {
  if (!isWelcomeRead()) void write(KEYS.welcomeRead, "1");
}

/** 시작 화면(어휘력 테스트 안내)을 지나갔는지. 이미 쓰던 사람은 지나간 것으로 본다 */
export function isStarted(): boolean {
  return read(KEYS.started) === "1" || isWelcomeRead() || loadNotes().length > 0;
}

export function markStarted(): void {
  if (read(KEYS.started) !== "1") void write(KEYS.started, "1");
}

export interface QuizResult {
  score: number;
  total: number;
  at: string;
}

export function getQuizResult(): QuizResult | null {
  return parseObject<QuizResult>(read(KEYS.quiz));
}

export function saveQuizResult(score: number, total: number): void {
  void write(KEYS.quiz, JSON.stringify({ score, total, at: new Date().toISOString() }));
}

/** 첫 편지를 '다 읽었어요'로 치웠는지. 치우면 홈과 기록에서 보이지 않는다 */
export function isWelcomeDismissed(): boolean {
  return read(KEYS.welcomeDismissed) === "1";
}

export function dismissWelcome(): void {
  markWelcomeRead();
  if (!isWelcomeDismissed()) void write(KEYS.welcomeDismissed, "1");
}

/* ---------- 모두 지우기 ---------- */


/* ---------- 오늘의 낱말 편지 ---------- */

/** 그날 처음 들어왔을 때만 홈에 편지 봉투로 날아온다 */
export function isDailyOpened(date: string): boolean {
  return read(KEYS.dailyOpened) === date;
}

export function markDailyOpened(date: string): void {
  if (!isDailyOpened(date)) void write(KEYS.dailyOpened, date);
}

/* ---------- 간직한 낱말 ---------- */

export function keptWordIds(): string[] {
  const v = parseObject<unknown>(read(KEYS.kept));
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

export function isKept(wordId: string): boolean {
  return keptWordIds().includes(wordId);
}

/** 간직하기를 켜고 끈다. 바뀐 뒤의 상태를 돌려준다 */
export function toggleKept(wordId: string): boolean {
  const ids = keptWordIds();
  const next = ids.includes(wordId) ? ids.filter((x) => x !== wordId) : [wordId, ...ids];
  void write(KEYS.kept, JSON.stringify(next));
  return next.includes(wordId);
}

/* ---------- 사전 단어 사용 표시 ---------- */

/** 글에 쓰인 사전 단어 */
export function wordsUsedIn(text: string): Word[] {
  if (!text.trim()) return [];
  return WORDS.filter((w) => containsWord(text, w));
}

export function noteText(n: Pick<Note, "title" | "content">): string {
  return n.title ? `${n.title}\n${n.content}` : n.content;
}

/** 단어 id → 그 단어를 쓴 기록 (최신순) */
export function loadWordUsage(): Map<string, Note[]> {
  const usage = new Map<string, Note[]>();
  for (const n of loadNotes()) {
    for (const w of wordsUsedIn(noteText(n))) {
      const list = usage.get(w.id) ?? [];
      list.push(n);
      usage.set(w.id, list);
    }
  }
  return usage;
}

/** 이 기기에 남은 소록소록 데이터를 모두 지운다 (앱 정보의 '데이터 지우기') */
export async function clearAllData(): Promise<boolean> {
  const results = await Promise.all(ALL_KEYS.map((k) => write(k, null)));
  return results.every(Boolean);
}
