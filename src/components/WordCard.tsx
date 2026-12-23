import type { ReactNode } from "react";
import { emotionLabel, type Word } from "../lib/types";
import styles from "./WordCard.module.css";

interface Props {
  word: Word;
  /** 눈송이처럼 위에서 천천히 내려와 놓이는 애니메이션 */
  falling?: boolean;
  eyebrow?: string;
  /** 간직한 낱말이면 형광펜처럼 칠한다 */
  kept?: boolean;
  children?: ReactNode;
}

export default function WordCard({ word, falling, eyebrow, kept, children }: Props) {
  const tags = [emotionLabel(word.emotion)].filter(Boolean);
  return (
    <article className={`${styles.card} ${falling ? styles.falling : ""}`}>
      <div className={styles.top}>
        {eyebrow && <span className={styles.eyebrow}>{eyebrow}</span>}
        {tags.length > 0 && <span className={styles.tags}>{tags.join(" · ")}</span>}
      </div>
      <h2 className={styles.word}>
        <span className={kept ? styles.kept : undefined}>{word.word}</span>
      </h2>
      <p className={styles.pos}>{word.pos}</p>
      <p className={styles.meaning}>{word.meaning}</p>
      <p className={styles.example}>
        <span className="visually-hidden">예문: </span>“{word.example}”
      </p>
      {children}
    </article>
  );
}
