import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { copyText } from "../lib/clipboard";
import { noteAsText } from "../lib/share";
import { deleteNote, saveNote, setPinned } from "../lib/storage";
import { formatDate } from "../lib/date";
import { isWeb } from "../lib/env";
import { fontOf, noteTypeLabel, paperOf, type Note } from "../lib/types";
import ConfirmDialog from "./ConfirmDialog";
import NoteItem from "./NoteItem";
import Overlay from "./Overlay";
import ShareSheet from "./ShareSheet";
import Toast from "./Toast";
import styles from "./NoteList.module.css";

interface Props {
  notes: Note[];
  /** 지우거나 고친 뒤 목록을 다시 읽을 때 */
  onChange: () => void;
}

/** 기록 목록. 한 장을 꾹 누르면(웹에서는 ⋯ 버튼) 고치기·전달하기·복사·고정·지우기 메뉴가 뜬다 */
export default function NoteList({ notes, onChange }: Props) {
  const navigate = useNavigate();
  const [menu, setMenu] = useState<Note | null>(null);
  const [sharing, setSharing] = useState<Note | null>(null);
  const [confirm, setConfirm] = useState<Note | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const label = (n: Note) => (n.type === "free" ? "기록" : noteTypeLabel(n.type));

  return (
    <>
      <ul className={styles.list}>
        {notes.map((n) => (
          <li key={n.id} className={styles.row}>
            <NoteItem note={n} onLongPress={isWeb() ? undefined : setMenu} />
            {isWeb() && (
              <button
                type="button"
                className={styles.more}
                aria-label={`${n.title.trim() || `${formatDate(n.date)} ${label(n)}`} 메뉴 열기`}
                aria-haspopup="dialog"
                onClick={() => setMenu(n)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="6" cy="12" r="1.7" />
                  <circle cx="12" cy="12" r="1.7" />
                  <circle cx="18" cy="12" r="1.7" />
                </svg>
              </button>
            )}
          </li>
        ))}
      </ul>

      {menu && (
        <Overlay variant="sheet" title={menu.title.trim() || `${label(menu)} 한 장`} onClose={() => setMenu(null)}>
          {/* 어떤 기록인지 종이 그대로 살짝 보여 준다 */}
          <div
            className={styles.preview}
            style={{ background: paperOf(menu.paper).color, fontFamily: fontOf(menu.font).family }}
          >
            <p className={styles.previewMeta}>
              {menu.type !== "free" && `${noteTypeLabel(menu.type)} · `}
              {formatDate(menu.date)}
            </p>
            <p className={`${styles.previewText} ${menu.font === "pen" ? styles.previewPen : ""}`}>
              {menu.type === "letter" && menu.to.trim() ? `${menu.to.trim()}에게 — ` : ""}
              {menu.content.trim()}
            </p>
          </div>

          <div className={styles.tiles}>
            <button type="button" className={styles.tile} onClick={() => { setMenu(null); navigate(`/note/${menu.id}`); }}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M15.3 4.7a1.7 1.7 0 0 1 2.4 0l1.6 1.6a1.7 1.7 0 0 1 0 2.4L9.2 18.8 4.5 19.5l.7-4.7z" />
                <path d="M13.6 6.4l4 4" />
              </svg>
              고치기
            </button>
            <button type="button" className={styles.tile} onClick={() => { setSharing(menu); setMenu(null); }}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20 4 10.5 13.5" />
                <path d="M20 4 14 20l-3.5-6.5L4 10z" />
              </svg>
              전달하기
            </button>
            <button
              type="button"
              className={styles.tile}
              onClick={async () => {
                const ok = await copyText(noteAsText(menu));
                setMenu(null);
                setToast(ok ? "글을 복사했어요." : "복사하지 못했어요.");
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
                <path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" />
              </svg>
              글 복사하기
            </button>
            <button
              type="button"
              className={styles.tile}
              aria-pressed={Boolean(menu.pinned)}
              onClick={() => {
                const on = !menu.pinned;
                void setPinned(menu.id, on);
                setMenu(null);
                onChange();
                setToast(on ? "맨 위에 책갈피를 꽂아 두었어요." : "책갈피를 뺐어요.");
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" className={menu.pinned ? styles.tileOn : undefined}>
                <path d="M7 3.5h10a1 1 0 0 1 1 1v16l-6-4-6 4v-16a1 1 0 0 1 1-1z" />
              </svg>
              {menu.pinned ? "고정 풀기" : "고정하기"}
            </button>
          </div>

          <button type="button" className={styles.remove} onClick={() => { setConfirm(menu); setMenu(null); }}>
            기록 지울게요
          </button>
        </Overlay>
      )}

      {sharing && (
        <ShareSheet
          note={sharing}
          onPaperChange={(paper) => {
            const next = { ...sharing, paper };
            setSharing(next);
            void saveNote(next);
            onChange();
          }}
          onClose={() => setSharing(null)}
          onDone={setToast}
        />
      )}

      {confirm && (
        <ConfirmDialog
          title="이 기록을 지울까요?"
          description="지운 기록은 되돌릴 수 없어요."
          confirmLabel="지우기"
          onConfirm={() => {
            void deleteNote(confirm.id);
            setConfirm(null);
            onChange();
            setToast("기록을 지웠어요.");
          }}
          onCancel={() => setConfirm(null)}
        />
      )}

      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </>
  );
}

