import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Snowfall from "../components/Snowfall";
import SuggestionSheet from "../components/SuggestionSheet";
import WordSheet from "../components/WordSheet";
import { VAGUE_EXPRESSIONS, getVague, getWord } from "../lib/data";
import { applyReplacement, findVagueMatches, findWordOccurrences, type VagueMatch } from "../lib/matcher";
import { dismissWelcome, markWelcomeRead } from "../lib/storage";
import type { Word } from "../lib/types";
import {
  WELCOME_BODY,
  WELCOME_SIGN,
  WELCOME_TITLE,
  WELCOME_VAGUE_TEXT,
  WELCOME_WORD_IDS,
} from "../data/welcome";
import ui from "../styles/ui.module.css";
import vagueStyles from "../components/VagueHighlight.module.css";
import styles from "./Welcome.module.css";

const DEMO_WORDS = WELCOME_WORD_IDS.map(getWord).filter((w): w is Word => Boolean(w));

type Piece =
  | { kind: "text"; text: string }
  | { kind: "word"; text: string; word: Word }
  | { kind: "vague"; text: string; match: VagueMatch };

/** 문단 하나를 글자 / 사전 단어 / 뭉뚱그린 말 조각으로 나눈다 */
function splitParagraph(text: string): Piece[] {
  const marks: { start: number; end: number; piece: Piece }[] = [];
  for (const m of findVagueMatches(text, VAGUE_EXPRESSIONS)) {
    if (m.text === WELCOME_VAGUE_TEXT) {
      marks.push({ start: m.start, end: m.end, piece: { kind: "vague", text: m.text, match: m } });
    }
  }
  for (const w of DEMO_WORDS) {
    for (const [s, e] of findWordOccurrences(text, w)) {
      marks.push({ start: s, end: e, piece: { kind: "word", text: text.slice(s, e), word: w } });
    }
  }
  marks.sort((a, b) => a.start - b.start);

  const pieces: Piece[] = [];
  let cursor = 0;
  for (const m of marks) {
    if (m.start < cursor) continue; // 겹치면 앞의 것만
    if (m.start > cursor) pieces.push({ kind: "text", text: text.slice(cursor, m.start) });
    pieces.push(m.piece);
    cursor = m.end;
  }
  if (cursor < text.length) pieces.push({ kind: "text", text: text.slice(cursor) });
  return pieces;
}

export default function Welcome() {
  const [paragraphs, setParagraphs] = useState(() => WELCOME_BODY.split("\n\n"));
  const [openWord, setOpenWord] = useState<Word | null>(null);
  const [active, setActive] = useState<{ index: number; match: VagueMatch } | null>(null);
  const [changed, setChanged] = useState<string | null>(null);

  useEffect(() => {
    markWelcomeRead();
  }, []);

  const navigate = useNavigate();
  const location = useLocation();
  // 홈이나 기록에서 열었으면 그 화면으로 돌아가고, 바로 열렸으면 홈으로
  const leave = () => {
    if (location.key !== "default") navigate(-1);
    else navigate("/", { replace: true });
  };
  /** 다 읽었으면 기록에서 지운다 */
  const done = () => {
    dismissWelcome();
    leave();
  };
  /** 남겨 두면 기록에서 언제든 다시 읽을 수 있다 */
  const keep = () => {
    markWelcomeRead();
    leave();
  };

  const pieces = useMemo(() => paragraphs.map(splitParagraph), [paragraphs]);

  const handlePick = (w: Word) => {
    if (!active) return;
    const { index, match } = active;
    const result = applyReplacement(paragraphs[index], match, w);
    setParagraphs((ps) => ps.map((p, i) => (i === index ? result.text : p)));
    setActive(null);
    setChanged(w.word);
  };

  const render = (piece: Piece, index: number, key: number): ReactNode => {
    if (piece.kind === "text") return piece.text;
    if (piece.kind === "word") {
      return (
        <button
          key={key}
          type="button"
          className={styles.word}
          onClick={() => setOpenWord(piece.word)}
          aria-label={`${piece.text}, 뜻 보기`}
        >
          {piece.text}
        </button>
      );
    }
    return (
      <button
        key={key}
        type="button"
        className={vagueStyles.vague}
        onClick={() => setActive({ index, match: piece.match })}
        aria-label={`${piece.text}, 더 정확한 단어 보기`}
      >
        {piece.text}
      </button>
    );
  };

  const expression = active ? getVague(active.match.expressionId) : undefined;

  return (
    <main className={ui.pageNoTab}>
      <Snowfall />
      <article className={styles.letter}>
        <p className={styles.eyebrow}>
          <span aria-hidden="true">✉ </span>소록이가 보낸 편지
        </p>
        <h1 className={styles.title}>{WELCOME_TITLE}</h1>
        {pieces.map((ps, i) => (
          <p key={i} className={styles.paragraph}>
            {ps.map((p, k) => render(p, i, k))}
          </p>
        ))}
        <p className={styles.sign}>{WELCOME_SIGN}</p>
      </article>

      {changed && (
        <p className={styles.changed} role="status">
          <span aria-hidden="true">✓ </span>‘{changed}’(으)로 바뀌었죠? 글을 쓸 때도 이렇게 바꿀 수 있어요.
        </p>
      )}

      <div className={styles.actions}>
        <div className={styles.choice}>
          <button type="button" className={ui.buttonSoft} onClick={keep}>
            편지 남겨두기
          </button>
          <button type="button" className={ui.button} onClick={done}>
            편지를 다 읽었어요
          </button>
        </div>
        <p className={styles.doneHint}>남겨 두면 기록에서 다시 읽을 수 있고, 다 읽으면 사라져요.</p>
      </div>

      {openWord && <WordSheet word={openWord} onClose={() => setOpenWord(null)} />}
      {active && expression && (
        <SuggestionSheet
          match={active.match}
          expression={expression}
          onPick={handlePick}
          onClose={() => setActive(null)}
        />
      )}
    </main>
  );
}
