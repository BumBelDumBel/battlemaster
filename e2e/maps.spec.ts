import type { Page } from '@playwright/test';
import {
    answer,
    button,
    expect,
    expectPoints,
    getReady,
    join,
    openLobby,
    startFirstRound,
    test,
} from './support/app.ts';
import { battleFile } from './support/battles.ts';

const MAP = {
    type: 'map',
    shape: 'flat',
    section: { type: 'preset', name: 'world' },
    borders: 'countries',
    look: 'basic',
    canMove: true,
};
/** Roughly Colorado. */
const COLORADO = {
    type: 'area',
    name: 'Colorado',
    source: 'osm',
    polygons: [
        [
            [
                [-109.05, 37],
                [-102.05, 37],
                [-102.05, 41],
                [-109.05, 41],
                [-109.05, 37],
            ],
        ],
    ],
};
const PETRA = { type: 'point', lat: 30.3285, lng: 35.4444, name: 'Petra' };

const canvas = (page: Page) => page.getByRole('region', { name: 'Map' });

/** The map is ready as soon as it takes clicks. The position is a share of the free space in the middle. */
async function placePin(page: Page, x: number, y: number): Promise<void> {
    await expect(canvas(page)).toBeVisible();
    const box = await page.locator('.bm-map-scene > div').last().boundingBox();
    if (!box) throw new Error('There is no map');
    await expect(async () => {
        await page.mouse.click(box.x + box.width * x, box.y + box.height * y);
        await expect(button(page, 'Log in answer')).toBeEnabled({ timeout: 500 });
    }).toPass();
}

test('a round on the map', { tag: '@graphics' }, async ({ openApp }, testInfo) => {
    // Drawing the maps without a graphics card can take long.
    test.setTimeout(180_000);
    const requests: string[] = [];
    const file = await battleFile('maps.battle', [
        [
            { question: 'Where is Colorado?', answer: COLORADO, answerType: MAP },
            {
                question: 'Where is Petra?',
                answer: PETRA,
                answerType: { ...MAP, shape: 'globe', look: 'physical', canMove: false },
            },
        ],
    ]);
    const [host, ben, cleo] = await Promise.all([openApp('Host'), openApp('Ben'), openApp('Cleo')]);
    const shot = async (name: string) => {
        for (const [who, page] of [
            ['host', host],
            ['player', ben],
        ] as const) {
            await page.screenshot({ path: testInfo.outputPath(`${name}-${who}.png`) });
        }
    };
    const code = await openLobby(host, file);
    for (const page of [ben, cleo]) {
        await join(page, code, file);
        await getReady(page);
    }
    // Everything has been loaded in the lobby.
    ben.on('request', (request) => {
        if (/^https?:/.test(request.url())) requests.push(request.url());
    });
    await button(host, 'Start battle').click();
    // Rules are only shown if they were switched on.
    await expect(ben.locator('.bm-intro-name')).toBeVisible({ timeout: 15_000 });
    await expect(ben.locator('.bm-intro-rules')).toHaveCount(0);
    await startFirstRound(host);

    await expect(button(ben, 'Log in answer')).toBeDisabled();
    const reset = button(ben.locator('.bm-center'), 'Reset view');
    await expect(reset).toBeVisible();
    await expect(button(host.locator('.bm-map-scene'), 'Reset view')).toBeVisible();
    // Somewhere in America, and somewhere in Africa.
    await placePin(ben, 0.22, 0.52);
    await expect(answer(host, 'Ben')).toContainText('km off');
    await placePin(cleo, 0.55, 0.7);
    await expect(host.locator('.bm-map-pin')).toHaveCount(2);
    // The solution is only visible for the host.
    await shot('answering');
    await button(ben, 'Log in answer').click();
    await expect(ben.getByText('Your pin is logged in.')).toBeVisible();
    // The panel stays as high as before, so that the map does not move.
    await button(host, 'Start timer').click();
    await expect(ben.locator('.bm-countdown')).toBeVisible();
    await shot('logged-in');
    const heightOf = async (page: Page, panel: string) =>
        (await page.locator(`.bm-center ${panel}`).boundingBox())?.height ?? 0;
    expect(await heightOf(ben, '.bm-own-answer')).toBeCloseTo(await heightOf(cleo, 'form'), -1);
    await button(cleo, 'Log in answer').click();
    await expect(cleo.locator('.bm-map-pin')).toHaveCount(1);

    await button(host, 'Close answering').click();
    await button(host, 'Reveal the answer of Ben').click();
    await expect(cleo.locator('.bm-map-pin')).toHaveCount(2);
    await expect(cleo.locator('.bm-map-pin').getByText('Ben')).toBeVisible();
    await button(host, 'Reveal solution').click();
    await expect(cleo.locator('.bm-solution')).toHaveText('Colorado');
    await expect(cleo.getByText('© OpenStreetMap contributors')).toBeVisible();
    await expect(answer(cleo, 'Cleo')).toContainText('km off');
    await expect(ben.getByText('Ben gets the point')).toBeVisible();
    await expectPoints(host, 'Ben', 1);
    await ben.waitForTimeout(1200);
    await expect(reset).toBeVisible();
    await shot('solution');

    await button(host, 'Next round').click();
    await placePin(ben, 0.5, 0.5);
    await placePin(cleo, 0.52, 0.4);
    await ben.waitForTimeout(300);
    await shot('globe');
    // Whatever has been placed counts.
    await button(host, 'Close answering').click();
    await button(host, 'Reveal solution').click();
    await expect(ben.locator('.bm-map-target')).toHaveText('Petra');
    await ben.waitForTimeout(1200);
    await shot('globe-solution');
    expect(requests).toEqual([]);
});

test(
    'pictures, a timer, reloading and other sizes of the screen',
    { tag: '@graphics' },
    async ({ openApp }, testInfo) => {
        const file = await battleFile('sizes.battle', [
            [
                {
                    question: 'Where is this?',
                    pictures: ['a.svg', 'b.svg'],
                    answer: { type: 'point', lat: 52.52, lng: 13.405, radius: 100, name: 'Berlin' },
                    answerType: {
                        ...MAP,
                        section: { type: 'countries', codes: ['DEU'] },
                        borders: 'states',
                        canMove: false,
                        timer: { start: 'first', seconds: 60, autoLogin: true },
                    },
                },
            ],
        ]);
        const [host, ben, cleo] = await Promise.all([openApp('Host'), openApp('Ben'), openApp('Cleo')]);
        const code = await openLobby(host, file);
        for (const page of [ben, cleo]) {
            await join(page, code, file);
            await getReady(page);
        }
        await button(host, 'Start battle').click();
        await startFirstRound(host);

        // Outside of the country, nothing happens.
        await expect(canvas(ben)).toBeVisible();
        await ben.waitForTimeout(500);
        const box = await ben.locator('.bm-map').boundingBox();
        await ben.mouse.click((box?.width ?? 0) * 0.3, (box?.height ?? 0) * 0.45);
        await expect(ben.locator('.bm-map-pin')).toHaveCount(0);
        await placePin(ben, 0.5, 0.5);

        // An enlarged picture covers the map, and can be put back.
        await ben.getByRole('button', { name: 'Enlarge' }).first().click();
        await ben.waitForTimeout(300);
        await ben.screenshot({ path: testInfo.outputPath('enlarged-player.png') });
        await ben.keyboard.press('Escape');

        // The arrow keys move the pin, and it is still there after reloading.
        const pin = ben.locator('.bm-map-pin');
        const before = await pin.boundingBox();
        await canvas(ben).focus();
        await ben.keyboard.press('Shift+ArrowRight');
        await expect.poll(async () => (await pin.boundingBox())?.x).toBeGreaterThan((before?.x ?? 0) + 15);
        const moved = await pin.boundingBox();
        await expect(answer(host, 'Ben')).toContainText('km off');
        await ben.waitForTimeout(500);
        await ben.reload();
        await button(ben, /^Join/).click();
        await button(ben, 'Join').click();
        await expect(pin).toBeVisible({ timeout: 20_000 });
        await expect
            .poll(async () => Math.abs(((await pin.boundingBox())?.x ?? 0) - (moved?.x ?? 0)))
            .toBeLessThan(3);

        await placePin(cleo, 0.6, 0.3);
        await button(cleo, 'Log in answer').click();
        await expect(ben.locator('.bm-countdown')).toBeVisible();
        await ben.screenshot({ path: testInfo.outputPath('timer-player.png') });
        await host.screenshot({ path: testInfo.outputPath('timer-host.png') });

        await ben.setViewportSize({ width: 800, height: 1200 });
        await ben.waitForTimeout(500);
        await ben.screenshot({ path: testInfo.outputPath('portrait-player.png') });
        await ben.setViewportSize({ width: 1100, height: 700 });
        await ben.waitForTimeout(500);
        await ben.screenshot({ path: testInfo.outputPath('small-player.png') });
        await button(host, 'Close answering').click();
        await button(host, 'Reveal solution').click();
        await ben.waitForTimeout(1200);
        await ben.screenshot({ path: testInfo.outputPath('small-solution-player.png') });
    },
);
