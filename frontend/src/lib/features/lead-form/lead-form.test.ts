import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { LEAD_FIELDS } from '$lib/content/lead-form';
import { cityOptions } from './lead-form';

const OTHER = LEAD_FIELDS.city.other;
const runs = { numRuns: process.env.CI ? 200 : 50 };

describe('cityOptions', () => {
	it('AC1: the admin cities keep their order and the other-city option closes the list', () => {
		fc.assert(
			fc.property(fc.array(fc.string({ maxLength: 20 }), { maxLength: 8 }), (cities) => {
				const options = cityOptions(cities);
				const wanted = [...new Set(cities.map((city) => city.trim()))].filter(
					(city) => city && city !== OTHER
				);

				expect(options.map((option) => option.value)).toEqual(
					wanted.length === 0 ? [] : [...wanted, OTHER]
				);
				expect(options.map((option) => option.label)).toEqual(
					options.map((option) => option.value)
				);
			}),
			runs
		);
	});

	it('AC1: the list holds no blank and no repeated city, and never throws', () => {
		fc.assert(
			fc.property(
				fc.array(fc.oneof(fc.string({ maxLength: 20 }), fc.constant(OTHER)), { maxLength: 8 }),
				(cities) => {
					const values = cityOptions(cities).map((option) => option.value);

					expect(values.filter((value) => value === OTHER)).toHaveLength(
						values.length === 0 ? 0 : 1
					);
					expect(values.every((value) => value === value.trim() && value)).toBe(true);
					expect(new Set(values).size).toBe(values.length);
				}
			),
			runs
		);
	});

	it('AC1: an empty admin list gives no options at all', () => {
		expect(cityOptions([])).toEqual([]);
		expect(cityOptions(['', '   '])).toEqual([]);
	});

	it('AC1: the cities of the admin come through as the form offers them', () => {
		expect(cityOptions(['Вологда', 'Череповец'])).toEqual([
			{ value: 'Вологда', label: 'Вологда' },
			{ value: 'Череповец', label: 'Череповец' },
			{ value: OTHER, label: OTHER }
		]);
	});
});
