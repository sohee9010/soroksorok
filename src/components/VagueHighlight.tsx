import type { ReactNode } from "react";
import type { VagueMatch } from "../lib/matcher";
import styles from "./VagueHighlight.module.css";

interface Props {
  text: string;
  matches: VagueMatch[];
  onSelect: (m: VagueMatch) => void;
  className?: string;
}

/** 일기 본문에서 뭉뚱그린 표현을 버터색으로 칠하고, 누를 수 있게 보여 준다 */
export default function VagueHighlight({ text, matches, onSelect, className }: Props) {
  const parts: ReactNode[] = [];
  let cursor = 0;
  matches.forEach((m, i) => {
    if (m.start > cursor) parts.push(text.slice(cursor, m.start));
    parts.push(
      <button
        key={`${m.start}-${i}`}
        type="button"
        className={styles.vague}
        onClick={() => onSelect(m)}
        aria-label={`${m.text}, 더 정확한 단어 보기`}
      >
        {m.text}
      </button>,
    );
    cursor = m.end;
  });
  if (cursor < text.length) parts.push(text.slice(cursor));

  return <div className={className}>{parts}</div>;
}
