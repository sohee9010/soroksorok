import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import styles from "./Overlay.module.css";

interface Props {
  title: string;
  description?: ReactNode;
  variant: "sheet" | "dialog";
  onClose: () => void;
  children: ReactNode;
}

/**
 * 바텀시트·확인창 공통 틀. 사용자가 무언가를 눌렀을 때만 열도록 호출하는 쪽에서 관리한다.
 */
export default function Overlay({ title, description, variant, onClose, children }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.querySelector<HTMLElement>("button")?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <div className={styles.root}>
      <div className={styles.backdrop} onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={variant === "sheet" ? styles.sheet : styles.dialog}
      >
        {variant === "sheet" && <div className={styles.handle} aria-hidden="true" />}
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        {description && <div className={styles.description}>{description}</div>}
        {children}
      </div>
    </div>,
    document.body,
  );
}
