import { useRef, useState, type ReactNode, type TouchEvent } from "react";
import { useNavigate } from "react-router-dom";
import Snowfall from "../components/Snowfall";
import { getWord } from "../lib/data";
import { isWeb } from "../lib/env";
import { RefineDemo, WordDemo, WriteDemo } from "./StartDemos";
import { QUIZ_LENGTH } from "../lib/quiz";
import { isStarted, markStarted } from "../lib/storage";
import ui from "../styles/ui.module.css";
import styles from "./Start.module.css";

const sorok = getWord("soroksorok");

/** 제목 속 '소록소록' 옆 작은 물음표. 누르면 뜻이 말풍선으로 열린다 */
function SorokWord() {
  const [open, setOpen] = useState(false);
  return (
    <span className={styles.sorok}>
      소록소록
      <button
        type="button"
        className={styles.q}
        aria-expanded={open}
        aria-label="소록소록 뜻 보기"
        onClick={() => setOpen(!open)}
      >
        ?
      </button>
      {open && (
        <span className={styles.bubble} role="note">
          <strong>소록소록</strong> {sorok?.meaning ?? "비나 눈 따위가 보슬보슬 조용히 내리는 모양."}
        </span>
      )}
    </span>
  );
}

interface Step {
  title: ReactNode;
  lead: ReactNode;
  demo: ReactNode;
}

const STEPS: Step[] = [
  {
    title: (
      <>
        하루에 한 단어,
        <br />
        <SorokWord /> 내려와요
      </>
    ),
    lead: "예쁘지만 잘 쓰지 않던 우리말을 매일 하나씩 만나요.",
    demo: <WordDemo />,
  },
  {
    title: (
      <>
        형식 없이,
        <br />
        마음 가는 대로 써요
      </>
    ),
    lead: "메모로 짧게, 일기로 하루를, 편지로 누군가에게. 시가 되어도 좋아요.",
    demo: <WriteDemo />,
  },
  {
    title: (
      <>
        뭉뚱그린 마음을
        <br />더 꼭 맞는 말로
      </>
    ),
    lead: "'편했다', '짜증 났다' 같은 말을 찾아 더 꼭 맞는 낱말을 골라 줘요.",
    demo: <RefineDemo />,
  },
];

/** 처음 들어왔을 때만 보이는 안내. 마지막에 어휘력 테스트를 할지 고른다 */
export default function Start() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  // 넘긴 방향: 다음 장은 오른쪽에서, 이전 장은 왼쪽에서 들어온다
  const [dir, setDir] = useState<"next" | "back" | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const last = step === STEPS.length;
  // 웹 홈의 '사용법 다시 보기'로 들어왔는지. 이미 쓰던 사람이라 '시작하기' 대신 홈으로 돌려보낸다
  const [replay] = useState(() => isWeb() && isStarted());

  const go = (to: number) => {
    if (to < 0 || to > STEPS.length || to === step) return;
    setDir(to > step ? "next" : "back");
    setStep(to);
  };

  // 옆으로 밀어서 장 넘기기. 세로로 움직인 건 스크롤로 보고 넘기지 않는다
  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: TouchEvent) => {
    const s = touch.current;
    touch.current = null;
    if (!s) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    go(dx < 0 ? step + 1 : step - 1);
  };

  // 웹에서는 마우스로 밀 수 없으니 이전 버튼을 둔다
  const backButton = isWeb() && step > 0 && (
    <button type="button" className={ui.buttonGhost} onClick={() => go(step - 1)}>
      이전
    </button>
  );

  const startApp = () => {
    if (replay) return navigate("/", { replace: true });
    markStarted();
    navigate("/", { replace: true, state: { letterPopup: true } });
  };
  const startQuiz = () => {
    markStarted();
    navigate("/quiz", { replace: true });
  };

  return (
    <main className={`${ui.pageNoTab} ${styles.page} ${last ? "" : styles.split}`} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <Snowfall />
      <div className={styles.dots} aria-hidden="true">
        {[...STEPS, null].map((_, i) => (
          <span key={i} className={i === step ? styles.dotOn : styles.dot} />
        ))}
      </div>

      {last ? (
        <section key="quiz" className={`${styles.wrap} ${dir ? styles[dir] : ""}`}>
          <h1 className={styles.title}>
            나의 어휘는
            <br />
            얼마나 쌓여 있을까?
          </h1>
          <p className={styles.lead}>
            시작하기 전에 재미 삼아 가볍게 알아볼 수 있어요.
            <br />
            단어를 보고 알맞은 뜻을 고르면 돼요.
          </p>
          <p className={styles.meta}>{QUIZ_LENGTH}문제 · 1분 정도</p>
        </section>
      ) : (
        <section key={step} className={`${styles.wrap} ${dir ? styles[dir] : ""}`}>
          <h1 className={styles.title}>{STEPS[step].title}</h1>
          <p className={styles.lead}>{STEPS[step].lead}</p>
          <div className={styles.demo}>{STEPS[step].demo}</div>
        </section>
      )}

      <div className={styles.actions}>
        {last ? (
          <>
            <button type="button" className={ui.button} onClick={startQuiz}>
              어휘력 테스트 해 보기
            </button>
            <div className={styles.sub}>
              {backButton}
              <button type="button" className={ui.buttonGhost} onClick={startApp}>
                {replay ? "홈으로 돌아가기" : "테스트 없이 시작하기"}
              </button>
            </div>
          </>
        ) : (
          <>
            <button type="button" className={ui.button} onClick={() => go(step + 1)}>
              다음
            </button>
            <div className={styles.sub}>
              {backButton}
              <button type="button" className={ui.buttonGhost} onClick={replay ? startApp : () => go(STEPS.length)}>
                {replay ? "그만 보기" : "건너뛰기"}
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
