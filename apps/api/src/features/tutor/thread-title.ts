export function formatThreadTitle(question?: string | null): string {
  const collapsed = question?.replace(/\s+/gu, ' ').trim() || 'New chat';
  const characters = Array.from(collapsed);
  return characters.length > 80 ? `${characters.slice(0, 79).join('')}…` : collapsed;
}
