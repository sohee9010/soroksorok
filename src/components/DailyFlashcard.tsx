import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { isWeb } from "../lib/env";
import { keepTabInside } from "../lib/focus-trap";
import type { Word } from "../lib/types";
import styles from "./DailyFlashcard.module.css";

interface Props {
  word: Word;
  onClose: () => void;
}

/**
 * 하루 처음 들어왔을 때 날아오는 오늘의 단어 플래시카드.
 * 앞면은 낱말, 누르면 뒤집혀 뜻과 예문이 나온다. 닫기·바깥 누르기·뒤로 가기로 바로 닫힌다.
 */
export default function DailyFlashcard({ word, onClose }: Props) {
  const [flipped, setFlipped] = useState(false);
  const cardRef = useRef<HTMLButtonElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    cardRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
      if (isWeb()) keepTabInside(e, stageRef.current);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  return createPortal(
    <div className={styles.root}>
      <div className={styles.backdrop} onClick={onClose} aria-hidden="true" />
      <div ref={stageRef} className={styles.stage} role="dialog" aria-modal="true" aria-label="오늘의 단어">
        <button
          ref={cardRef}
          type="button"
          className={`${styles.card} ${flipped ? styles.flipped : ""}`}
          aria-label={flipped ? `${word.word} 앞면 보기` : `${word.word} 뜻 보기`}
          onClick={() => setFlipped(!flipped)}
        >
          <span className={styles.inner}>
            <span className={`${styles.face} ${styles.front}`} aria-hidden={flipped}>
              <span className={styles.eyebrow}>오늘의 단어</span>
              <span className={styles.word}>{word.word}</span>
              <span className={styles.pos}>{word.pos}</span>
              <span className={styles.tap}>눌러서 뜻 보기</span>
            </span>
            <span className={`${styles.face} ${styles.back}`} aria-hidden={!flipped}>
              <span className={styles.eyebrow}>{word.word}</span>
              <span className={styles.meaning}>{word.meaning}</span>
              <span className={styles.example}>“{word.example}”</span>
            </span>
          </span>
        </button>

        <div className={styles.actions}>
          <Link to={`/note/new?word=${word.id}`} className={styles.write} onClick={onClose}>
            바로 써 보기
          </Link>
          <button type="button" className={styles.close} onClick={onClose}>
            닫기
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
