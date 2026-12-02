export function extractJson(text: string): string {
  // Simplified: just drop the fences.
  return text.replace(/```(?:json)?/gi, '').trim();
}
