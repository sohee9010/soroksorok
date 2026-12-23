import styles from "./CategoryFilter.module.css";

export interface FilterOption {
  id: string;
  label: string;
  count?: number;
}

interface Props {
  options: FilterOption[];
  value: string;
  onChange: (id: string) => void;
  label: string;
  /** 가로로 넘기지 않고 여러 줄로 감싼다 (시트 안에서) */
  wrap?: boolean;
}

/** 가로로 넘겨 보는 분류 칩. 선택은 채운 색으로 알린다 */
export default function CategoryFilter({ options, value, onChange, label, wrap }: Props) {
  return (
    <div className={wrap ? styles.wrap : styles.row} role="group" aria-label={label}>
      {options.map((o) => {
        const selected = value === o.id;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={selected}
            className={`${styles.chip} ${selected ? styles.selected : ""}`}
            onClick={() => onChange(o.id)}
          >
            {o.label}
            {o.count !== undefined && <span className={styles.count}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
