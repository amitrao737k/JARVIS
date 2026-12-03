// [JARVIS-V2-AGENT]: Shared execution mode badge styling for ZERO-API LOCAL / OLLAMA LOCAL / GEMINI AGENT cards
export function getExecutionModeBadgeClass(mode = '') {
  const upper = String(mode).toUpperCase();
  if (upper.includes('ZERO-API')) {
    return 'text-emerald-300 bg-emerald-500/15 border-emerald-500/35';
  }
  if (upper.includes('OLLAMA')) {
    return 'text-amber-300 bg-amber-500/15 border-amber-500/35';
  }
  return 'text-sky-300 bg-sky-500/15 border-sky-500/35';
}
