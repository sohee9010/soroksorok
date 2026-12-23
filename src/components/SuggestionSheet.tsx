import Overlay from "./Overlay";
import { getWord } from "../lib/data";
import { replacementFor, type VagueMatch } from "../lib/matcher";
import type { VagueExpression, Word } from "../lib/types";
import ui from "../styles/ui.module.css";
import styles from "./SuggestionSheet.module.css";

interface Props {
  match: VagueMatch;
  expression: VagueExpression;
  onPick: (word: Word) => void;
  onClose: () => void;
}

export default function SuggestionSheet({ match, expression, onPick, onClose }: Props) {
  const words = expression.suggestions.map(getWord).filter((w): w is Word => Boolean(w));
  return (
    <Overlay
      variant="sheet"
      title={`‘${match.text}’ 대신 이런 단어는 어때요?`}
      description="마음에 더 가까운 단어를 골라 보세요. 고르면 문장에 넣어 드려요."
      onClose={onClose}
    >
      <ul className={styles.list}>
        {words.map((w) => (
          <li key={w.id}>
            <button type="button" className={styles.option} onClick={() => onPick(w)}>
              <span className={styles.head}>
                <span className={styles.word}>{w.word}</span>
                <span className={styles.preview} aria-label={`문장에는 ${replacementFor(match, w)}(으)로 들어가요`}>
                  → {replacementFor(match, w)}…
                </span>
              </span>
              <span className={styles.meaning}>{w.meaning}</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className={ui.buttonGhost} onClick={onClose}>
        그대로 둘게요
      </button>
    </Overlay>
  );
}
