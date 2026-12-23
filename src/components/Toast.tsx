import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import styles from "./Toast.module.css";

interface Props {
  message: string;
  action?: { label: string; onClick: () => void };
  onClose: () => void;
  ms?: number;
}

/** 화면 아래 잠깐 뜨는 안내 */
export default function Toast({ message, action, onClose, ms }: Props) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const hasAction = Boolean(action);
  useEffect(() => {
    const t = window.setTimeout(() => closeRef.current(), ms ?? (hasAction ? 6000 : 3000));
    return () => window.clearTimeout(t);
  }, [message, hasAction, ms]);

  return createPortal(
    <div className={styles.toast} role="status">
      <span>{message}</span>
      {action && (
        <button type="button" className={styles.button} onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>,
    document.body,
  );
}
