import type { Page } from '@playwright/test';
import {
    button,
    buzz,
    endRound,
    expect,
    getReady,
    join,
    openLobby,
    startFirstRound,
    test,
} from './support/app.ts';
import { battleFile, BUZZER } from './support/battles.ts';

const canvas = (page: Page) => page.locator('.bm-question-image canvas');
const pixelsOf = (page: Page) => canvas(page).evaluate((element: HTMLCanvasElement) => element.toDataURL());

test(
    'an image with effects gets clearer for everyone in the same way',
    { tag: '@graphics' },
    async ({ openApp }, testInfo) => {
        const file = await battleFile(
            'effects.battle',
            [
                [
                    {
                        question: 'Who?',
                        media: [{ type: 'image', value: 'who.svg' }],
                        answer: 'Me',
                        answerType: BUZZER,
                    },
                    {
                        question: 'And now?',
                        media: [
                            {
                                type: 'image',
                                value: 'who.svg',
                                effects: [{ type: 'blur', offset: 0, length: 1, strength: 100 }],
                            },
                        ],
                        answer: 'You',
                        answerType: BUZZER,
                    },
                ],
            ],
            0,
            0,
            {
                media: {
                    effects: [
                        { type: 'puzzle', offset: 0, length: 60, strength: 100, pieces: 'small' },
                        { type: 'move', offset: 0, length: 40, strength: 30, motion: 'rotateLeft' },
                    ],
                    animatedImage: { autoStart: false, coverBefore: false, coverStopped: false },
                },
            },
        );
        const [host, ada, ben] = await Promise.all([openApp('Host'), openApp('Ada'), openApp('Ben')]);
        const code = await openLobby(host, file);
        for (const player of [ada, ben]) {
            await join(player, code, file);
            await getReady(player);
        }
        await button(host, 'Start battle').click();
        await startFirstRound(host);

        await expect(canvas(ada)).toBeVisible();
        await expect(canvas(ben)).toBeVisible();
        await expect.poll(async () => (await pixelsOf(ada)) === (await pixelsOf(ben))).toBe(true);
        const start = await pixelsOf(ada);
        // Players have no controls.
        await expect(button(ada, 'Play')).toHaveCount(0);
        await button(host, 'Play').click();
        await expect(host.getByText(/^0:0[2-9] \/ 1:00$/)).toBeVisible();
        await buzz(host, ada, 'Wrong');
        // It is not covered, stays where it is, and looks the same for everyone.
        await expect(button(host, 'Play')).toBeVisible();
        await expect.poll(async () => (await pixelsOf(ada)) === (await pixelsOf(ben))).toBe(true);
        const stopped = await pixelsOf(ada);
        expect(stopped).not.toBe(start);
        await host.waitForTimeout(500);
        expect(await pixelsOf(ada)).toBe(stopped);
        await Promise.all([
            host.screenshot({ path: testInfo.outputPath('host.png') }),
            ben.screenshot({ path: testInfo.outputPath('player.png') }),
        ]);

        // The rest runs out quickly, but only after the solution. Then, the original is shown.
        const original = ben.locator('.bm-question-image img');
        await expect(button(host, 'Finish effects')).toHaveCount(0);
        await endRound(host);
        await expect(original).toHaveCount(0);
        await button(host, 'Finish effects').click();
        await expect(original).toBeVisible({ timeout: 5000 });
        await expect(host.getByText('1:00 / 1:00')).toBeVisible();
        await expect(button(host, 'Finish effects')).toBeDisabled();
        await button(host, 'Restart').click();
        await expect(original).toHaveCount(0);

        // Ends by itself, and then stays visible.
        await button(host, 'Next round').click();
        await button(host, 'Play').click();
        await expect(original).toBeVisible();
        await expect(button(host, 'Play')).toBeVisible();
        await expect(ben.getByTestId('image-cover')).toHaveCount(0);
    },
);

test(
    'effects are edited with a preview, and inherited by all images',
    { tag: '@graphics' },
    async ({ openApp }, testInfo) => {
        const page = await openApp('Ada');
        await button(page, /^Create/).click();
        await page.getByLabel('Name of the new battle').fill('Effects');
        await button(page, 'Create new battle').click();
        await button(page, 'Add game').click();
        await button(page, 'Simple question-answer').click();
        await button(page, 'Inheritance').click();

        const section = page.getByRole('region', { name: 'Effects for all pictures' });
        await section.getByRole('heading').click();
        await button(section, 'Add effect').click();
        await button(section, 'Add effect').click();
        const effects = section.getByRole('list', { name: 'Effects' }).getByRole('listitem');
        await expect(effects).toHaveCount(2);
        await effects.nth(0).getByLabel('Effect', { exact: true }).selectOption('Shredder');
        await effects.nth(0).getByLabel('Strips').selectOption('32');
        await effects.nth(1).getByLabel('Starts after (s)').fill('5');
        await expect(section.getByText('0:00 / 0:15')).toBeVisible();

        const preview = section.getByRole('group', { name: 'Preview' });
        const pixels = () =>
            preview.locator('canvas').evaluate((element: HTMLCanvasElement) => element.toDataURL());
        const atStart = await pixels();
        await preview.getByRole('slider', { name: 'Position' }).fill('8');
        await expect.poll(pixels).not.toBe(atStart);
        await button(preview, 'Play').click();
        await expect(preview.getByText('0:09 / 0:15')).toBeVisible();
        await button(preview, 'Stop').click();
        await page.screenshot({ path: testInfo.outputPath('inheritance.png') });
        // Reordering with the keyboard.
        await effects.nth(1).getByRole('button', { name: /^Move/ }).press('ArrowUp');
        await expect(effects.nth(1).getByLabel('Effect', { exact: true })).toHaveValue('shredder');

        await button(page, 'Add round').click();
        const chooser = page.waitForEvent('filechooser');
        await button(page, 'Add media').click();
        await (
            await chooser
        ).setFiles({
            name: 'who.svg',
            mimeType: 'image/svg+xml',
            buffer: Buffer.from(
                '<svg xmlns="http://www.w3.org/2000/svg" width="60" height="40"><rect width="60" height="40" fill="teal"/><circle cx="25" cy="15" r="9" fill="gold"/></svg>',
            ),
        });
        // The random order belongs to the image, also if its effects are inherited.
        const own = page.getByRole('group', { name: 'Preview' });
        const image = () =>
            own.locator('canvas').evaluate((element: HTMLCanvasElement) => element.toDataURL());
        await expect(own.locator('canvas')).toBeVisible();
        const inherited = await image();
        await button(page, 'Change random order').click();
        await expect.poll(image).not.toBe(inherited);
        await expect(page.getByText('started by you').first()).toBeVisible();
        await page.getByLabel('Effects', { exact: true }).getByRole('radio', { name: 'Own values' }).check();
        await button(page, 'Remove Shredder').click();
        await expect(page.getByRole('listitem', { name: 'Shredder' })).toHaveCount(0);
        await page.screenshot({ path: testInfo.outputPath('own-effects.png'), fullPage: true });
        // Without effects, it is a normal image.
        await button(page, 'Remove Black & white').click();
        await expect(page.getByText('Without effects, the picture is visible right away.')).toBeVisible();
        await expect(page.getByText('always visible')).toBeVisible();
    },
);

test('every option of an effect changes the preview', { tag: '@graphics' }, async ({ openApp }, testInfo) => {
    const page = await openApp('Ada');
    await button(page, /^Create/).click();
    await page.getByLabel('Name of the new battle').fill('Options');
    await button(page, 'Create new battle').click();
    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    await button(page, 'Inheritance').click();
    const section = page.getByRole('region', { name: 'Effects for all pictures' });
    await section.getByRole('heading').click();
    await button(section, 'Add effect').click();
    const preview = section.getByRole('group', { name: 'Preview' });
    const pixels = () =>
        preview.locator('canvas').evaluate((element: HTMLCanvasElement) => element.toDataURL());
    await expect(preview.locator('canvas')).toBeVisible();
    await preview.getByRole('slider', { name: 'Position' }).fill('4');

    const choose = async (label: string, option: string) => {
        const before = await pixels();
        await section.getByLabel(label, { exact: true }).selectOption(option);
        await expect.poll(pixels, `${label}: ${option}`).not.toBe(before);
    };
    await choose('Blocks', 'Smooth zoom');
    const evenly = await pixels();
    await section.getByRole('slider', { name: 'Gets clearer' }).fill('-50');
    await expect.poll(pixels).not.toBe(evenly);
    await page.screenshot({ path: testInfo.outputPath('curve.png') });
    await choose('Effect', 'Puzzle');
    for (const shape of ['Squares', 'Triangles', 'Hexagons']) await choose('Shape', shape);
    await choose('Size', 'Tiny');
    const outlined = await pixels();
    await section.getByRole('checkbox', { name: 'Outlines' }).uncheck();
    await expect.poll(pixels).not.toBe(outlined);
    await page.screenshot({ path: testInfo.outputPath('puzzle.png') });
    await choose('Effect', 'Flashlight');
    for (const path of ['Butterfly (Lorenz)', 'Spiral (Rössler)']) await choose('Path', path);
    await choose('Effect', 'Deform');
    for (const shape of ['Zigzag horizontal', 'Zigzag vertical', 'Pinch']) await choose('Shape', shape);
    await choose('Effect', 'Move');
    for (const motion of ['Rotate left', 'Wiggle']) await choose('Movement', motion);
    await choose('Effect', 'Shredder');
    await choose('Direction', 'Horizontal');
    await choose('Strips', '64');
    await choose('Effect', 'Color layer');
    for (const mode of ['Difference', 'Multiply', 'Color burn']) await choose('Blend mode', mode);
    const gray = await pixels();
    await section.getByRole('textbox', { name: 'Color of the layer' }).fill('#ff0000');
    await expect.poll(pixels).not.toBe(gray);
    await section.scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath('color-layer.png') });
});
