import type { Page } from '@playwright/test';
import { button, expect, test } from './support/app.ts';

/** Opens a new round with a map. */
async function createMapRound(page: Page): Promise<void> {
    await button(page, /^Create/).click();
    await page.getByLabel('Name of the new battle').fill('Maps');
    await button(page, 'Create new battle').click();
    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    await button(page, 'Add round').click();
    await page.getByRole('radio', { name: 'Map', exact: true }).check();
    await expect(page.getByRole('region', { name: 'Map' })).toBeVisible();
}

/** The position is a share of the size of the map. */
async function clickMap(page: Page, x: number, y: number): Promise<void> {
    const map = page.locator('.bm-map');
    await map.scrollIntoViewIfNeeded();
    const box = await map.boundingBox();
    if (!box) throw new Error('There is no map');
    await page.mouse.click(box.x + box.width * x, box.y + box.height * y);
}

test(
    'places are chosen by clicking, writing and drawing',
    { tag: '@graphics' },
    async ({ openApp }, testInfo) => {
        const page = await openApp('Ada');
        await createMapRound(page);
        const name = page.getByLabel('Name of the place');
        const coordinates = page.getByLabel('Coordinates');

        await clickMap(page, 0.5, 0.5);
        await expect(coordinates).toHaveValue(/^-?[\d.]+, -?[\d.]+$/);
        await coordinates.fill('30.3285, 35.4444');
        await coordinates.press('Enter');
        await page.getByLabel('Radius (km)').fill('500');
        await name.fill('Petra');
        await expect(page.locator('.bm-map-target')).toHaveText('Petra');
        await page.screenshot({ path: testInfo.outputPath('point.png'), fullPage: true });

        // Whatever is part of the app is found while typing.
        await page.getByLabel('Search', { exact: true }).fill('colorado');
        await button(page, 'Use Colorado as an area').click();
        await expect(name).toHaveValue('Colorado');
        await expect(coordinates).toHaveValue('');

        await page.getByLabel('Section', { exact: true }).selectOption({ label: 'Europe' });
        await expect(page.getByText('The answer is outside of the section of the map.')).toBeVisible();
        await page.getByLabel('Section', { exact: true }).selectOption({ label: 'Single country' });
        await expect(page.getByLabel('Country', { exact: true })).toHaveValue('DEU');
        await expect(page.getByText(/so nobody could hit it/)).toBeVisible();

        await button(page, 'Remove answer').click();
        await page.getByRole('radio', { name: 'States', exact: true }).check();
        await page.waitForTimeout(500);
        await clickMap(page, 0.5, 0.5);
        await expect(name).toHaveValue(/\w+/);
        await page.screenshot({ path: testInfo.outputPath('state.png'), fullPage: true });

        await page.getByRole('radio', { name: 'Draw a shape' }).check();
        await clickMap(page, 0.4, 0.3);
        await clickMap(page, 0.6, 0.3);
        await clickMap(page, 0.6, 0.7);
        await clickMap(page, 0.4, 0.7);
        await expect(page.locator('.bm-map-corner')).toHaveCount(4);
        await page.locator('.bm-map-corner').first().click();
        await expect(page.getByText('Drag corners to move them', { exact: false })).toBeVisible();
        await expect(page.locator('.bm-map-corner')).toHaveCount(4);
        await clickMap(page, 0.65, 0.5);
        await expect(page.locator('.bm-map-corner')).toHaveCount(5);
        await page.screenshot({ path: testInfo.outputPath('drawing.png'), fullPage: true });
        await page.locator('.bm-map-corner').nth(2).click();
        await expect(page.locator('.bm-map-corner')).toHaveCount(4);
        await button(page, 'Undo (Ctrl+Z)').click();
        await expect(page.locator('.bm-map-corner')).toHaveCount(5);

        await button(page, 'Use visible section').click();
        await expect(page.getByLabel('Section', { exact: true })).toHaveValue('bounds');
    },
);

test('OpenStreetMap is only asked with the button', { tag: '@graphics' }, async ({ openApp }) => {
    const page = await openApp('Ada');
    const requests: string[] = [];
    // The tests must not use the real service.
    await page.route('https://nominatim.openstreetmap.org/**', async (route) => {
        requests.push(new URL(route.request().url()).searchParams.get('q') ?? '');
        await route.fulfill({
            headers: { 'access-control-allow-origin': '*' },
            json: [
                {
                    place_id: 1,
                    lat: '30.3285',
                    lon: '35.4444',
                    name: 'Petra',
                    display_name: 'Petra, Jordan',
                    addresstype: 'tourism',
                    geojson: { type: 'Point', coordinates: [35.4444, 30.3285] },
                },
            ],
        });
    });
    await createMapRound(page);
    await page.getByLabel('Search', { exact: true }).pressSequentially('Petra');
    await page.waitForTimeout(300);
    expect(requests).toEqual([]);
    await button(page, 'Search in OpenStreetMap').click();
    await expect(page.getByText('© OpenStreetMap contributors')).toBeVisible();
    await button(page, 'Use Petra as a point').click();
    await expect(page.getByLabel('Coordinates')).toHaveValue('30.3285, 35.4444');
    await expect(page.getByLabel('Name of the place')).toHaveValue('Petra');
    expect(requests).toEqual(['Petra']);
});
