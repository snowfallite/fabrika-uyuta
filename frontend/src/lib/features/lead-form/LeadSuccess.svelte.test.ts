import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import LeadSuccess from './LeadSuccess.svelte';

// The real counter would fetch mc.yandex.ru, and unit tests take no network (tech.md, 17).
const trackGoal = vi.hoisted(() => vi.fn());
vi.mock('$lib/components/layout/metrika', () => ({
	trackGoal,
	startMetrika: vi.fn(() => () => undefined)
}));

describe('LeadSuccess', () => {
	it('AC2: the success panel reports one lead goal', async () => {
		await render(LeadSuccess, { onagain: () => undefined });

		expect(trackGoal).toHaveBeenCalledTimes(1);
		expect(trackGoal).toHaveBeenCalledWith('lead_submit');
	});
});
