import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { ProductOption } from '$lib/types';
import LeadForm from './LeadForm.svelte';

// The real counter would fetch mc.yandex.ru, and unit tests take no network (tech.md, 17).
const trackGoal = vi.hoisted(() => vi.fn());
vi.mock('$lib/components/layout/metrika', () => ({
	trackGoal,
	startMetrika: vi.fn(() => () => undefined)
}));

const OPTIONS: ProductOption[] = [
	{ value: 'kitchens', label: 'Кухни под заказ' },
	{ value: 'kids-rooms', label: 'Детские комнаты' }
];
const CITIES = ['Вологда', 'Череповец'];

function props(extra: Record<string, unknown> = {}) {
	return {
		idPrefix: 'test',
		options: OPTIONS,
		cities: CITIES,
		phone: '+79990000001',
		phoneDisplay: '+7 (999) 000-00-01',
		...extra
	};
}

function kindSelect(container: HTMLElement): HTMLSelectElement {
	const select = container.querySelector<HTMLSelectElement>('select[name="product"]');
	if (select === null) throw new Error('the kind select is missing');
	return select;
}

function citySelect(container: HTMLElement): HTMLSelectElement {
	const select = container.querySelector<HTMLSelectElement>('select[name="city"]');
	if (select === null) throw new Error('the city select is missing');
	return select;
}

describe('LeadForm', () => {
	it('AC1: the city list holds the admin cities in order, the other-city option last', async () => {
		const screen = await render(LeadForm, props());

		const entries = [...citySelect(screen.container).options].map((option) => [
			option.value,
			option.textContent
		]);

		expect(entries).toEqual([
			['', 'Выберите'],
			['Вологда', 'Вологда'],
			['Череповец', 'Череповец'],
			['Другой город', 'Другой город']
		]);
	});

	it('AC1: an empty city list takes the field off the form', async () => {
		const screen = await render(LeadForm, props({ cities: [] }));

		expect(screen.container.querySelector('select[name="city"]')).toBeNull();
	});

	it('AC2: the kind list holds the categories the API sent, in their order', async () => {
		const screen = await render(LeadForm, props());

		const entries = [...kindSelect(screen.container).options].map((option) => [
			option.value,
			option.textContent
		]);

		expect(entries).toEqual([
			['', 'Выберите'],
			['kitchens', 'Кухни под заказ'],
			['kids-rooms', 'Детские комнаты']
		]);
	});

	it('AC8: a kind from the list starts selected', async () => {
		const screen = await render(LeadForm, props({ product: 'kids-rooms' }));

		expect(kindSelect(screen.container).value).toBe('kids-rooms');
	});

	it('AC8: a kind the list does not offer leaves the placeholder', async () => {
		const screen = await render(LeadForm, props({ product: 'spaceship' }));

		expect(kindSelect(screen.container).value).toBe('');
	});

	it('AC9: without published categories only the placeholder is left', async () => {
		const screen = await render(LeadForm, props({ options: [], product: 'kitchens' }));

		const select = kindSelect(screen.container);
		expect([...select.options].map((option) => option.value)).toEqual(['']);
		expect(select.value).toBe('');
	});

	// The no-JS path: the action answers, the page reloads and the server renders the panel.
	it('AC2: a success rendered by the server reports one lead goal', async () => {
		await render(LeadForm, props({ result: { success: true } }));

		expect(trackGoal).toHaveBeenCalledTimes(1);
		expect(trackGoal).toHaveBeenCalledWith('lead_submit');
	});
});
