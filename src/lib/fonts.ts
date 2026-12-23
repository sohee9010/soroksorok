import { WORDS } from "./data";
import { loadNotes } from "./storage";
import { fontOf } from "./types";

/** 글씨체가 이보다 늦으면 기다리지 않고 기본 글씨로 먼저 보여 준다 */
const MAX_WAIT_MS = 1500;
const WAIT_CLASS = "fonts-wait";

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

async function currentFontsLoaded(): Promise<void> {
  // 첫 화면이 그려져야 브라우저가 필요한 글씨체 조각을 알고 받기 시작한다
  await nextFrame();
  await nextFrame();
  void document.body.offsetHeight;
  while (document.fonts.status === "loading") await document.fonts.ready;
}

/** 다른 화면으로 옮겼을 때도 글씨가 바뀌지 않게, 앞으로 쓸 글씨체 조각을 미리 받아 둔다 */
function warmUp(): void {
  const load = (family: string, text: string) => void document.fonts.load(`16px ${family}`, text).catch(() => undefined);
  load('"Gowun Batang"', WORDS.map((w) => w.word + w.example).join(""));
  for (const n of loadNotes()) load(fontOf(n.font).family, n.title + n.to + n.from + n.content);
}

/**
 * 웹: 글씨체가 도착하기 전에 기본 글씨로 보였다가 바뀌면서 화면이 흔들리지 않게,
 * 첫 화면은 글씨체가 준비된 다음 보여 준다. 렌더 직전에 부른다.
 */
export async function revealWhenFontsReady(): Promise<void> {
  if (!document.fonts) return;
  const root = document.documentElement;
  root.classList.add(WAIT_CLASS);
  try {
    await Promise.race([currentFontsLoaded(), sleep(MAX_WAIT_MS)]);
  } finally {
    root.classList.remove(WAIT_CLASS);
  }
  warmUp();
}
