import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { SiteSettings } from '$lib/types';
import Contacts from './Contacts.svelte';

const empty: SiteSettings = {
	phone: '',
	phone_display: '',
	max_phone: '',
	max_phone_display: '',
	vk_url: '',
	email: '',
	city: '',
	address: '',
	work_hours: '',
	map_url: '',
	social_links: [],
	service_cities: [],
	product_options: []
};

describe('Contacts', () => {
	it('AC3: empty settings leave no contact cards, labels or undefined', async () => {
		const screen = await render(Contacts, { settings: empty });
		const text = screen.container.textContent ?? '';
		for (const label of [
			'Телефон',
			'ВКонтакте',
			'MAX',
			'Email',
			'Адрес',
			'Часы работы',
			'Города работы',
			'Открыть на карте'
		]) {
			expect(text).not.toContain(label);
		}
		expect(text).not.toContain('undefined');
		expect(screen.container.querySelector('a[href^="tel:"], a[href^="mailto:"]')).toBeNull();
		await expect.element(screen.getByRole('link', { name: 'Заказать мебель' })).toBeVisible();
	});

	it('AC3: shows only the filled fields', async () => {
		const screen = await render(Contacts, {
			settings: { ...empty, address: 'Вологда', work_hours: 'Пн–Пт, 9:00–18:00' }
		});
		await expect.element(screen.getByText('Вологда')).toBeVisible();
		await expect.element(screen.getByText('Пн–Пт, 9:00–18:00')).toBeVisible();
		expect(screen.container.textContent).not.toContain('Телефон');
		expect(screen.container.textContent).not.toContain('Открыть на карте');
	});

	it('AC2: the phone is a tel: link with E.164 and display text', async () => {
		const screen = await render(Contacts, {
			settings: {
				...empty,
				phone: '+78172000000',
				phone_display: '+7 (817) 200-00-00',
				address: 'Вологда',
				map_url: 'https://yandex.ru/maps/?text=Vologda',
				social_links: [{ label: 'Одноклассники', url: 'https://ok.ru/' }]
			}
		});
		await expect
			.element(screen.getByRole('link', { name: '+7 (817) 200-00-00' }))
			.toHaveAttribute('href', 'tel:+78172000000');
		await expect
			.element(screen.getByRole('link', { name: 'Открыть на карте' }))
			.toHaveAttribute('href', 'https://yandex.ru/maps/?text=Vologda');
		await expect.element(screen.getByRole('link', { name: 'Одноклассники' })).toBeVisible();
	});

	it('the VK card links to the page from the settings', async () => {
		const screen = await render(Contacts, {
			settings: { ...empty, vk_url: 'https://vk.com/fabrikauyuta' }
		});
		const link = screen.getByRole('link', { name: 'ВКонтакте' });
		await expect.element(link).toHaveAttribute('href', 'https://vk.com/fabrikauyuta');
		await expect.element(link).toHaveAttribute('target', '_blank');
		await expect.element(link).toHaveAttribute('rel', 'noopener external');
	});

	it('shows the MAX number as text, not as a link', async () => {
		const screen = await render(Contacts, {
			settings: { ...empty, max_phone: '+79990000001', max_phone_display: '+7 (999) 000-00-01' }
		});
		await expect.element(screen.getByText('MAX')).toBeVisible();
		await expect.element(screen.getByText('+7 (999) 000-00-01')).toBeVisible();
		expect(screen.container.querySelector('a[href*="79990000001"]')).toBeNull();
	});

	it('AC3: the cities card lists the cities of work from the admin', async () => {
		const screen = await render(Contacts, {
			settings: { ...empty, service_cities: ['Вологда', 'Череповец', 'Вельск'] }
		});
		await expect.element(screen.getByText('Города работы')).toBeVisible();
		await expect.element(screen.getByText('Вологда, Череповец, Вельск')).toBeVisible();
	});
});
