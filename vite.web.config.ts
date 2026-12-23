import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/** 일반 웹(GitHub Pages)용 빌드. 토스용 빌드(vite.config.ts → dist)와 섞이지 않는다 */
const SITE = "https://sohee9010.github.io/soroksorok/";
const TITLE = "소록소록 — 하루 한 단어, 감정 기록";
const DESCRIPTION = "예쁘지만 잘 쓰지 않던 우리말을 매일 하나씩. 뭉뚱그린 마음을 더 꼭 맞는 말로 적어 봐요.";

const webHead = (): Plugin => ({
  name: "sorok-web-head",
  transformIndexHtml: (html) => ({
    html: html
      .replace(/<title>.*<\/title>/, `<title>${TITLE}</title>`)
      // 웹에서는 글자를 키워 볼 수 있게 확대를 막지 않는다
      .replace(", maximum-scale=1, user-scalable=no", "")
      .replace("#f7f3ea", "#fbf7f0"),
    tags: [
      { tag: "meta", attrs: { name: "description", content: DESCRIPTION } },
      { tag: "link", attrs: { rel: "icon", type: "image/png", href: "./logo.png" } },
      { tag: "link", attrs: { rel: "canonical", href: SITE } },
      { tag: "meta", attrs: { property: "og:type", content: "website" } },
      { tag: "meta", attrs: { property: "og:url", content: SITE } },
      { tag: "meta", attrs: { property: "og:title", content: TITLE } },
      { tag: "meta", attrs: { property: "og:description", content: DESCRIPTION } },
      { tag: "meta", attrs: { property: "og:image", content: `${SITE}logo.png` } },
    ].map((t) => ({ ...t, injectTo: "head" as const })),
  }),
});

export default defineConfig({
  base: "./",
  publicDir: "web-public",
  plugins: [react(), webHead()],
  build: { outDir: "dist-web", emptyOutDir: true },
});
