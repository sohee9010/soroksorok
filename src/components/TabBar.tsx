import { Link, NavLink } from "react-router-dom";
import { isWeb } from "../lib/env";
import styles from "./TabBar.module.css";

/** 단순한 채움 아이콘 세 개. 홈(집) · 마음사전(하트 책) · 기록(연필) */
const TABS = [
  {
    to: "/",
    label: "홈",
    icon: (
      <path d="M12 3.3 3.6 9.6a1.5 1.5 0 0 0-.6 1.2v8.7A1.5 1.5 0 0 0 4.5 21h5v-5.2a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V21h5a1.5 1.5 0 0 0 1.5-1.5v-8.7a1.5 1.5 0 0 0-.6-1.2z" />
    ),
  },
  {
    to: "/dictionary",
    label: "마음사전",
    icon: (
      <path d="M7 3h11.5A1.5 1.5 0 0 1 20 4.5v15a1.5 1.5 0 0 1-1.5 1.5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM6.6 17.1h13.4v1.2H6.6zM12.5 13.6s-3.3-1.9-3.3-4.1a1.75 1.75 0 0 1 3.3-.8 1.75 1.75 0 0 1 3.3.8c0 2.2-3.3 4.1-3.3 4.1z" />
    ),
  },
  {
    to: "/notes",
    label: "기록",
    icon: (
      <path d="M15.9 3.9a2 2 0 0 1 2.8 0l1.4 1.4a2 2 0 0 1 0 2.8l-1.5 1.5-4.2-4.2zM13.2 6.6l4.2 4.2-8.6 8.6-4.6 1.1a.6.6 0 0 1-.7-.7l1.1-4.6z" />
    ),
  },
];

/** 토스·휴대폰에서는 아래 탭, 넓은 웹에서는 위쪽 메뉴. wideOnly면 넓은 웹에서만 보인다 */
export default function TabBar({ wideOnly = false }: { wideOnly?: boolean }) {
  return (
    <nav className={wideOnly ? `${styles.bar} ${styles.wideOnly}` : styles.bar} aria-label="주요 메뉴">
      {isWeb() && (
        <Link to="/" className={styles.brand}>
          소록소록
        </Link>
      )}
      {TABS.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          end={t.to === "/"}
          className={({ isActive }) => (isActive ? `${styles.tab} ${styles.active}` : styles.tab)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
            {t.icon}
          </svg>
          <span>{t.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
