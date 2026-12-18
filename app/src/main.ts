import { mountCharCounter } from './features/charcount/mountCharCounter';

const root = document.querySelector<HTMLElement>('#app');
if (root) mountCharCounter(root);
