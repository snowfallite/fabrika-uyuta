import { expect, test } from '@playwright/test';

const CITY_LINE = 'город, выбранный в форме';

test.describe('legal documents', () => {
	for (const path of ['/privacy', '/consent']) {
		test(`AC8: ${path} lists the city among the personal data`, async ({ page }) => {
			const response = await page.goto(path);
			expect(response?.status()).toBe(200);

			await expect(page.locator('main').getByText(CITY_LINE)).toBeVisible();
		});
	}
});
