import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { buildQuiz, shortMeaning, tierFor } from "../lib/quiz";
import ConfirmDialog from "../components/ConfirmDialog";
import Toast from "../components/Toast";
import { sendQuizResult } from "../lib/share";
import { isStarted, isWelcomeRead, markStarted, saveQuizResult } from "../lib/storage";
import ui from "../styles/ui.module.css";
import styles from "./Quiz.module.css";

const LEVEL_LABEL = { 1: "쉬움", 2: "보통", 3: "어려움" } as const;
const DONT_KNOW = -1;

export default function Quiz() {
  const navigate = useNavigate();
  const location = useLocation();
  const [questions, setQuestions] = useState(() => buildQuiz());
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [chosen, setChosen] = useState<number | null>(null);
  const [askQuit, setAskQuit] = useState(false);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const done = answers.length === questions.length;
  const score = answers.filter((a, i) => a === questions[i].answer).length;

  const choose = (i: number) => {
    if (chosen !== null) return;
    setChosen(i);
  };

  const next = () => {
    if (chosen === null) return;
    const nextAnswers = [...answers, chosen];
    setAnswers(nextAnswers);
    setChosen(null);
    if (nextAnswers.length === questions.length) {
      const s = nextAnswers.filter((a, i) => a === questions[i].answer).length;
      saveQuizResult(s, questions.length);
      markStarted();
    } else {
      setIndex(index + 1);
    }
  };

  const restart = () => {
    setQuestions(buildQuiz());
    setIndex(0);
    setAnswers([]);
    setChosen(null);
  };

  const shareResult = async () => {
    setSending(true);
    const r = await sendQuizResult(tierFor(score).name, score, questions.length);
    setSending(false);
    if (r === "copied") setToast("결과를 복사했어요. 붙여 넣어 보내 보세요.");
    else if (r === "failed") setToast("보내지 못했어요.");
  };

  const finish = () => {
    navigate("/", { replace: true, state: { letterPopup: !isWelcomeRead() } });
  };

  /** 테스트 도중 나가기. 처음 안내에서 왔다면 앱을 시작하고 홈으로, 아니면 온 곳으로 */
  const quit = () => {
    if (!isStarted()) {
      markStarted();
      finish();
    } else if (location.key !== "default") navigate(-1);
    else navigate("/", { replace: true }); // 공유 링크로 바로 들어와서 돌아갈 곳이 없을 때
  };
  const askToQuit = () => (answers.length > 0 || chosen !== null ? setAskQuit(true) : quit());

  if (done) {
    const tier = tierFor(score);
    return (
      <main className={ui.pageNoTab}>
        <section className={styles.result} aria-label="테스트 결과">
          <p className={styles.eyebrow}>나의 어휘력</p>
          <h1 className={styles.tier}>{tier.name}</h1>
          <p className={styles.score}>
            {questions.length}문제 중 <strong>{score}</strong>문제를 맞혔어요
          </p>
          <p className={styles.tierDesc}>{tier.description}</p>
          <button type="button" className={`${ui.buttonSoft} ${styles.share}`} disabled={sending} onClick={shareResult}>
            친구에게 결과 보내기
          </button>
        </section>

        <h2 className={ui.sectionTitle}>오늘 만난 단어</h2>
        <ul className={styles.review}>
          {questions.map((q, i) => {
            const right = answers[i] === q.answer;
            return (
              <li key={q.word.id}>
                <Link to={`/word/${q.word.id}`} className={styles.reviewItem}>
                  <span className={right ? styles.right : styles.wrong}>
                    <span aria-hidden="true">{right ? "✓" : "✗"}</span>
                    <span className="visually-hidden">{right ? "맞힘" : "틀림"}</span>
                  </span>
                  <span>
                    <span className={styles.reviewWord}>{q.word.word}</span>
                    <span className={styles.reviewMeaning}>{shortMeaning(q.word)}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        <div className={styles.actions}>
          <button type="button" className={ui.button} onClick={finish}>
            소록소록 시작하기
          </button>
          <button type="button" className={ui.buttonGhost} onClick={restart}>
            다시 해 보기
          </button>
        </div>
        {toast && <Toast message={toast} onClose={() => setToast(null)} />}
      </main>
    );
  }

  const q = questions[index];
  const answered = chosen !== null;
  const correct = chosen === q.answer;

  return (
    <main className={ui.pageNoTab}>
      <div className={styles.progress} aria-hidden="true">
        <div className={styles.bar} style={{ width: `${(index / questions.length) * 100}%` }} />
      </div>
      <div className={styles.top}>
        <p className={styles.count}>
          {index + 1} / {questions.length}
          <span className={styles.level}>{LEVEL_LABEL[q.level]}</span>
        </p>
        <button type="button" className={styles.quit} onClick={askToQuit}>
          그만할게요
        </button>
      </div>

      <h1 className={styles.question}>
        <span className={styles.word}>{q.word.word}</span>
        <span className={styles.ask}>의 뜻으로 알맞은 것은?</span>
      </h1>

      <ul className={styles.options} role="list">
        {q.options.map((o, i) => {
          const state = !answered ? "" : i === q.answer ? styles.optRight : i === chosen ? styles.optWrong : styles.optDim;
          return (
            <li key={i}>
              <button
                type="button"
                className={`${styles.option} ${state}`}
                onClick={() => choose(i)}
                aria-disabled={answered}
              >
                {answered && i === q.answer && <span aria-hidden="true">✓ </span>}
                {answered && i === chosen && i !== q.answer && <span aria-hidden="true">✗ </span>}
                {o}
              </button>
            </li>
          );
        })}
      </ul>
      {!answered && (
        <button type="button" className={styles.dontKnow} onClick={() => choose(DONT_KNOW)}>
          잘 모르겠어요
        </button>
      )}

      {answered && (
        <div className={styles.feedback} role="status">
          <p className={styles.feedbackTitle}>{correct ? "✓ 맞았어요!" : "이 단어는 이런 뜻이에요"}</p>
          <p className={styles.example}>“{q.word.example}”</p>
          <button type="button" className={ui.button} onClick={next}>
            {index + 1 === questions.length ? "결과 보기" : "다음 단어"}
          </button>
        </div>
      )}

      {askQuit && (
        <ConfirmDialog
          title="테스트를 그만할까요?"
          description="지금까지 고른 답은 남지 않아요. 언제든 홈에서 다시 해 볼 수 있어요."
          confirmLabel="그만하기"
          danger={false}
          onConfirm={() => {
            setAskQuit(false);
            quit();
          }}
          onCancel={() => setAskQuit(false)}
        />
      )}
    </main>
  );
}
