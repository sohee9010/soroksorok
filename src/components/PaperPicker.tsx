import { PAPERS, type PaperId } from "../lib/types";
import styles from "./PaperPicker.module.css";

/** 종이 색 고르기. 색 동그라미 + 이름 */
export default function PaperPicker({ value, onChange }: { value: PaperId; onChange: (p: PaperId) => void }) {
  return (
    <div className={styles.row} role="radiogroup" aria-label="종이 색">
      {PAPERS.map((p) => {
        const on = p.id === value;
        return (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={on}
            className={`${styles.item} ${on ? styles.on : ""}`}
            onClick={() => onChange(p.id)}
          >
            <span className={styles.swatch} style={{ background: p.color }} aria-hidden="true">
              {on && "✓"}
            </span>
            {p.label}
          </button>
        );
      })}
    </div>
  );
}
