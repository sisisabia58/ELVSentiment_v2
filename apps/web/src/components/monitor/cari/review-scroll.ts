export function rememberScroll(readTop: () => number): () => number {
  const top = readTop();
  return () => top;
}