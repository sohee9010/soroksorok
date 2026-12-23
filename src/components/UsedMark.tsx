import styles from "./UsedMark.module.css";

/** 일기에 써 본 단어 표시. 색만으로 구분하지 않도록 기호와 글자를 함께 쓴다 */
export default function UsedMark({ count }: { count?: number }) {
  return (
    <span className={styles.mark}>
      <span aria-hidden="true">✓</span>
      써 봤어요{count && count > 1 ? ` · ${count}번` : ""}
    </span>
  );
}
