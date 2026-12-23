import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import NoteList from "../components/NoteList";
import Overlay from "../components/Overlay";
import Snowfall from "../components/Snowfall";
import UsedMark from "../components/UsedMark";
import AppInfo from "../components/AppInfo";
import DailyFlashcard from "../components/DailyFlashcard";
import WordCard from "../components/WordCard";
import { formatDate, todayKey } from "../lib/date";
import { isWeb } from "../lib/env";
import { tierFor } from "../lib/quiz";
import {
  getQuizResult,
  isDailyOpened,
  isKept,
  isWelcomeDismissed,
  isWelcomeRead,
  loadNotes,
  loadWordUsage,
  markDailyOpened,
} from "../lib/storage";
import { promptForDate, wordForDate } from "../lib/today-word";
import ui from "../styles/ui.module.css";
import styles from "./Home.module.css";

/** 첫선 출품 페이지 (웹에서만 보인다) */
const EXPO_URL = "https://cheotseon.com/?booth=entry-mxztyokk-czgq3&utm_source=badge&utm_medium=embed";

export default function Home() {
  const navigate = useNavigate();
  const location = useLocation();
  const today = todayKey();
  const word = wordForDate(today);
  const prompt = promptForDate(today);
  const [recent, setRecent] = useState(() => loadNotes().slice(0, 2));
  const reload = useCallback(() => setRecent(loadNotes().slice(0, 2)), []);
  const welcomeRead = useMemo(isWelcomeRead, []);
  const quiz = useMemo(getQuizResult, []);
  const usedToday = useMemo(
    () => (loadWordUsage().get(word.id) ?? []).some((n) => n.date === today),
    [word.id, today],
  );

  // 어휘력 테스트를 마치거나 건너뛴 바로 다음에만 편지 팝업을 띄운다 (앱 진입 시 자동으로 띄우지 않음)
  const [letterPopup, setLetterPopup] = useState(
    () => Boolean((location.state as { letterPopup?: boolean } | null)?.letterPopup) && !welcomeRead,
  );
  const closePopup = () => {
    setLetterPopup(false);
    navigate(".", { replace: true, state: null });
  };

  // 하루 처음 들어오면 오늘의 단어 플래시카드가 날아온다.
  // 처음 시작한 날(소록이 편지 팝업이 뜨는 날)은 이미 안내를 봤으니 겹치지 않게 그날은 건너뛴다
  const [flashcard, setFlashcard] = useState(() => !isDailyOpened(today) && !letterPopup);
  useEffect(() => {
    markDailyOpened(today);
  }, [today]);

  return (
    <main className={`${ui.page} ${styles.home}`}>
      <Snowfall />

      {!welcomeRead && !isWelcomeDismissed() && (
        <Link to="/welcome" className={styles.letter}>
          <span className={styles.letterMark} aria-hidden="true">
            ✉
          </span>
          <span>
            <span className={styles.letterTitle}>소록이가 보낸 편지가 도착했어요</span>
            <span className={styles.letterSub}>눌러서 열어 보기</span>
          </span>
        </Link>
      )}

      <div className={styles.today}>
      <p className={styles.date}>{formatDate(today)}</p>
      <h1 className={`${ui.title} ${styles.name}`}>소록소록</h1>
      <p className={`${ui.lead} ${styles.lead}`}>
        소소하고 소중한 기록,{" "}
        <br />
        오늘의 마음에 이름을 붙여 봐요.
      </p>

      <div className={styles.divider} aria-hidden="true">
        <span />
      </div>

      <WordCard word={word} falling eyebrow="오늘의 단어" kept={isKept(word.id)}>
        {usedToday && (
          <p className={styles.used}>
            <UsedMark />
          </p>
        )}
      </WordCard>

      {flashcard && <DailyFlashcard word={word} onClose={() => setFlashcard(false)} />}

      <div className={styles.cta}>
        <p className={styles.prompt}>{prompt}</p>
        <Link to={`/note/new?word=${word.id}`} className={ui.button}>
          이 단어로 써 보기
        </Link>
      </div>
      </div>

      <div className={styles.side}>
      <div className={`${styles.divider} ${styles.sideDivider}`} aria-hidden="true">
        <span />
      </div>

      <Link to="/quiz" className={styles.quiz}>
        <span>
          <span className={styles.quizLabel}>나의 어휘력</span>
          <span className={styles.quizValue}>
            {quiz ? `${tierFor(quiz.score).name} · ${quiz.score}/${quiz.total}` : "아직 테스트하지 않았어요"}
          </span>
        </span>
        <span className={styles.quizGo}>{quiz ? "다시 해 보기" : "해 보기"} ›</span>
      </Link>

      <h2 className={ui.sectionTitle}>최근 기록</h2>
      {recent.length === 0 ? (
        <div className={ui.empty}>
          <strong>아직 쓴 기록이 없어요</strong>
          오늘의 단어로 첫 장을 남겨 보세요.
        </div>
      ) : (
        <NoteList notes={recent} onChange={reload} />
      )}
      {recent.length > 0 && (
        <Link to="/notes" className={`${ui.textButton} ${styles.more}`}>
          소중한 기록 모두 보기 →
        </Link>
      )}

      {isWeb() ? (
        <>
          <Link to="/start" className={`${ui.textButton} ${styles.guide}`}>
            사용법 다시 보기
          </Link>
          <a className={styles.badge} href={EXPO_URL} target="_blank" rel="noopener">
            <img src="https://cheotseon.com/assets/expo/badge-1st.svg?v=2" alt="첫선 제1회 출품작" width="165" height="44" />
          </a>
        </>
      ) : (
        <AppInfo />
      )}
      </div>

      {letterPopup && (
        <Overlay
          variant="dialog"
          title="소록이가 보낸 편지가 도착했어요"
          description="처음 오신 분께 드리는 편지예요. 소록소록을 어떻게 쓰는지 담아 두었어요."
          onClose={closePopup}
        >
          <div className={styles.envelope} aria-hidden="true">
            ✉
          </div>
          <div className={styles.popupActions}>
            <button type="button" className={ui.button} onClick={() => {
                // 홈 기록의 팝업 표시를 지운 뒤 편지로 간다. 편지에서 뒤로 가면 홈으로 돌아온다
                closePopup();
                navigate("/welcome");
              }}>
              편지 열어 보기
            </button>
            <button type="button" className={ui.buttonGhost} onClick={closePopup}>
              나중에 볼게요
            </button>
          </div>
        </Overlay>
      )}
    </main>
  );
}
