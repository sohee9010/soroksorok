// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { todayKey } from "./lib/date";
import { flushStorage, getQuizResult, initStorage, isWelcomeRead, loadNotes, loadWordUsage, localBackend, type StorageBackend } from "./lib/storage";
import { WORDS } from "./lib/data";
import { QUIZ_LENGTH, shortMeaning } from "./lib/quiz";
import { wordForDate } from "./lib/today-word";

const wait = (ms: number) => act(() => new Promise((r) => setTimeout(r, ms)));

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

const body = () => screen.getByLabelText("본문") as HTMLTextAreaElement;

beforeEach(async () => {
  localStorage.clear();
  await initStorage(localBackend);
  window.scrollTo = () => {};
  Element.prototype.scrollIntoView = () => {};
});
afterEach(cleanup);

function answerAllCorrectly() {
  for (let i = 0; i < QUIZ_LENGTH; i++) {
    const heading = screen.getByRole("heading", { level: 1 }).textContent ?? "";
    const word = WORDS.find((w) => heading === `${w.word}의 뜻으로 알맞은 것은?`)!;
    fireEvent.click(screen.getByRole("button", { name: shortMeaning(word) }));
    expect(screen.getByText("✓ 맞았어요!")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: i === QUIZ_LENGTH - 1 ? "결과 보기" : "다음 단어" }));
  }
}

describe("처음 시작: 폰 화면 체험", () => {
  it("안내 화면은 옆으로 밀어서 넘기고, 반대로 밀면 앞 장으로 돌아간다", () => {
    renderAt("/");
    const page = screen.getByRole("main");
    const swipe = (fromX: number, toX: number, dy = 0) => {
      fireEvent.touchStart(page, { touches: [{ clientX: fromX, clientY: 300 }] });
      fireEvent.touchEnd(page, { changedTouches: [{ clientX: toX, clientY: 300 + dy }] });
    };
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("하루에 한 단어");

    swipe(300, 100); // 왼쪽으로 밀면 다음 장
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("마음 가는 대로");
    swipe(100, 300); // 오른쪽으로 밀면 앞 장
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("하루에 한 단어");
    swipe(100, 300); // 첫 장에서는 더 돌아가지 않는다
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("하루에 한 단어");
    swipe(300, 260, 200); // 세로로 움직인 건 넘기지 않는다
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("하루에 한 단어");
  });

  it("안내 화면 속 폰에서 뜻 보기, 양식 바꾸기, 낱말 바꾸기를 눌러 볼 수 있다", () => {
    renderAt("/");
    fireEvent.click(screen.getByRole("button", { name: "윤슬 뜻 보기" }));
    expect(screen.getByRole("button", { name: "윤슬 뜻 접기" }).getAttribute("aria-expanded")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "다음" }));
    fireEvent.click(screen.getByRole("radio", { name: "편지" }));
    expect(screen.getByRole("radio", { name: "편지" }).getAttribute("aria-checked")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "다음" }));
    fireEvent.click(screen.getByRole("button", { name: /^편했.* 바꿀 낱말 보기$/ }));
    const sheet = screen.getByRole("group", { name: /대신 이런 단어는 어때요/ });
    fireEvent.click(within(sheet).getByRole("button", { name: /고즈넉하다/ }));
    expect(document.body.textContent).toContain("집이 참 고즈넉했다.");
    expect(screen.getByRole("status").textContent).toContain("고즈넉하다");
    expect(loadNotes()).toHaveLength(0);
  });
});

describe("처음 시작: 어휘력 테스트 → 편지", () => {
  it("테스트를 마치면 편지 팝업이 뜨고, 편지 안에서 단어 뜻 보기와 바꾸기를 체험한다", () => {
    renderAt("/");
    // 처음 오면 안내 화면. 진입하자마자 뜨는 팝업은 없다
    expect(screen.getByRole("heading", { name: /하루에 한 단어/ })).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "다음" }));
    expect(screen.getByRole("heading", { name: /마음 가는 대로/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "다음" }));
    fireEvent.click(screen.getByRole("button", { name: "다음" }));
    expect(screen.getByRole("heading", { name: /나의 어휘는/ })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "어휘력 테스트 해 보기" }));
    answerAllCorrectly();
    expect(screen.getByRole("heading", { name: "소복소복 단계" })).toBeTruthy();
    expect(getQuizResult()).toMatchObject({ score: 10, total: 10 });

    // 사용자가 누른 뒤에 편지 팝업
    fireEvent.click(screen.getByRole("button", { name: "소록소록 시작하기" }));
    const popup = screen.getByRole("dialog");
    expect(within(popup).getByText("소록이가 보낸 편지가 도착했어요")).toBeTruthy();
    fireEvent.click(within(popup).getByRole("button", { name: "편지 열어 보기" }));

    expect(screen.getByRole("heading", { name: "안녕하세요, 소록소록은 처음이시죠?" })).toBeTruthy();
    expect(isWelcomeRead()).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "숫눈, 뜻 보기" }));
    expect(within(screen.getByRole("dialog")).getByText(/쌓인 상태 그대로의 깨끗한 눈/)).toBeTruthy();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "닫기" }));

    fireEvent.click(screen.getByRole("button", { name: "피곤했, 더 정확한 단어 보기" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByText("노곤하다"));
    expect(screen.getByText(/글을 쓸 때도 이렇게 바꿀 수 있어/)).toBeTruthy();
    expect(document.body.textContent).toContain("오늘 하루 참 노곤했어");

    // 답장 강요 없이, 다 읽으면 홈으로 돌아간다
    expect(screen.queryByText(/답장/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "편지를 다 읽었어요" }));
    expect(screen.getByRole("link", { name: "이 단어로 써 보기" })).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    // 다 읽은 편지는 기록에서도 사라진다
    fireEvent.click(screen.getByRole("link", { name: /기록/ }));
    expect(screen.queryByText(/소록이가 보낸 편지/)).toBeNull();

    cleanup();
    renderAt("/");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText("소록이가 보낸 편지가 도착했어요")).toBeNull();
    expect(screen.getByText("소복소복 단계 · 10/10")).toBeTruthy();
  });

  it("안내를 건너뛰고 테스트 없이 시작해도 편지 팝업이 뜨고, '나중에'를 누르면 홈 카드로 남는다", () => {
    renderAt("/");
    fireEvent.click(screen.getByRole("button", { name: "건너뛰기" }));
    fireEvent.click(screen.getByRole("button", { name: "테스트 없이 시작하기" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "나중에 볼게요" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("소록이가 보낸 편지가 도착했어요")).toBeTruthy();

    // 다음에 앱을 열면 팝업 없이 카드만
    cleanup();
    renderAt("/");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("소록이가 보낸 편지가 도착했어요")).toBeTruthy();
    expect(screen.getByText("아직 테스트하지 않았어요")).toBeTruthy();
  });

  it("홈에는 글쓰기 버튼이 하나만 있다", async () => {
    localStorage.setItem("sorok:v2:started", "1");
    await initStorage(localBackend);
    renderAt("/");
    expect(screen.getByRole("link", { name: "이 단어로 써 보기" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "편지로 쓰기" })).toBeNull();
    expect(screen.queryByRole("link", { name: "시로 쓰기" })).toBeNull();
  });

  it("소록이 편지를 남겨 두면 기록에서 다시 읽을 수 있다", async () => {
    localStorage.setItem("sorok:v2:started", "1");
    await initStorage(localBackend);
    renderAt("/welcome");
    fireEvent.click(screen.getByRole("button", { name: "편지 남겨두기" }));
    fireEvent.click(screen.getByRole("link", { name: /기록/ }));
    expect(screen.getByText(/소록이가 보낸 편지/)).toBeTruthy();
  });
});
describe("소중한 기록", { timeout: 20000 }, () => {
  it("새 기록 → 자동 저장 → 마음 단어 바꾸기 → 되돌리기 → 써 봤어요", async () => {
    const today = todayKey();
    const todayWord = wordForDate(today);
    renderAt(`/note/new?type=diary&word=${todayWord.id}`);

    fireEvent.change(body(), { target: { value: "오늘 정말 짜증 났다. 그래도 저녁은 좋았다." } });
    await wait(1200);
    const [note] = loadNotes();
    expect(note.content).toBe("오늘 정말 짜증 났다. 그래도 저녁은 좋았다.");
    expect(note.type).toBe("diary");
    expect(note.wordId).toBe(todayWord.id);

    fireEvent.click(screen.getByRole("button", { name: /마음사전 이용하기/ }));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "짜증 났, 더 정확한 단어 보기" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByText("야속하다"));

    expect(body().value).toBe("오늘 정말 야속했다. 그래도 저녁은 좋았다.");
    expect(body().selectionStart).toBe("오늘 정말 야속했".length);
    expect(screen.getByRole("link", { name: "야속하다" })).toBeTruthy();
    await wait(1200);
    expect(loadWordUsage().get("yasokhada")?.map((n) => n.id)).toEqual([note.id]);

    fireEvent.click(screen.getByRole("button", { name: "되돌리기" }));
    expect(body().value).toBe("오늘 정말 짜증 났다. 그래도 저녁은 좋았다.");
    await wait(1200);
    expect(loadWordUsage().has("yasokhada")).toBe(false);

    fireEvent.change(body(), { target: { value: `오늘은 ${todayWord.example}` } });
    await wait(1200);
    expect(loadWordUsage().get(todayWord.id)?.length).toBe(1);
    expect(screen.getByText("써 봤어요")).toBeTruthy();
  });

  it("편지: 받는 사람을 적고 복사할 수 있다", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });

    renderAt("/note/new?type=letter&to=소록이");
    expect((screen.getByLabelText("받는 사람") as HTMLInputElement).value).toBe("소록이");
    fireEvent.change(body(), { target: { value: "고마워. 덕분에 흐뭇했어." } });
    fireEvent.change(screen.getByLabelText("보내는 사람"), { target: { value: "민준이" } });
    fireEvent.click(screen.getByRole("button", { name: "전달하기" }));
    const sheet = screen.getByRole("dialog", { name: "편지 전달하기" });
    // 종이 색을 바꿀 수 있다
    fireEvent.click(within(sheet).getByRole("radio", { name: /설렘/ }));
    await act(async () => {
      fireEvent.click(within(sheet).getByRole("button", { name: "글 복사하기" }));
    });
    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/^소록이에게\n\n고마워\. 덕분에 흐뭇했어\.\n\n.+\n민준이가$/));
    expect(screen.getByText(/편지를 복사했어요/)).toBeTruthy();
    cleanup();
    expect(loadNotes()[0]).toMatchObject({ type: "letter", to: "소록이", from: "민준이", paper: "blossom" });
  });

  it("기본은 메모, 양식은 쓰는 중에도 고를 수 있고, 하루에 여러 장을 쓸 수 있다", () => {
    renderAt("/note/new");
    expect(screen.getByRole("button", { name: /메모/ }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "시" }));
    fireEvent.change(screen.getByLabelText("제목"), { target: { value: "첫눈" } });
    fireEvent.change(body(), { target: { value: "눈이 소록소록\n내리는 밤" } });
    cleanup();

    renderAt("/note/new");
    fireEvent.change(body(), { target: { value: "시나브로 겨울이 왔다." } });
    cleanup();

    const notes = loadNotes();
    expect(notes).toHaveLength(2);
    expect(notes.map((n) => n.type).sort()).toEqual(["free", "poem"]);
    expect(notes.find((n) => n.type === "poem")?.title).toBe("첫눈");

    // 기록 목록: 한곳에 쌓이고, 양식으로 골라 볼 수 있다
    renderAt("/notes");
    expect(screen.getByText("2장의 기록이 차곡차곡 쌓였어요.")).toBeTruthy();
    expect(screen.getByText("첫눈")).toBeTruthy();
    expect(screen.getByText("시나브로 겨울이 왔다.")).toBeTruthy();
    const filter = screen.getByRole("group", { name: "양식으로 골라 보기" });
    fireEvent.click(within(filter).getByRole("button", { name: /^시/ }));
    expect(screen.getByText("첫눈")).toBeTruthy();
    expect(screen.queryByText("시나브로 겨울이 왔다.")).toBeNull();
    fireEvent.click(within(filter).getByRole("button", { name: /^일기/ }));
    expect(screen.getByText("이 양식으로 쓴 기록은 아직 없어요.")).toBeTruthy();
  });

  it("기록을 고정하면 책갈피가 꽂히고 맨 위로 올라간다", () => {
    renderAt("/note/new");
    fireEvent.change(screen.getByLabelText("제목"), { target: { value: "먼저 쓴 장" } });
    fireEvent.change(body(), { target: { value: "오래된 기록" } });
    cleanup();
    renderAt("/note/new");
    fireEvent.change(screen.getByLabelText("제목"), { target: { value: "나중 쓴 장" } });
    fireEvent.change(body(), { target: { value: "새 기록" } });
    cleanup();

    renderAt("/notes");
    expect(screen.queryByRole("img", { name: "고정한 기록" })).toBeNull();
    fireEvent.contextMenu(screen.getByText("오래된 기록").closest("a")!);
    fireEvent.click(within(screen.getByRole("dialog", { name: "먼저 쓴 장" })).getByRole("button", { name: "고정하기" }));
    expect(screen.getAllByRole("img", { name: "고정한 기록" })).toHaveLength(1);
    expect(loadNotes()[0]).toMatchObject({ title: "먼저 쓴 장", pinned: true });
    expect(within(screen.getByRole("region", { name: "고정한 기록" })).getByText("오래된 기록")).toBeTruthy();

    fireEvent.contextMenu(screen.getByText("오래된 기록").closest("a")!);
    fireEvent.click(within(screen.getByRole("dialog", { name: "먼저 쓴 장" })).getByRole("button", { name: "고정 풀기" }));
    expect(screen.queryByRole("img", { name: "고정한 기록" })).toBeNull();
    expect(loadNotes()[0].title).toBe("나중 쓴 장");
  });

  it("기록을 꾹 누르면 복사·지우기 메뉴가 뜬다", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    renderAt("/note/new");
    fireEvent.change(screen.getByLabelText("제목"), { target: { value: "꾹" } });
    fireEvent.change(body(), { target: { value: "눌러 볼 기록" } });
    cleanup();

    renderAt("/notes");
    fireEvent.contextMenu(screen.getByText("눌러 볼 기록").closest("a")!);
    let menu = screen.getByRole("dialog", { name: "꾹" });
    await act(async () => {
      fireEvent.click(within(menu).getByRole("button", { name: "글 복사하기" }));
    });
    expect(writeText).toHaveBeenCalledWith("꾹\n\n눌러 볼 기록");

    fireEvent.contextMenu(screen.getByText("눌러 볼 기록").closest("a")!);
    menu = screen.getByRole("dialog", { name: "꾹" });
    fireEvent.click(within(menu).getByRole("button", { name: "기록 지울게요" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "지우기" }));
    expect(loadNotes()).toHaveLength(0);
    expect(screen.queryByText("눌러 볼 기록")).toBeNull();
  });

  it("꾸미기: 글씨체와 종이를 고르면 기록에 남는다", () => {
    renderAt("/note/new");
    fireEvent.change(body(), { target: { value: "손글씨로 쓴 메모" } });
    fireEvent.click(screen.getByRole("button", { name: "꾸미기" }));
    const sheet = screen.getByRole("dialog", { name: "꾸미기" });
    fireEvent.click(within(sheet).getByRole("radio", { name: /손글씨/ }));
    fireEvent.click(within(sheet).getByRole("radio", { name: /풋풋함/ }));
    expect(within(sheet).getByRole("radio", { name: "편지지" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(within(sheet).getByRole("radio", { name: "줄 공책" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "다 골랐어요" }));
    cleanup();
    expect(loadNotes()[0]).toMatchObject({ font: "pen", paper: "sage", ruled: true });
  });

  it("지우기는 확인 후에만", () => {
    renderAt("/note/new");
    fireEvent.change(body(), { target: { value: "지울 기록" } });
    cleanup();
    const [note] = loadNotes();

    renderAt(`/note/${note.id}`);
    fireEvent.click(screen.getByRole("button", { name: "기록 지울게요" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "취소" }));
    expect(loadNotes()).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "기록 지울게요" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "지우기" }));
    expect(loadNotes()).toHaveLength(0);
    expect(screen.getByText("첫 장을 기다리고 있어요")).toBeTruthy();
  });

  it("예전 일기는 '일기' 형식의 기록으로 옮겨진다", async () => {
    localStorage.setItem(
      "sorok:v1:diaries",
      JSON.stringify({
        "2026-12-15": { date: "2026-12-15", content: "어제의 일기", todayWordId: "yasokhada", pickedWordIds: [], updatedAt: "2026-12-15T12:00:00.000Z" },
      }),
    );
    localStorage.setItem("sorok:v1:collection", "{}");
    await initStorage(localBackend);
    renderAt("/write/2026-12-15");
    expect(body().value).toBe("어제의 일기");
    expect(loadNotes()[0]).toMatchObject({ id: "d-2026-12-15", type: "diary", date: "2026-12-15" });
    expect(localStorage.getItem("sorok:v1:diaries")).toBeNull();
    expect(localStorage.getItem("sorok:v1:collection")).toBeNull();
  });
});

describe("사전", () => {
  it("모으지 않아도 모든 단어를 보여 주고, 쓴 단어에 표시한다", () => {
    renderAt("/note/new?type=free");
    fireEvent.change(body(), { target: { value: "시나브로 너에게 마음이 기울었다." } });
    cleanup();

    renderAt("/dictionary");
    expect(screen.getByText("눈부처")).toBeTruthy();
    const item = screen.getByText("시나브로").closest("a")!;
    expect(within(item).getByText("써 봤어요")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "거르기" }));
    const cats = screen.getByRole("group", { name: "낱말 분류" });
    fireEvent.click(within(cats).getByRole("button", { name: /^사랑/ }));
    expect(screen.getByText("익애")).toBeTruthy();
    expect(screen.queryByText("구쁘다")).toBeNull();

    expect(within(cats).queryByRole("button", { name: /희소한/ })).toBeNull();
    fireEvent.click(within(cats).getByRole("button", { name: /^일상/ }));
    expect(screen.getByText("구쁘다")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "다 골랐어요" }));
    // 고른 분류는 작은 꼬리표로 보이고, 누르면 빠진다
    fireEvent.click(screen.getByRole("button", { name: "일상 빼기" }));
    expect(screen.queryByRole("button", { name: /빼기$/ })).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "써 본 낱말" }));
    expect(screen.getByText("시나브로")).toBeTruthy();
    expect(screen.queryByText("눈부처")).toBeNull();

    fireEvent.click(screen.getByRole("radio", { name: "모든 낱말" }));
    fireEvent.change(screen.getByPlaceholderText("낱말이나 뜻으로 찾기"), { target: { value: "잔물결" } });
    expect(screen.getByText("윤슬")).toBeTruthy();
  });

  it("마음에 드는 낱말을 간직하고 모아 본다", () => {
    renderAt("/dictionary");
    fireEvent.click(screen.getByRole("button", { name: "윤슬 간직하기" }));
    fireEvent.click(screen.getByRole("radio", { name: "간직한 낱말" }));
    expect(screen.getByText("윤슬")).toBeTruthy();
    expect(screen.queryByText("눈부처")).toBeNull();
    cleanup();

    renderAt("/word/yunseul");
    const keep = screen.getByRole("button", { name: /간직한 낱말/ });
    expect(keep.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(keep);
    expect(screen.getByRole("button", { name: /간직하기/ }).getAttribute("aria-pressed")).toBe("false");
  });
});

/** 공식 저장소(Storage) 흉내: 메모리에 두고, 호출 수를 센다 */
function fakeSdk(initial: Record<string, string> = {}, opts: { failSet?: boolean } = {}) {
  const data = new Map(Object.entries(initial));
  const calls = { set: 0 };
  const backend: StorageBackend = {
    name: "sdk",
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => {
      calls.set++;
      await new Promise((r) => setTimeout(r, 5));
      if (opts.failSet) throw new Error("저장 실패");
      data.set(k, v);
    },
    removeItem: async (k) => {
      data.delete(k);
    },
  };
  return { backend, data, calls };
}

describe("공식 저장소", () => {
  it("localStorage에 남은 기록을 옮기고, 옮긴 뒤에만 localStorage에서 지운다", async () => {
    const old = { "n-1": { id: "n-1", type: "free", title: "", to: "", content: "옛 기록", wordId: "yunseul", date: "2026-12-01", createdAt: "2026-12-01T10:00:00.000Z", updatedAt: "2026-12-01T10:00:00.000Z", pickedWordIds: [] } };
    localStorage.setItem("sorok:v2:notes", JSON.stringify(old));
    localStorage.setItem("sorok:v2:welcome-read", "1");
    localStorage.setItem("sorok:v1:diaries", JSON.stringify({ "2026-11-30": { date: "2026-11-30", content: "더 옛 일기", todayWordId: "yasokhada" } }));

    const failing = fakeSdk({}, { failSet: true });
    await initStorage(failing.backend);
    expect(localStorage.getItem("sorok:v2:notes")).not.toBeNull(); // 실패하면 남겨 둔다

    const sdk = fakeSdk();
    await initStorage(sdk.backend);
    expect(loadNotes().map((n) => n.id).sort()).toEqual(["d-2026-11-30", "n-1"]);
    expect(isWelcomeRead()).toBe(true);
    expect(JSON.parse(sdk.data.get("sorok:v2:notes")!)["n-1"].content).toBe("옛 기록");
    expect(sdk.data.get("sorok:v2:welcome-read")).toBe("1");
    expect(localStorage.length).toBe(0);
  });

  it("연달아 저장하면 마지막 값만 쓰고, 실패는 화면에 알린다", async () => {
    const sdk = fakeSdk({ "sorok:v2:started": "1" });
    await initStorage(sdk.backend);
    renderAt("/note/new");
    fireEvent.change(body(), { target: { value: "첫 줄" } });
    cleanup(); // 화면을 떠나며 저장
    const id = loadNotes()[0].id;
    renderAt(`/note/${id}`);
    fireEvent.change(body(), { target: { value: "첫 줄\n둘째 줄" } });
    cleanup();
    await flushStorage();
    expect(sdk.calls.set).toBeLessThanOrEqual(2);
    expect(JSON.parse(sdk.data.get("sorok:v2:notes")!)[id].content).toBe("첫 줄\n둘째 줄");

    const broken = fakeSdk({ "sorok:v2:started": "1" }, { failSet: true });
    await initStorage(broken.backend);
    renderAt("/note/new");
    fireEvent.change(body(), { target: { value: "저장 안 되는 글" } });
    await wait(1300);
    expect(screen.getByText(/저장하지 못했어요/)).toBeTruthy();
  });
});
describe("마음사전 품사", () => {
  it("품사로 골라 보면 그 품사 낱말만 보인다", async () => {
    localStorage.setItem("sorok:v2:started", "1");
    await initStorage(localBackend);
    renderAt("/dictionary");
    fireEvent.click(screen.getByRole("button", { name: "거르기" }));
    const group = screen.getByRole("group", { name: "품사" });
    fireEvent.click(within(group).getByRole("button", { name: /부사/ }));
    expect(screen.getByText("시나브로")).toBeTruthy();
    expect(screen.queryByText("윤슬")).toBeNull();
    fireEvent.click(within(group).getByRole("button", { name: /^명사/ }));
    expect(screen.getByText("윤슬")).toBeTruthy();
    expect(screen.queryByText("시나브로")).toBeNull();
  });
});


describe("어휘력 테스트 나가기", () => {
  it("푸는 도중에 그만하면 한 번 묻고, 처음 안내에서 왔다면 홈으로 간다", () => {
    renderAt("/quiz");
    fireEvent.click(screen.getByRole("button", { name: "잘 모르겠어요" }));
    fireEvent.click(screen.getByRole("button", { name: "그만할게요" }));
    const dialog = screen.getByRole("dialog", { name: "테스트를 그만할까요?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "취소" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "그만할게요" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "그만하기" }));
    expect(getQuizResult()).toBeNull();
    expect(screen.getByRole("link", { name: "이 단어로 써 보기" })).toBeTruthy();
  });
});

describe("오늘의 단어 플래시카드", { timeout: 20000 }, () => {
  it("하루 처음 오면 플래시카드가 날아오고, 누르면 뒤집혀 뜻이 보이며 그날은 다시 오지 않는다", async () => {
    localStorage.setItem("sorok:v2:started", "1");
    await initStorage(localBackend);
    const word = wordForDate(todayKey());
    renderAt("/");
    const card = screen.getByRole("dialog", { name: "오늘의 단어" });
    fireEvent.click(within(card).getByRole("button", { name: `${word.word} 뜻 보기` }));
    expect(within(card).getByRole("button", { name: `${word.word} 앞면 보기` })).toBeTruthy();
    expect(card.textContent).toContain(word.meaning);
    fireEvent.click(within(card).getByRole("button", { name: "닫기" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    cleanup();

    renderAt("/");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("처음 시작한 날에는 소록이 편지만 뜨고 플래시카드는 뜨지 않는다", () => {
    renderAt("/");
    fireEvent.click(screen.getByRole("button", { name: "건너뛰기" }));
    fireEvent.click(screen.getByRole("button", { name: "테스트 없이 시작하기" }));
    expect(screen.getByRole("dialog", { name: "소록이가 보낸 편지가 도착했어요" })).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: "오늘의 단어" })).toBeNull();
  });

  it("안내 화면 제목의 소록소록 옆 물음표를 누르면 뜻이 보인다", () => {
    renderAt("/");
    fireEvent.click(screen.getByRole("button", { name: "소록소록 뜻 보기" }));
    expect(screen.getByRole("note").textContent).toContain("조용히 내리는 모양");
  });
});

describe("앱 정보", () => {
  it("홈 맨 아래 접힌 앱 정보를 펼쳐 버전을 보고, 한 번 물은 뒤 모든 데이터를 지운다", async () => {
    localStorage.setItem("sorok:v2:started", "1");
    localStorage.setItem("sorok:v2:daily-opened", todayKey());
    await initStorage(localBackend);
    renderAt("/note/new");
    fireEvent.change(body(), { target: { value: "지워질 기록" } });
    cleanup();
    expect(loadNotes()).toHaveLength(1);

    renderAt("/");
    expect(screen.queryByRole("button", { name: "데이터 지우기" })).toBeNull();
    const toggle = screen.getByRole("button", { name: "앱 정보" });
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText(/버전 \d+\.\d+\.\d+/).textContent).toMatch(/마음사전 낱말 \d+개/);
    expect(screen.getByText("1545thgml@naver.com")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "데이터 지우기" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "취소" }));
    expect(loadNotes()).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "데이터 지우기" }));
    await act(async () => {
      fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "모두 지우기" }));
    });
    expect(loadNotes()).toHaveLength(0);
    expect(localStorage.getItem("sorok:v2:started")).toBeNull();
  });
});
