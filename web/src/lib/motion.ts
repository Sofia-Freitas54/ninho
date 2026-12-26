/** Tempo da animação de saída, ou 0 para quem pede menos movimento (e nos testes, sem matchMedia). */
export function exitDelay(ms: number): number {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 0;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms;
}
