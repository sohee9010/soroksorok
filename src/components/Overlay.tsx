import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { isWeb } from "../lib/env";
import { keepTabInside } from "../lib/focus-trap";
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
      if (isWeb()) keepTabInside(e, panelRef.current);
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
        {/* 웹: 창 오른쪽 위 닫기. 열 때 초점은 첫 버튼(내용)에 두려고 맨 뒤에 놓는다 */}
        {variant === "sheet" && isWeb() && (
          <button type="button" className={styles.close} aria-label="창 닫기" onClick={onClose}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}
