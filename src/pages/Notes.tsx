import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import CategoryFilter from "../components/CategoryFilter";
import NoteList from "../components/NoteList";
import { isWeb } from "../lib/env";
import { isWelcomeDismissed, loadNotes } from "../lib/storage";
import { NOTE_TYPES, type Note } from "../lib/types";
import ui from "../styles/ui.module.css";
import styles from "./Notes.module.css";

const ALL = "all";

function monthOf(n: Note): string {
  const [y, m] = n.date.split("-");
  return `${y}년 ${Number(m)}월`;
}

/** 소중한 기록: 쓴 순서대로 쌓이고, 양식별로 골라 볼 수 있다 */
export default function Notes() {
  const [notes, setNotes] = useState(loadNotes);
  const reload = useCallback(() => setNotes(loadNotes()), []);
  const [filter, setFilter] = useState<string>(ALL);
  const welcomeGone = useMemo(isWelcomeDismissed, []);

  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const shown = useMemo(
    () =>
      notes.filter(
        (n) =>
          (filter === ALL || n.type === filter) &&
          (!q || [n.title, n.content, n.to, n.from].some((s) => s.toLowerCase().includes(q))),
      ),
    [notes, filter, q],
  );
  const pinned = shown.filter((n) => n.pinned);
  const groups = useMemo(() => {
    const out: { month: string; notes: Note[] }[] = [];
    for (const n of shown.filter((x) => !x.pinned)) {
      const month = monthOf(n);
      const last = out[out.length - 1];
      if (last?.month === month) last.notes.push(n);
      else out.push({ month, notes: [n] });
    }
    return out;
  }, [shown]);

  const options = [
    { id: ALL, label: "전체", count: notes.length },
    ...NOTE_TYPES.map((t) => ({ id: t.id, label: t.label, count: notes.filter((n) => n.type === t.id).length })),
  ];

  return (
    <main className={ui.page}>
      <div className={styles.head}>
        <h1 className={ui.title}>소중한 기록</h1>
        {notes.length > 0 && (
          <Link to="/note/new" className={styles.write} aria-label="새 기록 쓰기">
            <span aria-hidden="true">＋</span> 쓰기
          </Link>
        )}
      </div>
      <p className={ui.lead}>
        {notes.length > 0
          ? `${notes.length}장의 기록이 차곡차곡 쌓였어요.`
          : "일기도, 편지도, 시도. 한 장씩 쌓이는 나만의 문집이에요."}
      </p>

      {notes.length === 0 ? (
        <div className={styles.empty}>
          <div className={styles.blank} aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <strong className={styles.emptyTitle}>첫 장을 기다리고 있어요</strong>
          <p className={styles.emptyText}>짧게 한 줄만 써도 괜찮아요.</p>
          <Link to="/note/new" className={`${ui.button} ${styles.emptyButton}`}>
            첫 기록 쓰기
          </Link>
        </div>
      ) : (
        <>
          <label className={styles.search}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="제목, 내용, 받는 사람으로 찾기"
              aria-label="기록 찾기"
            />
          </label>
          <CategoryFilter label="양식으로 골라 보기" value={filter} options={options} onChange={setFilter} />
          <p className={styles.hint}>{isWeb() ? "기록을 꾹 누르거나 오른쪽 클릭하면" : "기록을 꾹 누르면"} 전달하거나 지울 수 있어요.</p>
          {pinned.length > 0 && (
            <section aria-label="고정한 기록">
              <h2 className={styles.month}>고정한 기록</h2>
              <NoteList notes={pinned} onChange={reload} />
            </section>
          )}
          {groups.length === 0 && pinned.length === 0 ? (
            <div className={ui.empty}>
              {q ? "찾는 기록이 없어요. 다른 말로 찾아봐요." : "이 양식으로 쓴 기록은 아직 없어요."}
            </div>
          ) : (
            groups.map((g) => (
              <section key={g.month} aria-label={g.month}>
                <h2 className={styles.month}>{g.month}</h2>
                <NoteList notes={g.notes} onChange={reload} />
              </section>
            ))
          )}
        </>
      )}

      {!welcomeGone && (
        <Link to="/welcome" className={styles.welcome}>
          <span className={styles.welcomeMark} aria-hidden="true">
            ✉
          </span>
          <span>
            <span className={styles.welcomeTitle}>첫 장 · 소록이가 보낸 편지</span>
            <span className={styles.welcomeSub}>다시 읽어 보기</span>
          </span>
        </Link>
      )}
    </main>
  );
}
