import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { formatPriceFrom } from './price';

const numRuns = process.env.CI ? 200 : 50;
const NBSP = ' ';
// PositiveIntegerField tops out at the 32-bit signed maximum in Postgres.
const MAX_PRICE = 2_147_483_647;

describe('formatPriceFrom', () => {
	it('AC2: binds the digit groups and the ruble sign with non-breaking spaces', () => {
		expect(formatPriceFrom(25000, 'за погонный метр')).toBe(
			`от${NBSP}25${NBSP}000${NBSP}₽ за${NBSP}погонный метр`
		);
		expect(formatPriceFrom(1500000, '')).toBe(`от${NBSP}1${NBSP}500${NBSP}000${NBSP}₽`);
		expect(formatPriceFrom(900, 'за изделие')).toBe(`от${NBSP}900${NBSP}₽ за${NBSP}изделие`);
	});

	it('AC2: without a unit the line ends at the ruble sign', () => {
		expect(formatPriceFrom(25000, '')).toBe(`от${NBSP}25${NBSP}000${NBSP}₽`);
		expect(formatPriceFrom(25000, '   ')).toBe(`от${NBSP}25${NBSP}000${NBSP}₽`);
	});

	it('AC2: no price and a number below one give an empty line, unit or not', () => {
		expect(formatPriceFrom(null, 'за погонный метр')).toBe('');
		expect(formatPriceFrom(0, '')).toBe('');
		expect(formatPriceFrom(-1, 'за изделие')).toBe('');
	});

	it('AC2: any price from one keeps its digits in order and never breaks inside', () => {
		fc.assert(
			fc.property(fc.integer({ min: 1, max: MAX_PRICE }), fc.string(), (price, unit) => {
				// The unit follows the only plain space; "от N ₽" holds none.
				const [head = ''] = formatPriceFrom(price, unit).split(' ');
				expect(head.startsWith(`от${NBSP}`)).toBe(true);
				expect(head.endsWith(`${NBSP}₽`)).toBe(true);
				expect(head.replace(/\D/g, '')).toBe(String(price));
			}),
			{ numRuns }
		);
	});

	it('AC2: anything below one gives an empty line', () => {
		fc.assert(
			fc.property(fc.integer({ max: 0 }), fc.string(), (price, unit) => {
				expect(formatPriceFrom(price, unit)).toBe('');
			}),
			{ numRuns }
		);
	});
});
