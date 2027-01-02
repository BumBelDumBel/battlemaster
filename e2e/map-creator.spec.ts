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

        // Nobody could hit the Vatican, so a point is the better choice.
        await page.getByLabel('Search', { exact: true }).fill('vatican');
        await expect(button(page, 'Use Vatican City as a point').first()).toHaveAttribute(
            'data-look',
            'primary',
        );
        await button(page, 'Use Vatican City as an area').first().click();
        await expect(page.getByText('Too small to be hit.', { exact: false })).toBeVisible();
        await page.waitForTimeout(1200);
        await page.locator('.bm-map').screenshot({ path: testInfo.outputPath('dot.png') });
        await button(page, 'Use as a point').click();
        await expect(page.getByText('Too small to be hit.', { exact: false })).toHaveCount(0);
        await expect(name).toHaveValue('Vatican City');
        await expect(coordinates).toHaveValue(/^41\.9/);
        await page.getByLabel('Search', { exact: true }).fill('colorado');
        await button(page, 'Use Colorado as an area').click();

        await page.getByLabel('Section', { exact: true }).selectOption({ label: 'Europe' });
        await expect(page.getByText('The answer is outside of the section of the map.')).toBeVisible();
        await page.getByLabel('Section', { exact: true }).selectOption({ label: 'Single country' });
        await expect(page.getByLabel('Country', { exact: true })).toHaveValue('Germany');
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

test(
    'countries are found by any name, and can be grouped',
    { tag: '@graphics' },
    async ({ openApp }, testInfo) => {
        const page = await openApp('Ada');
        await createMapRound(page);
        const section = page.getByLabel('Section', { exact: true });
        const country = page.getByRole('combobox', { name: 'Country', exact: true });
        const countries = page.getByRole('combobox', { name: 'Countries', exact: true });
        const mainland = page.getByLabel('Mainland only');

        await section.selectOption({ label: 'Single country' });
        await expect(mainland).toHaveCount(0);
        await country.fill('uk');
        await expect(page.getByRole('listbox').getByRole('option').first()).toHaveText('United Kingdom (UK)');
        await page.screenshot({ path: testInfo.outputPath('search.png') });
        await country.press('Enter');
        await expect(country).toHaveValue('United Kingdom');
        await country.fill('usa');
        await page.getByRole('listbox').getByRole('option', { name: 'United States of America' }).click();
        await expect(country).toHaveValue('United States of America');
        await mainland.check({ force: true });
        await expect(mainland).toBeChecked();
        await page.waitForTimeout(500);
        await page.locator('.bm-map').screenshot({ path: testInfo.outputPath('mainland.png') });
        // Escape only closes the list.
        await country.click();
        await expect(page.getByRole('listbox')).toBeVisible();
        await country.press('Escape');
        await expect(page.getByRole('listbox')).toHaveCount(0);

        await section.selectOption({ label: 'Country grouping' });
        await page.getByRole('radio', { name: 'Benelux' }).check({ force: true });
        // Three islands in the Caribbean belong to the Netherlands.
        await expect(mainland).not.toBeChecked();
        for (const name of ['Belgium', 'Netherlands', 'Luxembourg']) {
            await expect(button(page, `Remove ${name}`)).toBeVisible();
        }
        await countries.fill('germ');
        await countries.press('Enter');
        await expect(button(page, 'Remove Germany')).toBeVisible();
        await countries.press('Escape');
        await expect(page.getByRole('radio', { name: 'Benelux' })).not.toBeChecked();
        await page.waitForTimeout(500);
        await page.screenshot({ path: testInfo.outputPath('grouping.png'), fullPage: true });
        // It stays a grouping, even with a single country.
        for (const name of ['Belgium', 'Netherlands', 'Luxembourg'])
            await button(page, `Remove ${name}`).click();
        await expect(section).toHaveValue('grouping');
        await expect(mainland).toHaveCount(0);
        await expect(button(page, 'Remove Germany')).toBeDisabled();
    },
);

test('the flat world map has no end to the sides', { tag: '@graphics' }, async ({ openApp }, testInfo) => {
    const page = await openApp('Ada');
    await createMapRound(page);
    const map = page.locator('.bm-map');
    const coordinates = page.getByLabel('Coordinates');
    const longitude = async () => Number((await coordinates.inputValue()).split(', ')[1]);
    const drag = async (from: { x: number; y: number }, by: number) => {
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(from.x + by, from.y, { steps: 10 });
        // Otherwise, the map would continue to move.
        await page.waitForTimeout(300);
        await page.mouse.up();
        await page.waitForTimeout(300);
    };
    await clickMap(page, 0.5, 0.4);
    await expect(coordinates).toHaveValue(/\d/);
    const before = await longitude();
    const worldSize = await map.evaluate((element) =>
        parseFloat(element.style.getPropertyValue('--map-world-size')),
    );
    const box = await map.boundingBox();
    if (!box) throw new Error('There is no map');
    expect(worldSize).toBeLessThan(box.width);

    // Once around the world, everything looks the same, and the solution is still there.
    const start = { x: box.x + 60, y: box.y + box.height * 0.7 };
    await drag(start, worldSize);
    await page.screenshot({ path: testInfo.outputPath('endless.png') });
    await clickMap(page, 0.5, 0.4);
    expect(Math.abs((await longitude()) - before)).toBeLessThan(1);
    await drag(start, worldSize / 4);
    await clickMap(page, 0.5, 0.4);
    expect(Math.abs((await longitude()) - (before - 90))).toBeLessThan(1);

    // Every repetition of the solution can be moved.
    await clickMap(page, 0.1, 0.4);
    const left = await longitude();
    const star = page.locator('.bm-map-target');
    const boxes = await Promise.all(
        (await star.locator('[data-copy] svg').all()).map((copy) => copy.boundingBox()),
    );
    const copy = boxes.find((other) => other && other.x > box.x + 20 && other.x < box.x + box.width - 100);
    if (!copy) throw new Error('The solution is only visible once');
    await drag({ x: copy.x + copy.width / 2, y: copy.y + copy.height / 2 }, worldSize / 12);
    expect(Math.abs((await longitude()) - (left + 30))).toBeLessThan(1);
});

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
