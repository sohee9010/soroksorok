import { useRef, type CSSProperties, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import { formatDate } from "../lib/date";
import { noteText, wordsUsedIn } from "../lib/storage";
import { fontOf, noteTypeLabel, paperOf, type Note } from "../lib/types";
import styles from "./NoteItem.module.css";

const HOLD_MS = 500;

interface Props {
  note: Note;
  /** 꾹 누르면 (또는 마우스 오른쪽 클릭) 열리는 메뉴 */
  onLongPress?: (note: Note) => void;
}

export default function NoteItem({ note, onLongPress }: Props) {
  const used = wordsUsedIn(noteText(note));
  const lead = note.type === "letter" && note.to.trim() ? `${note.to.trim()}에게` : "";
  const font = fontOf(note.font);
  const timer = useRef<number | undefined>(undefined);
  const start = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);

  const cancel = () => {
    window.clearTimeout(timer.current);
    start.current = null;
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!onLongPress || e.button !== 0) return;
    fired.current = false;
    start.current = { x: e.clientX, y: e.clientY };
    timer.current = window.setTimeout(() => {
      fired.current = true;
      start.current = null;
      onLongPress(note);
    }, HOLD_MS);
  };

  const onPointerMove = (e: PointerEvent) => {
    const s = start.current;
    if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 10) cancel();
  };

  return (
    <Link
      to={`/note/${note.id}`}
      className={`${styles.item} ${note.ruled ? styles.ruled : styles.letter}`}
      style={{ background: paperOf(note.paper).color, "--paper-line": paperOf(note.paper).line } as CSSProperties}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onClick={(e) => {
        if (fired.current) {
          e.preventDefault();
          fired.current = false;
        }
      }}
      onContextMenu={(e) => {
        if (!onLongPress) return;
        e.preventDefault();
        if (!fired.current) onLongPress(note);
        cancel();
      }}
    >
      {note.pinned && <span className={styles.ribbon} role="img" aria-label="고정한 기록" />}
      <span className={styles.meta}>
        {note.type !== "free" && <span className={styles.type}>{noteTypeLabel(note.type)}</span>}
        {formatDate(note.date)}
      </span>
      <span className={`${styles.paper} ${note.type === "poem" ? styles.poem : ""} ${note.font === "pen" ? styles.pen : ""}`} style={{ fontFamily: font.family }}>
        {note.title.trim() && <span className={styles.title}>{note.title}</span>}
        {lead && <span className={styles.to}>{lead}</span>}
        <span className={styles.excerpt}>{note.content.trim()}</span>
        {note.type === "letter" && note.from.trim() && <span className={styles.from}>{note.from.trim()}가</span>}
      </span>
      {used.length > 0 && (
        <span className={styles.chips} aria-label="이 글에 쓴 낱말">
          {used.map((w) => (
            <span key={w.id} className={styles.chip}>
              {w.word}
            </span>
          ))}
        </span>
      )}
    </Link>
  );
}
