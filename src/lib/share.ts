/**
 * 전달하기: 글을 양식에 맞춘 글자나 종이 이미지로 만들어 기기 밖으로 내보낸다.
 * 사용자가 버튼을 눌렀을 때만 쓰고, 어떤 서버로도 보내지 않는다 (토스 공유 시트·사진 저장만 사용).
 */
import { copyText } from "./clipboard";
import { formatDate } from "./date";
import { inToss } from "./env";
import { fontOf, paperOf, type Note } from "./types";

type Sharable = Pick<Note, "type" | "title" | "to" | "from" | "content" | "date" | "font" | "paper">;

/** 양식에 맞춘 글 */
export function noteAsText(n: Sharable): string {
  const body = n.content.trim();
  const title = n.title.trim();
  if (n.type === "letter") {
    const head = n.to.trim() ? `${n.to.trim()}에게\n\n` : "";
    const sign = n.from.trim() ? `\n\n${formatDate(n.date)}\n${n.from.trim()}가` : `\n\n${formatDate(n.date)}`;
    return `${head}${body}${sign}`;
  }
  return `${title ? `${title}\n\n` : ""}${body}`;
}

/** 앱인토스 콘솔에 등록한 appName (apps-in-toss.config.ts와 같아야 한다) */
const APP_NAME = "sorok-diary";

async function sdk() {
  if (!inToss()) return null;
  try {
    return await import("@apps-in-toss/web-framework");
  } catch {
    return null;
  }
}

/** 토스 공유 시트로 글 보내기. 안 되면 기기 공유, 그것도 안 되면 복사한다 */
export async function sendText(text: string): Promise<"shared" | "copied" | "failed"> {
  const m = await sdk();
  try {
    if (m?.Share?.sendMessage) {
      await m.Share.sendMessage({ message: text });
      return "shared";
    }
  } catch {
    /* 아래로 */
  }
  try {
    if (navigator.share) {
      await navigator.share({ text });
      return "shared";
    }
  } catch (e) {
    // 공유 창을 그냥 닫은 것이면 복사하지 않고 끝낸다
    if (e instanceof Error && e.name === "AbortError") return "shared";
  }
  return (await copyText(text)) ? "copied" : "failed";
}

/** 어휘력 테스트로 바로 들어오는 주소. 토스 앱이면 토스 공유 링크, 웹이면 지금 주소의 테스트 화면 */
async function quizLink(): Promise<string> {
  if (!inToss()) return `${location.origin}${location.pathname}#/quiz`;
  try {
    return (await (await sdk())?.Share.createLink({ path: `intoss://${APP_NAME}` })) ?? "";
  } catch {
    return "";
  }
}

/** 어휘력 테스트 결과 보내기 */
export async function sendQuizResult(tierName: string, score: number, total: number) {
  const link = await quizLink();
  const text = `나의 우리말 어휘력은 ‘${tierName}’ (${score}/${total})\n너는 어느 단계일까?`;
  return sendText(link ? `${text}\n${link}` : text);
}

/** 이미지(data URL)를 사진으로 저장. 토스 앱이면 기기에 저장하고, 아니면 내려받기 */
export async function saveImage(dataUrl: string, fileName: string): Promise<boolean> {
  const m = await sdk();
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  try {
    if (m?.File?.saveBase64?.isSupported?.()) {
      await m.File.saveBase64({ data: base64, fileName, mimeType: "image/png" });
      return true;
    }
  } catch {
    return false;
  }
  try {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return true;
  } catch {
    return false;
  }
}

/* ---------- 종이 이미지 ---------- */

const W = 1080;
const PAD = 108;

/** 한 줄 폭에 맞게 줄바꿈. 띄어쓰기 단위로 끊고, 너무 긴 낱말은 글자 단위로 끊는다 */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    if (!para) {
      out.push("");
      continue;
    }
    let line = "";
    for (const word of para.split(/(\s+)/)) {
      const next = line + word;
      if (ctx.measureText(next).width <= maxWidth) {
        line = next;
        continue;
      }
      if (line.trim()) out.push(line.trimEnd());
      line = word.trimStart();
      while (ctx.measureText(line).width > maxWidth) {
        let i = line.length;
        while (i > 1 && ctx.measureText(line.slice(0, i)).width > maxWidth) i--;
        out.push(line.slice(0, i));
        line = line.slice(i);
      }
    }
    out.push(line.trimEnd());
  }
  return out;
}

/** 고른 종이와 글씨체로 그린 이미지 (PNG data URL) */
export async function renderNoteImage(n: Sharable): Promise<string> {
  const font = fontOf(n.font);
  const paper = paperOf(n.paper);
  const size = Math.round(font.size * 2.3);
  const lineH = Math.round(size * 1.85);
  const ink = "#2a2e33";
  const faint = "#6b6f75";
  try {
    await document.fonts?.load(`${size}px ${font.family}`);
    await document.fonts?.load(`40px "Gowun Batang"`);
  } catch {
    /* 기본 글씨체로 그린다 */
  }

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.font = `${size}px ${font.family}`;
  const center = n.type === "poem";
  const bodyLines = wrap(ctx, n.content.trim(), W - PAD * 2);

  const head: { text: string; font: string; align: CanvasTextAlign }[] = [];
  if (n.type === "letter") {
    if (n.to.trim()) head.push({ text: `${n.to.trim()}에게`, font: `${size}px ${font.family}`, align: "left" });
  } else if (n.title.trim()) {
    head.push({ text: n.title.trim(), font: `${Math.round(size * 1.3)}px ${font.family}`, align: center ? "center" : "left" });
  }
  const tail: string[] = [formatDate(n.date)];
  if (n.type === "letter" && n.from.trim()) tail.push(`${n.from.trim()}가`);

  const top = PAD + 20;
  const headH = head.length ? lineH * 1.6 : 0;
  const bodyH = bodyLines.length * lineH;
  const tailH = lineH * (tail.length + 0.8);
  const footer = 120;
  const H = Math.max(W, Math.round(top + headH + bodyH + tailH + footer));

  canvas.width = W;
  canvas.height = H;
  ctx.fillStyle = paper.color;
  ctx.fillRect(0, 0, W, H);

  // 줄 노트
  ctx.strokeStyle = paper.line;
  ctx.lineWidth = 2;
  const firstLine = top + headH;
  for (let y = firstLine + lineH; y < H - footer; y += lineH) {
    ctx.beginPath();
    ctx.moveTo(PAD - 20, y + 0.5);
    ctx.lineTo(W - PAD + 20, y + 0.5);
    ctx.stroke();
  }

  ctx.fillStyle = ink;
  ctx.textBaseline = "alphabetic";
  let y = top;
  for (const h of head) {
    ctx.font = h.font;
    ctx.textAlign = h.align;
    ctx.fillText(h.text, h.align === "center" ? W / 2 : PAD, y + lineH * 0.8);
    y += headH;
  }
  ctx.font = `${size}px ${font.family}`;
  ctx.textAlign = center ? "center" : "left";
  y = firstLine;
  for (const line of bodyLines) {
    ctx.fillText(line, center ? W / 2 : PAD, y + lineH - Math.round(lineH * 0.28));
    y += lineH;
  }
  y += lineH * 0.8;
  ctx.textAlign = "right";
  tail.forEach((t, i) => {
    ctx.fillStyle = i === 0 ? faint : ink;
    ctx.font = i === 0 ? `${Math.round(size * 0.8)}px ${font.family}` : `${size}px ${font.family}`;
    ctx.fillText(t, W - PAD, y + lineH - Math.round(lineH * 0.28));
    y += lineH;
  });

  ctx.fillStyle = faint;
  ctx.font = `28px "Gowun Batang", serif`;
  ctx.textAlign = "center";
  ctx.fillText("소록소록", W / 2, H - 56);

  return canvas.toDataURL("image/png");
}
