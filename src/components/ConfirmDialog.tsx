import Overlay from "./Overlay";
import ui from "../styles/ui.module.css";
import styles from "./ConfirmDialog.module.css";

interface Props {
  title: string;
  description?: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** 지우기처럼 되돌릴 수 없는 일이면 붉은 버튼 (기본) */
  danger?: boolean;
}

export default function ConfirmDialog({ title, description, confirmLabel, onConfirm, onCancel, danger = true }: Props) {
  return (
    <Overlay variant="dialog" title={title} description={description} onClose={onCancel}>
      <div className={styles.actions}>
        <button type="button" className={ui.buttonSoft} onClick={onCancel}>
          취소
        </button>
        <button type="button" className={danger ? `${ui.button} ${styles.danger}` : ui.button} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </Overlay>
  );
}
