import { Link } from "react-router-dom";
import Overlay from "./Overlay";
import type { Word } from "../lib/types";
import ui from "../styles/ui.module.css";
import styles from "./WordSheet.module.css";

/** 단어를 눌렀을 때 뜻을 보여 주는 바텀시트 */
export default function WordSheet({ word, onClose }: { word: Word; onClose: () => void }) {
  return (
    <Overlay variant="sheet" title={word.word} description={word.pos} onClose={onClose}>
      <p className={styles.meaning}>{word.meaning}</p>
      <p className={styles.example}>“{word.example}”</p>
      <div className={styles.actions}>
        <Link to={`/word/${word.id}`} className={ui.buttonSoft}>
          사전에서 자세히 보기
        </Link>
        <button type="button" className={ui.buttonGhost} onClick={onClose}>
          닫기
        </button>
      </div>
    </Overlay>
  );
}
