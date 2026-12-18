export const LIMIT = 140;

export function formatCount(count: number): string {
  return `${count} / ${LIMIT}`;
}

export function formatWarning(count: number): string | null {
  return count > LIMIT ? `上限を ${count - LIMIT} 文字超えています` : null;
}
