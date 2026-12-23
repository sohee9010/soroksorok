// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import App from "./App";
import { emptyNote, getNote, initStorage, KEYS, loadNotes, localBackend, markStarted, saveNote, syncAcrossTabs } from "./lib/storage";

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

const note = (id: string, title: string) => ({ ...emptyNote({ id, wordId: "nogonhada", type: "diary", to: "" }), title, content: "내용" });

beforeAll(() => {
  document.documentElement.classList.add("web");
  syncAcrossTabs();
});
afterAll(() => document.documentElement.classList.remove("web"));
beforeEach(async () => {
  localStorage.clear();
  await initStorage(localBackend);
  window.scrollTo = () => {};
  markStarted();
});
afterEach(cleanup);

describe("웹 버전", () => {
  it("홈에 앱 정보가 없다", () => {
    renderAt("/");
    expect(screen.queryByText("앱 정보")).toBeNull();
  });

  it("홈의 첫선 배지가 출품 페이지로 이어진다", () => {
    renderAt("/");
    const badge = screen.getByRole("link", { name: "첫선 제1회 출품작" });
    expect(badge.getAttribute("href")).toContain("booth=entry-mxztyokk-czgq3");
  });

  it("사용법을 다시 보고 언제든 홈으로 돌아온다", () => {
    renderAt("/");
    fireEvent.click(screen.getByRole("link", { name: "사용법 다시 보기" }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("하루에 한 단어");
    fireEvent.click(screen.getByRole("button", { name: "그만 보기" }));
    fireEvent.click(screen.getByRole("link", { name: "사용법 다시 보기" }));
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole("button", { name: "다음" }));
    fireEvent.click(screen.getByRole("button", { name: "홈으로 돌아가기" }));
    expect(screen.getByRole("link", { name: "사용법 다시 보기" })).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: /편지가 도착/ })).toBeNull();
  });

  it("기록 메뉴는 버튼으로 열고 닫기 버튼으로 닫는다. 꾹 누르기 안내는 없다", async () => {
    await saveNote(note("a", "첫 글"));
    renderAt("/notes");
    expect(screen.queryByText(/꾹 누르/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "첫 글 메뉴 열기" }));
    expect(screen.getByRole("button", { name: "전달하기" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "창 닫기" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("창이 떠 있으면 Tab이 창 안에서 돈다", async () => {
    await saveNote(note("a", "첫 글"));
    renderAt("/notes");
    fireEvent.click(screen.getByRole("button", { name: "첫 글 메뉴 열기" }));
    const close = screen.getByRole("button", { name: "창 닫기" });
    close.focus();
    fireEvent.keyDown(close, { key: "Tab" });
    expect(document.activeElement?.textContent).toBe("고치기");
    fireEvent.keyDown(document.activeElement!, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(close);
  });

  it("공유 링크로 바로 들어온 테스트에서 그만두면 홈으로 간다", () => {
    renderAt("/quiz");
    fireEvent.click(screen.getByRole("button", { name: "그만할게요" }));
    expect(document.title).toContain("하루 한 단어");
    expect(screen.queryByRole("button", { name: "그만할게요" })).toBeNull();
  });

  it("다른 탭에서 쓴 기록을 덮어쓰지 않는다", async () => {
    await saveNote(note("a", "이 탭"));
    const other = JSON.stringify({ ...JSON.parse(localStorage.getItem(KEYS.notes)!), b: note("b", "다른 탭") });
    localStorage.setItem(KEYS.notes, other);
    window.dispatchEvent(new StorageEvent("storage", { key: KEYS.notes, newValue: other }));
    await saveNote(note("c", "다시 이 탭"));
    expect(loadNotes()).toHaveLength(3);
    expect(getNote("b")?.title).toBe("다른 탭");
  });
});
