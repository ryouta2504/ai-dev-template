// 雛形（RED 用）。実装は GREEN で書く
export function mountCharCounter(root: HTMLElement): void {
  const textarea = document.createElement('textarea');
  textarea.setAttribute('aria-label', '本文');
  const count = document.createElement('p');
  count.dataset.testid = 'charcount-count';
  const warning = document.createElement('p');
  warning.dataset.testid = 'charcount-warning';
  root.replaceChildren(textarea, count, warning);
}
