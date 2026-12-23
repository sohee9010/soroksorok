import { useState } from "react";
import { isKept, toggleKept } from "../lib/storage";
import type { Word } from "../lib/types";
import styles from "./KeepButton.module.css";

interface Props {
  word: Word;
  /** 목록 안에서 쓰는 작은 모양 */
  compact?: boolean;
  onChange?: (kept: boolean) => void;
}

/** 책갈피 모양. 간직하면 먹색으로 채워진다 */
function Bookmark({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
      <path d="M7 4.5h10a1 1 0 0 1 1 1v14l-6-3.8-6 3.8v-14a1 1 0 0 1 1-1z" fill={on ? "currentColor" : "none"} />
    </svg>
  );
}

/** 마음에 드는 낱말을 간직해 둔다 (마음사전에서 모아 볼 수 있다) */
export default function KeepButton({ word, compact, onChange }: Props) {
  const [kept, setKept] = useState(() => isKept(word.id));
  return (
    <button
      type="button"
      aria-pressed={kept}
      aria-label={compact ? `${word.word} 간직하기` : undefined}
      className={`${compact ? styles.compact : styles.button} ${kept ? styles.on : ""}`}
      onClick={() => {
        const next = toggleKept(word.id);
        setKept(next);
        onChange?.(next);
      }}
    >
      <Bookmark on={kept} />
      {!compact && (kept ? "간직한 낱말" : "간직하기")}
    </button>
  );
}
