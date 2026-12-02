export async function collectCursorPages<T>(
  read: (cursor?: string) => Promise<{ items: T[]; nextCursor: string | null }>,
  active: () => boolean = () => true,
) {
  const items: T[] = [],
    seen = new Set<string>();
  let cursor: string | undefined;
  do {
    if (!active()) return null;
    const page = await read(cursor);
    if (!active()) return null;
    items.push(...page.items);
    if (!page.nextCursor) return items;
    if (seen.has(page.nextCursor))
      throw Error("목록을 끝까지 확인하지 못했습니다. 다시 불러와 주세요.");
    seen.add(page.nextCursor);
    cursor = page.nextCursor;
  } while (active());
  return null;
}
