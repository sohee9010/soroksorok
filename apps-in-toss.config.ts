import { defineConfig } from "@apps-in-toss/web-framework/config";

export default defineConfig({
  // 앱인토스 콘솔에 등록한 appName과 정확히 일치해야 한다
  appName: "sorok-diary",
  webView: {},
  permissions: [],
  webBundleDir: "dist",
});
