import { useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import KeepButton from "../components/KeepButton";
import UsedMark from "../components/UsedMark";
import WordCard from "../components/WordCard";
import { getWord } from "../lib/data";
import { formatDate } from "../lib/date";
import { isKept, loadWordUsage } from "../lib/storage";
import { noteTypeLabel } from "../lib/types";
import ui from "../styles/ui.module.css";
import styles from "./WordDetail.module.css";

export default function WordDetail() {
  const { id } = useParams();
  const word = getWord(id);
  const notes = useMemo(() => (id ? loadWordUsage().get(id) ?? [] : []), [id]);
  const [kept, setKept] = useState(() => (id ? isKept(id) : false));

  if (!word) return <Navigate to="/dictionary" replace />;

  return (
    <main className={`${ui.page} ${styles.detail}`}>
      <WordCard word={word} kept={kept}>
        {notes.length > 0 && (
          <div className={styles.status}>
            <UsedMark count={notes.length} />
          </div>
        )}
      </WordCard>

      <div className={styles.actions}>
        <Link to={`/note/new?type=free&word=${word.id}`} className={ui.button}>
          이 낱말로 써 보기
        </Link>
        <KeepButton word={word} onChange={setKept} />
      </div>

      <h2 className={ui.sectionTitle}>이 낱말을 쓴 기록</h2>
      {notes.length === 0 ? (
        <div className={ui.empty}>
          <strong>아직 이 낱말을 쓴 기록이 없어요</strong>
          일기나 편지, 시에 ‘{word.word}’를 한 번 넣어 보세요.
        </div>
      ) : (
        <ul className={styles.dates}>
          {notes.map((n) => (
            <li key={n.id}>
              <Link to={`/note/${n.id}`} className={styles.dateLink}>
                <span>
                  <span className={styles.type}>{noteTypeLabel(n.type)}</span>
                  {n.title.trim() || formatDate(n.date)}
                </span>
                <span aria-hidden="true">›</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
