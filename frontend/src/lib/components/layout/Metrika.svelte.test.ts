import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Metrika from './Metrika.svelte';

// The real loader would fetch mc.yandex.ru, and unit tests take no network (tech.md, 17).
const startMetrika = vi.hoisted(() => vi.fn(() => () => undefined));
const trackGoal = vi.hoisted(() => vi.fn());
vi.mock('./metrika', () => ({ startMetrika, trackGoal }));

// The component sees the mock above, so the goal itself is checked against the real module.
const metrika = await vi.importActual<typeof import('./metrika')>('./metrika');

type Ym = (...args: unknown[]) => void;
const windowWithYm = () => window as unknown as { ym?: Ym };

/** A link for the delegated handler; it also keeps the test browser off the tel: address. */
function link(href: string, label: string): HTMLAnchorElement {
	const anchor = document.createElement('a');
	anchor.href = href;
	anchor.textContent = label;
	anchor.addEventListener('click', (event) => event.preventDefault());
	document.body.append(anchor);
	return anchor;
}

describe('Metrika', () => {
	beforeEach(() => {
		startMetrika.mockClear();
		trackGoal.mockClear();
	});

	afterEach(() => {
		document.querySelectorAll('body > a').forEach((anchor) => anchor.remove());
	});

	it('AC7: an empty counter id loads nothing', async () => {
		const screen = await render(Metrika, { id: '' });
		expect(startMetrika).not.toHaveBeenCalled();
		expect(screen.container.innerHTML).not.toContain('yandex');
	});

	it('AC7: a counter id starts the tag with that number', async () => {
		await render(Metrika, { id: '12345678' });
		expect(startMetrika).toHaveBeenCalledWith(12345678);
	});

	it('AC7: a non-numeric id loads nothing', async () => {
		await render(Metrika, { id: 'not-a-number' });
		expect(startMetrika).not.toHaveBeenCalled();
	});

	it('AC3: a click on a tel: link reports the phone goal', async () => {
		await render(Metrika, { id: '12345678' });

		link('tel:+79990000001', '+7 (999) 000-00-01').click();

		expect(trackGoal).toHaveBeenCalledTimes(1);
		expect(trackGoal).toHaveBeenCalledWith('phone_click');
	});

	it('AC3: a click on any other link reports nothing', async () => {
		await render(Metrika, { id: '12345678' });

		link('/catalog/kitchens', 'Кухни под заказ').click();

		expect(trackGoal).not.toHaveBeenCalled();
	});

	it('AC3: a click on the icon inside a tel: link counts once', async () => {
		await render(Metrika, { id: '12345678' });
		const icon = document.createElement('span');
		link('tel:+79990000001', '').append(icon);

		icon.click();

		expect(trackGoal).toHaveBeenCalledTimes(1);
		expect(trackGoal).toHaveBeenCalledWith('phone_click');
	});

	it('AC4: without a counter a tel: click reports nothing', async () => {
		await render(Metrika, { id: '' });

		link('tel:+79990000001', '+7 (999) 000-00-01').click();

		expect(trackGoal).not.toHaveBeenCalled();
	});
});

describe('trackGoal', () => {
	const TAG_SRC = 'https://mc.yandex.ru/metrika/tag.js';
	const COUNTER = 12345678;

	let calls: unknown[][] = [];
	let loaded: string[] = [];
	let stop: (() => void) | null = null;

	/** Stands in for the script tag: the module must take a loader, or the test hits the network. */
	const load = (src: string) => {
		loaded.push(src);
		return () => undefined;
	};

	beforeEach(() => {
		calls = [];
		loaded = [];
		stop = null;
		windowWithYm().ym = (...args: unknown[]) => calls.push(args);
	});

	afterEach(() => {
		stop?.();
		delete windowWithYm().ym;
	});

	it('AC1: a goal before the counter starts goes nowhere', () => {
		metrika.trackGoal('lead_submit');

		expect(calls).toEqual([]);
	});

	it('AC1: a running counter reports the goal with its number', () => {
		stop = metrika.startMetrika(COUNTER, load);

		metrika.trackGoal('lead_submit');

		expect(loaded).toEqual([TAG_SRC]);
		expect(calls.at(-1)).toEqual([COUNTER, 'reachGoal', 'lead_submit']);
	});

	// An ad blocker removes the queue the snippet left behind; the goal must not break the page.
	it('AC1: a goal with the counter queue gone throws nothing', () => {
		stop = metrika.startMetrika(COUNTER, load);
		delete windowWithYm().ym;

		expect(() => metrika.trackGoal('phone_click')).not.toThrow();
	});

	it('AC1: a goal after the counter stops goes nowhere', () => {
		stop = metrika.startMetrika(COUNTER, load);
		stop();
		stop = null;
		const sent = calls.length;

		metrika.trackGoal('phone_click');

		expect(calls).toHaveLength(sent);
	});
});
