/** 창이 떠 있는 동안 Tab으로 뒤 화면에 넘어가지 않고 창 안에서 돌게 한다 */
export function keepTabInside(e: KeyboardEvent, panel: HTMLElement | null): void {
  if (e.key !== "Tab" || !panel) return;
  const items = [...panel.querySelectorAll<HTMLElement>("a[href], button:not(:disabled), input, textarea, [tabindex='0']")];
  if (items.length === 0) return;
  const first = items[0];
  const last = items[items.length - 1];
  const now = document.activeElement;
  const outside = !panel.contains(now);
  if (e.shiftKey ? outside || now === first : outside || now === last) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  }
}
