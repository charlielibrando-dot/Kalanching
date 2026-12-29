import { Counts, DENOMINATIONS } from './models';

/** All money is whole pesos (integers). */
export const peso = (n: number): string => `${n < 0 ? '−' : ''}₱${Math.abs(n).toLocaleString('en-PH')}`;
export const MASK = '₱ ••••';
export const sumCounts = (c: Counts): number => DENOMINATIONS.reduce((s, d) => s + d.value * (c[d.id] ?? 0), 0);
/** Floored so 99.9% never shows as reached. Uncapped: cap only the visual bar. */
export const percent = (balance: number, target: number): number => (target > 0 ? Math.floor((balance * 100) / target) : 0);
export const remaining = (balance: number, target: number): number => Math.max(0, target - balance);
export const verdict = (difference: number) => (difference === 0 ? 'SAKTO' : difference > 0 ? 'SOBRA' : 'KULANG');
