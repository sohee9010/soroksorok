import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import TabBar from "./components/TabBar";
import { getWord } from "./lib/data";
import { isWeb } from "./lib/env";
import { getNote, isStarted } from "./lib/storage";
import Home from "./pages/Home";
import NotePage from "./pages/Note";
import Notes from "./pages/Notes";
import Dictionary from "./pages/Dictionary";
import WordDetail from "./pages/WordDetail";
import Welcome from "./pages/Welcome";
import Start from "./pages/Start";
import Quiz from "./pages/Quiz";

/** 웹 브라우저 탭에 보일 이름 */
function pageTitle(pathname: string): string {
  if (pathname === "/dictionary") return "마음사전 · 소록소록";
  if (pathname === "/notes") return "소중한 기록 · 소록소록";
  if (pathname === "/quiz") return "우리말 어휘력 테스트 · 소록소록";
  if (pathname.startsWith("/note/")) return "기록 쓰기 · 소록소록";
  const word = pathname.startsWith("/word/") ? getWord(pathname.slice("/word/".length)) : undefined;
  return word ? `${word.word} · 소록소록` : "소록소록 — 하루 한 단어, 감정 기록";
}

/** 처음 온 사람은 시작 화면(어휘력 테스트 안내)으로 */
function FirstRun() {
  return isStarted() ? <Home /> : <Navigate to="/start" replace />;
}

/** 예전 주소(/write/날짜)로 들어오면 옮겨진 기록으로 보낸다 */
function LegacyWrite() {
  const { date } = useParams();
  const id = `d-${date}`;
  return <Navigate to={getNote(id) ? `/note/${id}` : "/notes"} replace />;
}

export default function App() {
  const { pathname } = useLocation();
  const showTabs = !pathname.startsWith("/note/") && !["/welcome", "/start", "/quiz"].includes(pathname);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (isWeb()) document.title = pageTitle(pathname);
  }, [pathname]);

  return (
    <>
      <Routes>
        <Route path="/" element={<FirstRun />} />
        <Route path="/start" element={<Start />} />
        <Route path="/quiz" element={<Quiz />} />
        <Route path="/welcome" element={<Welcome />} />
        <Route path="/note/:id" element={<NotePage />} />
        <Route path="/notes" element={<Notes />} />
        <Route path="/dictionary" element={<Dictionary />} />
        <Route path="/word/:id" element={<WordDetail />} />
        <Route path="/write/:date" element={<LegacyWrite />} />
        <Route path="/diary" element={<Navigate to="/notes" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {showTabs ? <TabBar /> : isWeb() && pathname !== "/start" && <TabBar wideOnly />}
    </>
  );
}
