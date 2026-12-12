import { nbsp } from './typo';

const NBSP = String.fromCharCode(160);

/**
 * The from-price of a direction (tech.md 10.4, v25): 25000, 'за погонный метр' gives
 * «от 25 000 ₽ за погонный метр». "от N ₽" never breaks across lines; no price gives ''.
 */
export function formatPriceFrom(from: number | null, unit: string): string {
	if (from === null || !Number.isSafeInteger(from) || from < 1) return '';
	const digits = String(from).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
	const price = `от${NBSP}${digits}${NBSP}₽`;
	const tail = unit.trim();
	return tail ? `${price} ${nbsp(tail)}` : price;
}
