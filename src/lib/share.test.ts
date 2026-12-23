// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { saveImage, sendQuizResult } from "./share";

const { sendMessage, createLink, saveBase64 } = vi.hoisted(() => ({
  sendMessage: vi.fn(async () => undefined),
  createLink: vi.fn(async () => "https://toss.example/link"),
  saveBase64: Object.assign(vi.fn(async () => undefined), { isSupported: () => true }),
}));
vi.mock("@apps-in-toss/web-framework", () => ({ Share: { sendMessage, createLink }, File: { saveBase64 } }));

const PNG = "data:image/png;base64,AAAA";
const setToss = () => Object.assign(window, { ReactNativeWebView: {} });
const setShare = (value: unknown) => Object.defineProperty(navigator, "share", { configurable: true, value });
const setClipboard = (writeText: unknown) =>
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });

afterEach(() => {
  delete (window as { ReactNativeWebView?: unknown }).ReactNativeWebView;
  setShare(undefined);
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("이미지 저장", () => {
  it("토스 밖에서는 SDK를 부르지 않고 파일로 내려받는다", async () => {
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download);
    });
    expect(await saveImage(PNG, "a.png")).toBe(true);
    expect(names).toEqual(["a.png"]);
    expect(saveBase64).not.toHaveBeenCalled();
  });

  it("토스 앱에서는 기기에 저장하고 내려받지 않는다", async () => {
    setToss();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    expect(await saveImage(PNG, "a.png")).toBe(true);
    expect(saveBase64).toHaveBeenCalledWith({ data: "AAAA", fileName: "a.png", mimeType: "image/png" });
    expect(click).not.toHaveBeenCalled();
  });
});

describe("테스트 결과 보내기", () => {
  it("웹에서는 테스트 화면 주소를 담아 기기 공유로 보낸다", async () => {
    const share = vi.fn(async (_: { text: string }) => undefined);
    setShare(share);
    expect(await sendQuizResult("싸락눈 단계", 5, 10)).toBe("shared");
    const { text } = share.mock.calls[0][0];
    expect(text).toContain("싸락눈 단계");
    expect(text).toContain("5/10");
    expect(text).toContain(`${location.origin}/#/quiz`);
  });

  it("공유 창을 닫으면 몰래 복사하지 않는다", async () => {
    const writeText = vi.fn(async () => undefined);
    setClipboard(writeText);
    setShare(async () => {
      throw Object.assign(new Error("닫음"), { name: "AbortError" });
    });
    await sendQuizResult("싸락눈 단계", 5, 10);
    expect(writeText).not.toHaveBeenCalled();
  });

  it("기기 공유가 없으면 복사한다", async () => {
    const writeText = vi.fn(async () => undefined);
    setClipboard(writeText);
    expect(await sendQuizResult("싸락눈 단계", 5, 10)).toBe("copied");
    expect(writeText).toHaveBeenCalledOnce();
  });

  it("토스 앱에서는 토스 공유 링크를 담아 보낸다", async () => {
    setToss();
    expect(await sendQuizResult("싸락눈 단계", 5, 10)).toBe("shared");
    expect(createLink).toHaveBeenCalledWith({ path: "intoss://sorok-diary" });
    expect(sendMessage).toHaveBeenCalledWith({ message: expect.stringContaining("https://toss.example/link") });
  });
});
