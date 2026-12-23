import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import CategoryFilter, { type FilterOption } from "../components/CategoryFilter";
import KeepButton from "../components/KeepButton";
import Overlay from "../components/Overlay";
import UsedMark from "../components/UsedMark";
import { WORDS } from "../lib/data";
import { isWeb } from "../lib/env";
import { keptWordIds, loadWordUsage } from "../lib/storage";
import { EMOTIONS, emotionLabel, type Emotion } from "../lib/types";
import ui from "../styles/ui.module.css";
import styles from "./Dictionary.module.css";

const ALL = "all";
type Only = "none" | "used" | "kept";

const POS = ["명사", "형용사", "동사", "부사"] as const;

const SEGMENTS: { id: Only; label: string }[] = [
  { id: "none", label: "모든 낱말" },
  { id: "kept", label: "간직한 낱말" },
  { id: "used", label: "써 본 낱말" },
];

/** 마음사전: 모으지 않아도 모든 낱말을 둘러보고, 마음에 드는 낱말은 간직해 둔다 */
export default function Dictionary() {
  const [category, setCategory] = useState(ALL);
  const [pos, setPos] = useState<string>(ALL);
  const [query, setQuery] = useState("");
  const [only, setOnly] = useState<Only>("none");
  const [sheet, setSheet] = useState(false);
  const [kept, setKept] = useState(() => new Set(keptWordIds()));
  const usage = useMemo(loadWordUsage, []);

  const options: FilterOption[] = useMemo(
    () => [{ id: ALL, label: "전체" }, ...EMOTIONS.map((e) => ({ id: e.id, label: e.label }))],
    [],
  );
  const posOptions: FilterOption[] = useMemo(
    () => [{ id: ALL, label: "모든 품사" }, ...POS.map((p) => ({ id: p, label: p }))],
    [],
  );

  const picked = Number(category !== ALL) + Number(pos !== ALL);
  const q = query.trim();
  const visible = WORDS.filter(
    (w) =>
      (category === ALL || w.emotion === category) &&
      (pos === ALL || w.pos === pos) &&
      (only !== "used" || usage.has(w.id)) &&
      (only !== "kept" || kept.has(w.id)) &&
      (!q || w.word.includes(q) || w.meaning.includes(q)),
  ).sort((a, b) => a.word.localeCompare(b.word, "ko"));

  return (
    <main className={ui.page}>
      <h1 className={ui.title}>마음사전</h1>
      <p className={ui.lead}>
        {WORDS.length}개의 낱말 가운데 {usage.size}개를 글에 써 봤고, {kept.size}개를 간직했어요.
      </p>

      {/* 찾기 · 거르기 · 보기는 목록을 내려도 위에 붙어 따라온다 */}
      <div className={styles.bar}>
        <div className={styles.searchRow}>
          <label className={styles.search}>
            <span className="visually-hidden">낱말이나 뜻으로 찾기</span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
            <input
              type="search"
              value={query}
              placeholder="낱말이나 뜻으로 찾기"
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <button
            type="button"
            className={`${styles.filterButton} ${picked > 0 ? styles.filterOn : ""}`}
            aria-label={picked > 0 ? `거르기, ${picked}개 고름` : "거르기"}
            onClick={() => setSheet(true)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
              <circle cx="16" cy="7" r="2" />
              <circle cx="10" cy="17" r="2" />
            </svg>
            거르기
          </button>
        </div>

        <div className={styles.tabs} role="radiogroup" aria-label="보기">
          {SEGMENTS.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={only === s.id}
              className={`${styles.tab} ${only === s.id ? styles.tabOn : ""}`}
              onClick={() => setOnly(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>

        {picked > 0 && (
          <div className={styles.picked}>
            {category !== ALL && (
              <button
                type="button"
                className={styles.pickedTag}
                onClick={() => setCategory(ALL)}
                aria-label={`${emotionLabel(category as Emotion)} 빼기`}
              >
                {emotionLabel(category as Emotion)} <span aria-hidden="true">×</span>
              </button>
            )}
            {pos !== ALL && (
              <button type="button" className={styles.pickedTag} onClick={() => setPos(ALL)} aria-label={`${pos} 빼기`}>
                {pos} <span aria-hidden="true">×</span>
              </button>
            )}
          </div>
        )}
      </div>

      {sheet && (
        <Overlay variant="sheet" title="낱말 거르기" onClose={() => setSheet(false)}>
          <p className={styles.sheetLabel}>감정과 장면</p>
          <CategoryFilter wrap label="낱말 분류" options={options} value={category} onChange={setCategory} />
          <p className={styles.sheetLabel}>품사</p>
          <CategoryFilter wrap label="품사" options={posOptions} value={pos} onChange={setPos} />
          <div className={styles.sheetActions}>
            <button
              type="button"
              className={ui.buttonSoft}
              onClick={() => {
                setCategory(ALL);
                setPos(ALL);
              }}
            >
              처음으로
            </button>
            <button type="button" className={ui.button} onClick={() => setSheet(false)}>
              다 골랐어요
            </button>
          </div>
        </Overlay>
      )}

      {visible.length === 0 ? (
        <div className={ui.empty}>
          <strong>
            {only === "kept"
              ? "아직 간직한 낱말이 없어요"
              : only === "used"
                ? "아직 써 본 낱말이 없어요"
                : "찾는 낱말이 없어요"}
          </strong>
          {only === "kept"
            ? "마음에 드는 낱말 옆 책갈피를 눌러 간직해 보세요."
            : only === "used"
              ? "낱말을 글에 넣으면 여기에 표시돼요."
              : "다른 말로 찾아보세요."}
        </div>
      ) : (
        <ul className={styles.list}>
          {visible.map((w) => {
            const dates = usage.get(w.id);
            return (
              <li key={w.id} className={styles.row}>
                <Link to={`/word/${w.id}`} className={styles.item}>
                  <span className={styles.head}>
                    <span className={`${styles.word} ${kept.has(w.id) ? styles.kept : ""}`}>{w.word}</span>
                    <span className={styles.pos}>{w.pos}</span>
                    {dates && <UsedMark count={dates.length} />}
                  </span>
                  <span className={styles.meaning}>{w.meaning}</span>
                  <span className={styles.tags}>{emotionLabel(w.emotion)}</span>
                </Link>
                <KeepButton
                  word={w}
                  compact
                  onChange={(on) =>
                    setKept((s) => {
                      const next = new Set(s);
                      if (on) next.add(w.id);
                      else next.delete(w.id);
                      return next;
                    })
                  }
                />
              </li>
            );
          })}
        </ul>
      )}
      {isWeb() && <p className={styles.source}>낱말 풀이는 국립국어원 표준국어대사전을 바탕으로 했어요.</p>}
    </main>
  );
}
