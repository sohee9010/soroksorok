import { useState } from "react";
import { version } from "../../package.json";
import { copyText } from "../lib/clipboard";
import { WORDS } from "../lib/data";
import { clearAllData } from "../lib/storage";
import ConfirmDialog from "./ConfirmDialog";
import styles from "./AppInfo.module.css";

/** 홈 맨 아래 접혀 있는 앱 정보: 버전, 낱말 수, 저장 위치, 낱말 출처, 데이터 지우기 */
const CONTACT = "1545thgml@naver.com";

export default function AppInfo() {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState<boolean | null>(null);

  return (
    <section className={styles.wrap} aria-label="앱 정보">
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls="app-info-panel"
        onClick={() => setOpen(!open)}
      >
        앱 정보
        <svg className={`${styles.chevron} ${open ? styles.chevronOpen : ""}`} viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2.5 4.5 6 8l3.5-3.5" />
        </svg>
      </button>

      {open && (
        <div id="app-info-panel" className={styles.panel}>
          <p className={styles.line}>
            버전 {version}
            <span className={styles.dot} aria-hidden="true">·</span>
            마음사전 낱말 {WORDS.length}개
          </p>
          <p className={styles.line}>모든 기록은 이 기기에만 담기고, 어디로도 보내지 않아요.</p>
          <p className={styles.line}>낱말 풀이는 국립국어원 표준국어대사전을 바탕으로 했어요.</p>
          <p className={styles.line}>
            문의 <span className={styles.mail}>{CONTACT}</span>
            <button
              type="button"
              className={styles.copy}
              aria-label="문의 이메일 주소 복사하기"
              onClick={async () => setCopied(await copyText(CONTACT))}
            >
              {copied ? "복사했어요" : "복사"}
            </button>
          </p>
          {copied === false && (
            <p className={styles.line} role="status">
              복사하지 못했어요. 주소를 길게 눌러 복사해 주세요.
            </p>
          )}
          <button type="button" className={styles.reset} onClick={() => setConfirm(true)}>
            데이터 지우기
          </button>
        </div>
      )}

      {confirm && (
        <ConfirmDialog
          title="모든 데이터를 지울까요?"
          description="기록, 간직한 낱말, 어휘력 결과가 모두 지워지고 처음 화면으로 돌아가요. 지운 데이터는 되돌릴 수 없어요."
          confirmLabel="모두 지우기"
          onConfirm={async () => {
            setConfirm(false);
            await clearAllData();
            // 처음 들어온 것처럼 안내 화면부터 다시 시작
            window.location.hash = "#/";
            window.location.reload();
          }}
          onCancel={() => setConfirm(false)}
        />
      )}
    </section>
  );
}
