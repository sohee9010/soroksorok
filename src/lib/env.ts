/** 토스 앱 안인지. 토스 밖(일반 웹)에서는 SDK 함수가 바로 오류를 낸다 */
export function inToss(): boolean {
  return (window as { ReactNativeWebView?: unknown }).ReactNativeWebView != null;
}

/**
 * 일반 웹에서 열렸으면 html에 web 표시를 단다.
 * 넓은 화면용 스타일은 모두 이 표시 아래(:global(.web))에만 있어서 토스 앱 화면은 바뀌지 않는다.
 */
export function markWeb(): void {
  if (!inToss()) document.documentElement.classList.add("web");
}

export function isWeb(): boolean {
  return document.documentElement.classList.contains("web");
}
