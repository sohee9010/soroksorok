import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import CategoryFilter from "../components/CategoryFilter";
import ConfirmDialog from "../components/ConfirmDialog";
import Overlay from "../components/Overlay";
import PaperPicker from "../components/PaperPicker";
import ShareSheet from "../components/ShareSheet";
import SuggestionSheet from "../components/SuggestionSheet";
import Toast from "../components/Toast";
import VagueHighlight from "../components/VagueHighlight";
import { VAGUE_EXPRESSIONS, getVague, getWord } from "../lib/data";
import { formatDate, todayKey } from "../lib/date";
import { isWeb } from "../lib/env";
import { applyReplacement, findVagueMatches, findWordOccurrences, type VagueMatch } from "../lib/matcher";
import { deleteNote, emptyNote, getNote, newNoteId, noteText, saveNote, wordsUsedIn } from "../lib/storage";
import { promptForDate, wordForDate } from "../lib/today-word";
import {
  FONTS,
  NOTE_TYPES,
  fontOf,
  isNoteType,
  paperOf,
  type FontId,
  type Note,
  type NoteType,
  type PaperId,
  type Word,
} from "../lib/types";
import ui from "../styles/ui.module.css";
import styles from "./Note.module.css";

const MAX_LENGTH = 1000;
const AUTOSAVE_MS = 1000;
const LINE = 34;

type SaveState = "idle" | "pending" | "saved" | "error";

interface Snapshot {
  content: string;
  picked: string[];
}

interface ToastState {
  message: string;
  undo: boolean;
}

const PLACEHOLDER: Record<NoteType, string> = {
  diary: "오늘 있었던 일, 마음에 남은 장면을 편하게 적어 보세요.",
  letter: "전하고 싶은 마음을 천천히 적어 보세요.",
  poem: "한 줄씩, 떠오르는 대로.",
  free: "무엇이든 괜찮아요. 단어 하나를 골라 써 봐도 좋아요.",
};

/** /note/new → 새 id를 만들어 /note/:id 로 바꾼다 */
export default function NotePage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  if (!id) return <Navigate to="/notes" replace />;
  if (id === "new") {
    const q = params.toString();
    return <Navigate to={`/note/${newNoteId()}${q ? `?${q}` : ""}`} replace />;
  }
  return <Editor key={id} id={id} params={params} />;
}

function initialNote(id: string, params: URLSearchParams): { note: Note; saved: boolean } {
  const existing = getNote(id);
  if (existing) return { note: existing, saved: true };
  const type = params.get("type");
  const wordId = getWord(params.get("word"))?.id ?? wordForDate(todayKey()).id;
  return {
    note: emptyNote({
      id,
      wordId,
      type: isNoteType(type) ? type : "free",
      to: params.get("to") ?? "",
    }),
    saved: false,
  };
}

function Editor({ id, params }: { id: string; params: URLSearchParams }) {
  const navigate = useNavigate();
  const [{ note: initial, saved: initiallySaved }] = useState(() => initialNote(id, params));
  const word: Word = getWord(initial.wordId) ?? wordForDate(initial.date);
  const isToday = initial.date === todayKey();

  const [type, setType] = useState<NoteType>(initial.type);
  const [title, setTitle] = useState(initial.title);
  const [to, setTo] = useState(initial.to);
  const [from, setFrom] = useState(initial.from);
  const [font, setFont] = useState<FontId>(initial.font);
  const [paper, setPaper] = useState<PaperId>(initial.paper);
  const [ruled, setRuled] = useState(Boolean(initial.ruled));
  const [content, setContent] = useState(initial.content);
  const [picked, setPicked] = useState<string[]>(initial.pickedWordIds);
  const [exists, setExists] = useState(initiallySaved);
  const [saveState, setSaveState] = useState<SaveState>(initiallySaved ? "saved" : "idle");
  const [findMode, setFindMode] = useState(false);
  const [activeMatch, setActiveMatch] = useState<VagueMatch | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [undoStack, setUndoStack] = useState<Snapshot[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [decorating, setDecorating] = useState(false);
  const [caret, setCaret] = useState<number | null>(null);
  const [sharing, setSharing] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pendingCursor = useRef<number | null>(null);
  const current = { type, title, to, from, font, paper, ruled, content, pickedWordIds: picked };
  const latest = useRef(current);
  latest.current = current;
  const dirty = useRef(false);
  const removed = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const persist = useCallback(() => {
    if (!dirty.current || removed.current) return;
    dirty.current = false;
    const l = latest.current;
    setExists(Boolean(l.content.trim() || l.title.trim()));
    void saveNote({ ...initial, ...l }).then((ok) => {
      // 저장하는 사이에 다시 고쳤다면 '저장 중' 표시를 그대로 둔다
      if (mounted.current && !dirty.current) setSaveState(ok ? "saved" : "error");
    });
  }, [initial]);

  // 입력을 멈추고 1초 뒤 자동 저장
  useEffect(() => {
    if (!dirty.current) return;
    setSaveState("pending");
    const t = window.setTimeout(persist, AUTOSAVE_MS);
    return () => window.clearTimeout(t);
  }, [type, title, to, from, font, paper, ruled, content, picked, persist]);

  // 화면을 떠나거나 앱이 가려질 때 바로 저장
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") persist();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", persist);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", persist);
      persist();
    };
  }, [persist]);

  // 바꾼 단어 위치로 커서 옮기기
  useLayoutEffect(() => {
    if (findMode || pendingCursor.current === null) return;
    const el = textareaRef.current;
    if (!el) return;
    const pos = pendingCursor.current;
    pendingCursor.current = null;
    el.focus({ preventScroll: true });
    el.setSelectionRange(pos, pos);
    setCaret(pos);
    el.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [findMode, content]);

  // 커서 자리를 배경 레이어에 알려 준다. 글자를 여러 개 고른 동안에는 커서를 그리지 않는다
  const syncCaret = () => {
    const el = textareaRef.current;
    if (!el || document.activeElement !== el) return setCaret(null);
    setCaret(el.selectionStart === el.selectionEnd ? el.selectionStart : null);
  };

  const touch = () => {
    dirty.current = true;
  };

  const update = (next: Snapshot) => {
    touch();
    setContent(next.content);
    setPicked(next.picked);
  };

  const matches = useMemo(
    () => (findMode ? findVagueMatches(content, VAGUE_EXPRESSIONS) : []),
    [findMode, content],
  );
  const wordUsed = useMemo(
    () => findWordOccurrences(noteText({ title, content }), word).length > 0,
    [title, content, word],
  );
  const usedWords = useMemo(() => wordsUsedIn(noteText({ title, content })), [title, content]);

  const handlePick = (w: Word) => {
    if (!activeMatch) return;
    const result = applyReplacement(content, activeMatch, w);
    if (result.text.length > MAX_LENGTH) {
      setActiveMatch(null);
      setToast({ message: `글자 수가 ${MAX_LENGTH.toLocaleString()}자를 넘어서 바꾸지 못했어요.`, undo: false });
      return;
    }
    setUndoStack((s) => [...s, { content, picked }]);
    update({ content: result.text, picked: picked.includes(w.id) ? picked : [...picked, w.id] });
    pendingCursor.current = result.end;
    setActiveMatch(null);
    setFindMode(false);
    setToast({ message: `‘${w.word}’(으)로 바꿨어요. 문장을 자연스럽게 다듬어 보세요.`, undo: true });
  };

  const handleUndo = () => {
    const prev = undoStack[undoStack.length - 1];
    if (!prev) return;
    setUndoStack((s) => s.slice(0, -1));
    update(prev);
    setToast({ message: "되돌렸어요.", undo: false });
  };

  const handleDelete = () => {
    removed.current = true;
    void deleteNote(id);
    navigate("/notes", { replace: true });
  };

  const expression = activeMatch ? getVague(activeMatch.expressionId) : undefined;
  const f = fontOf(font);
  const p = paperOf(paper);
  const sheetStyle = {
    "--paper": p.color,
    "--paper-line": p.line,
    "--line": `${LINE}px`,
    "--note-font": f.family,
    "--note-size": `${f.size}px`,
  } as CSSProperties;
  const poem = type === "poem" ? styles.poem : "";
  const hasText = Boolean(content.trim());
  const shareNote = { ...initial, ...current, date: initial.date };

  return (
    <main className={`${ui.pageNoTab} ${styles.desk}`}>
      <p className={styles.date}>{formatDate(initial.date)}</p>
      <h1 className="visually-hidden">기록 쓰기</h1>

      <CategoryFilter
        label="양식"
        value={type}
        options={NOTE_TYPES.map((t) => ({ id: t.id, label: t.label }))}
        onChange={(v) => {
          touch();
          setType(v as NoteType);
        }}
      />

      <section className={styles.context} aria-label="함께할 단어와 글감">
        <div className={styles.wordHead}>
          <span className={styles.wordLabel}>{isToday ? "오늘의 단어" : "그날의 단어"}</span>
          {wordUsed && (
            <span className={styles.wordUsed}>
              <span aria-hidden="true">✓</span> 써 봤어요
            </span>
          )}
        </div>
        <Link to={`/word/${word.id}`} className={styles.wordName}>
          {word.word}
          <span className={styles.wordMore} aria-hidden="true">
            ›
          </span>
        </Link>
        <p className={styles.wordMeaning}>{word.meaning}</p>
        <p className={styles.prompt}>
          <span className={styles.promptTag}>글감</span>
          {promptForDate(initial.date, type)}
        </p>
      </section>

      {/* 종이 한 장 */}
      <div className={`${styles.sheet} ${poem} ${ruled ? styles.ruled : ""}`} style={sheetStyle}>
        {type === "letter" ? (
          <label className={styles.lineField}>
            <input
              value={to}
              maxLength={30}
              placeholder="받는 사람"
              aria-label="받는 사람"
              onChange={(e) => {
                touch();
                setTo(e.target.value);
              }}
            />
            <span>에게</span>
          </label>
        ) : (
          <input
            className={styles.title}
            value={title}
            maxLength={60}
            placeholder="제목 (없어도 괜찮아요)"
            aria-label="제목"
            onChange={(e) => {
              touch();
              setTitle(e.target.value);
            }}
          />
        )}

        {findMode ? (
          <VagueHighlight
            text={content}
            matches={matches}
            onSelect={setActiveMatch}
            className={`${styles.surface} ${styles.lines} ${styles.readView}`}
          />
        ) : (
          <div className={styles.editor}>
            <div className={`${styles.surface} ${styles.lines} ${styles.backdrop}`} aria-hidden="true">
              <Backdrop text={content} word={word} caret={caret} />
            </div>
            <textarea
              ref={textareaRef}
              className={`${styles.surface} ${styles.textarea}`}
              value={content}
              maxLength={MAX_LENGTH}
              placeholder={PLACEHOLDER[type]}
              aria-label="본문"
              onChange={(e) => {
                update({ content: e.target.value, picked });
                syncCaret();
              }}
              onSelect={syncCaret}
              onKeyUp={syncCaret}
              onClick={syncCaret}
              onFocus={syncCaret}
              onBlur={() => setCaret(null)}
            />
          </div>
        )}

        {type === "letter" && (
          <label className={`${styles.lineField} ${styles.fromField}`}>
            <input
              value={from}
              maxLength={20}
              placeholder="보내는 사람"
              aria-label="보내는 사람"
              onChange={(e) => {
                touch();
                setFrom(e.target.value);
              }}
            />
            <span>가</span>
          </label>
        )}
      </div>

      <div className={styles.meta}>
        <span role="status">{saveLabel(saveState)}</span>
        <span>
          {content.length.toLocaleString()} / {MAX_LENGTH.toLocaleString()}
        </span>
      </div>

      {findMode ? (
        <div className={styles.findBar}>
          <p className={styles.findInfo} role="status">
            {matches.length > 0
              ? `칠해진 말 ${matches.length}개를 눌러 더 꼭 맞는 낱말을 골라 보세요.`
              : "뭉뚱그린 말을 찾지 못했어요. 지금 그대로도 충분해요."}
          </p>
          <button type="button" className={ui.button} onClick={() => setFindMode(false)}>
            계속 쓰기
          </button>
        </div>
      ) : (
        <div className={styles.tools} role="toolbar" aria-label="글 도구">
          <button
            type="button"
            className={styles.refine}
            disabled={!hasText}
            onClick={() => {
              persist();
              setFindMode(true);
            }}
          >
            <svg className={styles.refineIcon} viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 3h11.5A1.5 1.5 0 0 1 20 4.5v15a1.5 1.5 0 0 1-1.5 1.5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM6.6 17.1h13.4v1.2H6.6zM12.5 13.6s-3.3-1.9-3.3-4.1a1.75 1.75 0 0 1 3.3-.8 1.75 1.75 0 0 1 3.3.8c0 2.2-3.3 4.1-3.3 4.1z" />
            </svg>
            마음사전 이용하기
          </button>
          <span className={styles.toolGap} />
          <button type="button" className={styles.tool} onClick={() => setDecorating(true)}>
            꾸미기
          </button>
          <button type="button" className={styles.tool} disabled={!hasText} onClick={() => setSharing(true)}>
            전달하기
          </button>
        </div>
      )}

      {usedWords.length > 0 && (
        <div className={styles.used}>
          <p className={styles.usedTitle}>
            <span aria-hidden="true">✓ </span>이 글에 쓴 낱말
          </p>
          <ul className={styles.usedList}>
            {usedWords.map((w) => (
              <li key={w.id}>
                <Link to={`/word/${w.id}`} className={ui.chip}>
                  {w.word}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className={`${styles.bottom} ${exists ? styles.bottomTwo : ""}`}>
        <button type="button" className={ui.button} onClick={() => navigate("/notes")}>
          다 썼어요
        </button>
        {exists && (
          <button type="button" className={`${ui.buttonGhost} ${styles.delete}`} onClick={() => setConfirmDelete(true)}>
            기록 지울게요
          </button>
        )}
      </div>

      {activeMatch && expression && (
        <SuggestionSheet
          match={activeMatch}
          expression={expression}
          onPick={handlePick}
          onClose={() => setActiveMatch(null)}
        />
      )}

      {decorating && (
        <Overlay variant="sheet" title="꾸미기" description="글씨체와 종이를 마음에 들게 골라 보세요." onClose={() => setDecorating(false)}>
          <p className={styles.pickLabel}>글씨체</p>
          <div className={styles.fonts} role="radiogroup" aria-label="글씨체">
            {FONTS.map((x) => (
              <button
                key={x.id}
                type="button"
                role="radio"
                aria-checked={font === x.id}
                className={`${styles.fontItem} ${font === x.id ? styles.fontOn : ""}`}
                onClick={() => {
                  touch();
                  setFont(x.id);
                }}
              >
                <span className={styles.fontSample} style={{ fontFamily: x.family, fontSize: x.id === "pen" ? 26 : 19 }}>
                  소록소록
                </span>
                <span>
                  {font === x.id && <span aria-hidden="true">✓ </span>}
                  {x.label}
                </span>
              </button>
            ))}
          </div>
          <p className={styles.pickLabel}>종이 모양</p>
          <div className={styles.shapes} role="radiogroup" aria-label="종이 모양">
            {[
              { on: false, label: "편지지" },
              { on: true, label: "줄 공책" },
            ].map((x) => (
              <button
                key={x.label}
                type="button"
                role="radio"
                aria-checked={ruled === x.on}
                className={`${styles.shape} ${ruled === x.on ? styles.shapeOn : ""}`}
                onClick={() => {
                  touch();
                  setRuled(x.on);
                }}
              >
                <span
                  className={`${styles.shapeSample} ${x.on ? styles.shapeRuled : ""}`}
                  style={{ "--paper": p.color, "--paper-line": p.line } as CSSProperties}
                  aria-hidden="true"
                />
                {x.label}
              </button>
            ))}
          </div>
          <p className={styles.pickLabel}>종이 색</p>
          <PaperPicker
            value={paper}
            onChange={(v) => {
              touch();
              setPaper(v);
            }}
          />
          <button type="button" className={`${ui.button} ${styles.pickDone}`} onClick={() => setDecorating(false)}>
            다 골랐어요
          </button>
        </Overlay>
      )}

      {sharing && (
        <ShareSheet
          note={shareNote}
          onPaperChange={(v) => {
            touch();
            setPaper(v);
          }}
          onClose={() => setSharing(false)}
          onDone={(message) => setToast({ message, undo: false })}
        />
      )}

      {confirmDelete && (
        <ConfirmDialog
          title="이 기록을 지울까요?"
          description="지운 기록은 되돌릴 수 없어요."
          confirmLabel="지우기"
          onConfirm={handleDelete}
          onCancel={() => setConfirmDelete(false)}
        />
      )}

      {toast && (
        <Toast
          message={toast.message}
          action={toast.undo && undoStack.length > 0 ? { label: "되돌리기", onClick: handleUndo } : undefined}
          onClose={() => setToast(null)}
        />
      )}
    </main>
  );
}

function saveLabel(s: SaveState): string {
  switch (s) {
    case "pending":
      return "저장 중…";
    case "saved":
      return isWeb() ? "✓ 저장됨" : "✓ 기기에 저장됨";
    case "error":
      return "저장하지 못했어요. 저장 공간을 확인해 주세요.";
    default:
      return isWeb() ? "쓰면 이 브라우저에 자동으로 저장돼요" : "쓰면 자동으로 저장돼요";
  }
}

/**
 * textarea 뒤에 같은 글자를 깔고, 함께할 단어만 살짝 칠한다.
 * 커서도 여기서 글자 크기에 맞게 그린다 (아이폰은 시스템 커서를 줄 높이만큼 길게 그려서)
 */
function Backdrop({ text, word, caret }: { text: string; word: Word; caret: number | null }) {
  const ranges = findWordOccurrences(text, word);
  // [시작, 끝, 칠할지] 조각으로 나눈 뒤, 커서 자리에서 한 번 더 자른다
  const pieces: [number, number, boolean][] = [];
  let at = 0;
  for (const [s, e] of ranges) {
    if (s > at) pieces.push([at, s, false]);
    pieces.push([s, e, true]);
    at = e;
  }
  if (at < text.length || pieces.length === 0) pieces.push([at, text.length, false]);

  const parts: ReactNode[] = [];
  const caretEl = <span key="caret" className={styles.caret} aria-hidden="true" />;
  let placed = caret === null;
  pieces.forEach(([s, e, marked], i) => {
    const cut = !placed && caret !== null && caret >= s && caret < e ? caret : null;
    const segs: [number, number][] = cut === null ? [[s, e]] : [[s, cut], [cut, e]];
    segs.forEach(([a, b], j) => {
      if (j === 1) {
        parts.push(caretEl);
        placed = true;
      }
      if (b > a) {
        const t = text.slice(a, b);
        parts.push(
          marked ? (
            <mark key={`${i}-${j}`} className={styles.mark}>
              {t}
            </mark>
          ) : (
            t
          ),
        );
      }
    });
  });
  if (!placed) parts.push(caretEl);
  parts.push("​");
  return <>{parts}</>;
}
