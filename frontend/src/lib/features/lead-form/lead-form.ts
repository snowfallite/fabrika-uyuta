import { LEAD_FIELDS } from '$lib/content/lead-form';
import type { LeadFormErrors } from '$lib/domain/lead-errors';

/** Values the form sends back on failure; honeypot and source stay out. */
export type LeadValues = {
	name: string;
	phone: string;
	product: string;
	/** v22: the city picked in the form, "" while the admin lists none. */
	city: string;
	dimensions: string;
	comment: string;
	consent: boolean;
};

export type LeadFailure = {
	values: LeadValues;
	errors: LeadFormErrors;
	status?: 'throttled' | 'unavailable';
};

export type LeadResult = { success: true } | LeadFailure;

/** Form order: the first of these with an error takes focus. */
const FIELD_ORDER = [
	'name',
	'phone',
	'product',
	'city',
	'dimensions',
	'comment',
	'consent'
] as const;

export function firstInvalid(errors: LeadFormErrors) {
	return FIELD_ORDER.find((field) => errors[field]);
}

/**
 * City list of the form: the cities of the admin, then the one option the form owns
 * (tech.md, 12.1, v22). An empty admin list gives an empty list, and the field goes away.
 * "Другой город" is dropped from the admin side so it cannot show up twice.
 */
export function cityOptions(cities: string[]): { value: string; label: string }[] {
	const other = LEAD_FIELDS.city.other;
	const names = cities.map((city) => city.trim()).filter((city) => city && city !== other);
	const unique = [...new Set(names)];
	if (unique.length === 0) return [];
	return [...unique, other].map((city) => ({ value: city, label: city }));
}

export const EMPTY_VALUES: LeadValues = {
	name: '',
	phone: '',
	product: '',
	city: '',
	dimensions: '',
	comment: '',
	consent: false
};

const text = (data: FormData, key: string) => {
	const value = data.get(key);
	return typeof value === 'string' ? value : '';
};

export function readLeadForm(data: FormData) {
	return {
		values: {
			name: text(data, 'name'),
			phone: text(data, 'phone'),
			product: text(data, 'product'),
			city: text(data, 'city'),
			dimensions: text(data, 'dimensions'),
			comment: text(data, 'comment'),
			consent: data.get('consent') === 'on'
		} satisfies LeadValues,
		website: text(data, 'website'),
		sourceUrl: text(data, 'source_url').slice(0, 2000)
	};
}
