import type { Page } from '@playwright/test';
import {
    button,
    createBattle,
    expect,
    expectPoints,
    getReady,
    join,
    openLobby,
    startFirstRound,
    test,
} from './support/app.ts';
import { battleFile, PICTURE_FILE } from './support/battles.ts';

/** Clicks on a position of the picture, both from 0 to 1. */
async function clickPicture(page: Page, x: number, y: number) {
    const box = await page.locator('.bm-image-map img').first().boundingBox();
    if (!box) throw new Error('There is no picture');
    await page.mouse.click(box.x + x * box.width, box.y + y * box.height);
}

test('pins are placed on a picture, and the solution is shown on top of it', async ({
    openApp,
}, testInfo) => {
    const answerType = { type: 'imagePin', image: 'city.svg', solutionImage: 'answer.svg', ratio: 1.5 };
    const file = await battleFile('image.battle', [
        [
            {
                question: 'Where is the tower?',
                pictures: ['tower.svg'],
                answerType,
                answer: { type: 'point', x: 0.5, y: 0.5, radius: 0.1, name: 'Tower' },
            },
        ],
    ]);
    const [host, ben, cleo] = await Promise.all([openApp('Host'), openApp('Ben'), openApp('Cleo')]);
    const code = await openLobby(host, file);
    for (const player of [ben, cleo]) {
        await join(player, code, file);
        await getReady(player);
    }
    await button(host, 'Start battle').click();
    await startFirstRound(host);
    const shot = async (name: string) => {
        await host.screenshot({ path: testInfo.outputPath(`${name}-host.png`) });
        await ben.screenshot({ path: testInfo.outputPath(`${name}-player.png`) });
    };

    await expect(ben.locator('.bm-image-map img')).toBeVisible();
    await expect(button(ben, 'Log in answer')).toBeDisabled();
    await clickPicture(ben, 0.45, 0.5);
    // The whole picture is moved, and not the pin.
    const picture = ben.locator('.bm-image-map');
    await picture.hover();
    await shot('placed');
    const before = await ben.locator('.bm-image-map img').boundingBox();
    await ben.mouse.wheel(0, -300);
    await expect
        .poll(async () => (await ben.locator('.bm-image-map img').boundingBox())?.width)
        .toBeCloseTo(2 * (before?.width ?? 0), -1);
    await shot('zoomed');
    await button(ben, 'Reset view').click();
    await picture.focus();
    await ben.keyboard.press('ArrowRight');
    await button(ben, 'Log in answer').click();
    await clickPicture(cleo, 0.9, 0.2);
    await expect(cleo.locator('.bm-image-pin')).toHaveCount(1);
    await expect(cleo.locator('.bm-image-target')).toHaveCount(0);
    await button(cleo, 'Log in answer').click();
    await expect(host.locator('.bm-image-pin')).toHaveCount(2);

    await button(host, 'Close answering').click();
    await button(host, 'Reveal solution').click();
    await expectPoints(cleo, 'Ben', 1);
    await expect(ben.locator('.bm-image-map img')).toHaveCount(2);
    await expect(ben.locator('.bm-image-pin')).toHaveCount(2);
    await expect(ben.locator('.bm-solution')).toContainText('Tower');
    await shot('solution');
    await button(ben, 'Show original').click();
    await expect(ben.locator('.bm-image-map img')).toHaveCount(1);
});

test('a solution is marked on a picture', async ({ openApp }, testInfo) => {
    const page = await openApp('Ada');
    await createBattle(page, 'Picture');
    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    await button(page, 'Add round').click();
    await page.getByRole('radio', { name: 'Pin on an image' }).check();
    const choose = async (label: string) => {
        const chooser = page.waitForEvent('filechooser');
        await page.getByRole('group', { name: label }).getByRole('button').first().click();
        await (await chooser).setFiles(PICTURE_FILE);
    };
    await choose('Picture to place pins on');
    await page.locator('.bm-image-map').scrollIntoViewIfNeeded();
    await clickPicture(page, 0.3, 0.4);
    await page.getByLabel('Radius (%)').fill('5');
    await expect(page.locator('.bm-image-target svg')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('point.png') });

    await page.getByRole('radio', { name: 'Draw shapes' }).check();
    for (const [x, y] of [
        [0.5, 0.2],
        [0.8, 0.2],
        [0.8, 0.6],
        [0.5, 0.2],
    ] as const) {
        await clickPicture(page, x, y);
    }
    // Closed, so there is an answer again, and the point is gone.
    await expect(button(page, 'Start over')).toHaveCount(0);
    await expect(page.getByLabel('Radius (%)')).toHaveCount(0);
    await clickPicture(page, 0.65, 0.2);
    await expect(page.locator('.bm-image-corner')).toHaveCount(4);
    await page.screenshot({ path: testInfo.outputPath('shape.png') });
});
