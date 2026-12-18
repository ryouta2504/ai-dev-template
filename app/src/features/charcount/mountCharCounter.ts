import { countGraphemes } from './countGraphemes';
import { formatCount, formatWarning } from './format';

export function mountCharCounter(root: HTMLElement): void {
  const textarea = document.createElement('textarea');
  textarea.setAttribute('aria-label', '本文');
  const count = document.createElement('p');
  count.dataset.testid = 'charcount-count';
  const warning = document.createElement('p');
  warning.dataset.testid = 'charcount-warning';

  const update = (): void => {
    const n = countGraphemes(textarea.value);
    count.textContent = formatCount(n);
    const message = formatWarning(n);
    if (message === null) {
      warning.textContent = '';
      warning.hidden = true;
    } else {
      warning.textContent = message;
      warning.hidden = false;
    }
  };

  textarea.addEventListener('input', update);
  root.replaceChildren(textarea, count, warning);
  update();
}
