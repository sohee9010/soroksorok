import { useEffect, useMemo, useState, type ReactNode } from "react";
import { VAGUE_EXPRESSIONS, getVague, getWord } from "../lib/data";
import { applyReplacement, findVagueMatches, replacementFor } from "../lib/matcher";
import type { Word } from "../lib/types";
import styles from "./StartDemos.module.css";

/** 온보딩용 작은 화면. 토스에서는 폰 모양, 웹에서는 틀 없는 카드로 보인다(css의 .web). 안에서 직접 눌러 보며 기능을 익힌다 (진짜 기록은 남지 않는다) */
function Phone({ children, hint }: { children: ReactNode; hint: string }) {
  return (
    <figure className={styles.figure}>
      <div className={styles.phone}>
        <div className={styles.screen}>
          <div className={styles.status} aria-hidden="true">
            <span className={styles.island} />
          </div>
          <div className={styles.app}>{children}</div>
          <span className={styles.homeBar} aria-hidden="true" />
        </div>
      </div>
      <figcaption className={styles.hint}>{hint}</figcaption>
    </figure>
  );
}

function reducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/* 1. 오늘의 단어: 카드를 누르면 뜻이 펼쳐진다 */
export function WordDemo() {
  const w = getWord("yunseul");
  const [open, setOpen] = useState(false);
  return (
    <Phone hint={open ? "매일 이렇게 한 단어씩 만나요" : "카드를 눌러 보세요"}>
      <p className={styles.small}>오늘의 단어</p>
      <button
        type="button"
        className={`${styles.wordCard} ${open ? styles.wordOpen : ""}`}
        aria-expanded={open}
        aria-label={open ? `${w?.word ?? "윤슬"} 뜻 접기` : `${w?.word ?? "윤슬"} 뜻 보기`}
        onClick={() => setOpen(!open)}
      >
        <span className={styles.flake} aria-hidden="true" />
        <span className={styles.word}>{w?.word ?? "윤슬"}</span>
        <span className={styles.meaning}>{w?.meaning}</span>
        {!open && <span className={styles.tap} aria-hidden="true" />}
      </button>
      <span className={styles.fakeButton} aria-hidden="true">
        이 단어로 써 보기
      </span>
    </Phone>
  );
}

/* 2. 양식 고르기: 양식을 누르면 그 양식으로 글이 써진다 */
const SAMPLES = [
  { id: "free", label: "메모", text: "우산 챙기기.\n저녁엔 강가 산책." },
  { id: "diary", label: "일기", text: "강가에 앉아\n윤슬을 오래 바라봤다." },
  { id: "letter", label: "편지", text: "지원에게,\n오늘 강물이 참 반짝였어." },
  { id: "poem", label: "시", text: "물 위에 내려앉은\n작은 별들" },
] as const;

function useTyping(text: string): string {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (reducedMotion()) {
      setN(text.length);
      return;
    }
    setN(0);
    const t = window.setInterval(() => {
      setN((v) => {
        if (v >= text.length) {
          window.clearInterval(t);
          return v;
        }
        return v + 1;
      });
    }, 70);
    return () => window.clearInterval(t);
  }, [text]);
  return text.slice(0, n);
}

export function WriteDemo() {
  const [type, setType] = useState<(typeof SAMPLES)[number]["id"]>("diary");
  const sample = SAMPLES.find((s) => s.id === type)!;
  const typed = useTyping(sample.text);
  return (
    <Phone hint="양식을 바꿔 눌러 보세요">
      <div className={styles.types} role="radiogroup" aria-label="미리 보기 양식">
        {SAMPLES.map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={s.id === type}
            className={s.id === type ? `${styles.type} ${styles.typeOn}` : styles.type}
            onClick={() => setType(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>
      <div className={`${styles.paper} ${type === "poem" ? styles.paperPoem : ""}`} aria-label={sample.text}>
        <span aria-hidden="true">
          {typed}
          <span className={styles.caret} />
        </span>
      </div>
    </Phone>
  );
}

/* 3. 마음사전 이용하기: 실제 글쓰기 화면처럼, 칠해진 말을 누르면 아래에서 낱말 고르기 창이 올라온다 */
const REFINE_TEXT = "비 오는 오후,\n집이 참 편했다.";

export function RefineDemo() {
  const match = useMemo(() => findVagueMatches(REFINE_TEXT, VAGUE_EXPRESSIONS)[0], []);
  const options = useMemo(
    () => (getVague(match.expressionId)?.suggestions ?? []).map(getWord).filter((w): w is Word => Boolean(w)),
    [match],
  );
  const [stage, setStage] = useState<"idle" | "sheet" | "done">("idle");
  const [picked, setPicked] = useState<Word | null>(null);

  const result = picked ? applyReplacement(REFINE_TEXT, match, picked) : null;
  const before = REFINE_TEXT.slice(0, match.start);
  const after = REFINE_TEXT.slice(match.end);
  const hint =
    stage === "idle" ? "칠해진 말을 눌러 보세요" : stage === "sheet" ? "마음에 드는 낱말을 골라 보세요" : "내 글에서도 이렇게 바꿔 볼 수 있어요";

  return (
    <Phone hint={hint}>
      <p className={styles.small}>오늘의 일기</p>
      <div className={styles.sentence}>
        {result ? (
          <>
            {result.text.slice(0, match.start)}
            <span className={styles.swapped}>{result.text.slice(match.start, result.end)}</span>
            {result.text.slice(result.end)}
          </>
        ) : (
          <>
            {before}
            <button
              type="button"
              className={`${styles.vague} ${stage === "idle" ? styles.pulse : ""}`}
              aria-label={`${match.text} 바꿀 낱말 보기`}
              onClick={() => setStage("sheet")}
            >
              {match.text}
            </button>
            {after}
          </>
        )}
      </div>

      {stage === "sheet" && (
        <>
          <button type="button" className={styles.dim} aria-label="닫기" onClick={() => setStage("idle")} />
          <div className={styles.sheet} role="group" aria-label={`‘${match.text}’ 대신 이런 단어는 어때요?`}>
            <span className={styles.grabber} aria-hidden="true" />
            <p className={styles.sheetTitle}>‘{match.text}’ 대신 이런 단어는 어때요?</p>
            {options.map((w) => (
              <button
                key={w.id}
                type="button"
                className={styles.option}
                onClick={() => {
                  setPicked(w);
                  setStage("done");
                }}
              >
                <span className={styles.optionHead}>
                  <span className={styles.optionWord}>{w.word}</span>
                  <span className={styles.optionPreview}>→ {replacementFor(match, w)}…</span>
                </span>
                <span className={styles.optionMeaning}>{w.meaning}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {stage === "done" && picked && (
        <>
          <p className={styles.toast} role="status">
            ‘{picked.word}’(으)로 바꿨어요.
          </p>
          <button
            type="button"
            className={styles.again}
            onClick={() => {
              setPicked(null);
              setStage("idle");
            }}
          >
            처음부터 다시 보기
          </button>
        </>
      )}
    </Phone>
  );
}