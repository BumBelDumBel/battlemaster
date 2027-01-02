import type { Page } from '@playwright/test';
import {
    button,
    buzz,
    chooseFile,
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
        await expect(section.getByText('0:00 / 0:35')).toBeVisible();

        const preview = section.getByRole('group', { name: 'Preview' });
        const pixels = () =>
            preview.locator('canvas').evaluate((element: HTMLCanvasElement) => element.toDataURL());
        const atStart = await pixels();
        await preview.getByRole('slider', { name: 'Position' }).fill('8');
        await expect.poll(pixels).not.toBe(atStart);
        await button(preview, 'Play').click();
        await expect(preview.getByText('0:09 / 0:35')).toBeVisible();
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
        await expect(page.getByText('Without effects, everything is visible right away.')).toBeVisible();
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

test(
    'the effects of a video follow it, until the host removes them',
    { tag: '@graphics' },
    async ({ openApp }, testInfo) => {
        const video = { type: 'video', value: 'fractal.mp4' } as const;
        const question = { answer: 'x', answerType: BUZZER };
        const short = [{ type: 'blur', offset: 0, length: 3, strength: 100 }];
        const file = await battleFile(
            'videos.battle',
            [
                [
                    { ...question, question: 'What is it?', media: [video] },
                    { ...question, question: 'And now?', media: [{ ...video, effects: short }] },
                ],
            ],
            0,
            0,
            {
                media: {
                    // Longer than the video.
                    videoEffects: [
                        { type: 'puzzle', offset: 0, length: 60, strength: 100, pieces: 'small' },
                        { type: 'move', offset: 0, length: 40, strength: 30, motion: 'rotateLeft' },
                    ],
                },
            },
        );
        const [host, ada] = await Promise.all([openApp('Host'), openApp('Ada')]);
        const code = await openLobby(host, file);
        await join(ada, code, file);
        await getReady(ada);
        await button(host, 'Start battle').click();
        await startFirstRound(host);

        const original = (page: Page) => page.locator('.bm-clip video');
        const overlay = (page: Page) => page.locator('.bm-clip canvas');
        const pixels = (page: Page) =>
            overlay(page).evaluate((element: HTMLCanvasElement) => element.toDataURL());
        await expect(ada.getByTestId('video-cover')).toBeVisible();
        await expect(original(ada)).toHaveCSS('opacity', '0');
        // Looks at every single picture, as the original must not flash up either.
        await ada.evaluate(() => {
            const look = () => {
                const clip = document.querySelector('.bm-clip video');
                if (clip && getComputedStyle(clip).opacity !== '0')
                    document.body.dataset.sawOriginal = 'true';
                requestAnimationFrame(look);
            };
            look();
        });
        // Everything that takes long happens while it is stopped, as the video only has 8 seconds.
        await expect(overlay(host)).toBeVisible();
        const before = await pixels(host);
        await button(host, 'Play').click();
        await expect(ada.getByTestId('video-cover')).toHaveCount(0);
        await button(host, 'Stop').click();
        await expect(ada.getByTestId('video-cover')).toBeVisible();
        await expect.poll(() => pixels(host)).not.toBe(before);
        await host.screenshot({ path: testInfo.outputPath('host-stopped.png') });
        await expect(button(host, 'Remove effects')).toHaveCount(0);

        // They stay with the solution.
        await endRound(host);
        await expect(ada.getByTestId('video-cover')).toHaveCount(0);
        await host.screenshot({ path: testInfo.outputPath('host-solved.png') });
        await ada.screenshot({ path: testInfo.outputPath('player-solved.png') });
        await expect(overlay(ada)).toBeVisible();
        await expect(ada.locator('body')).not.toHaveAttribute('data-saw-original');
        await button(host, 'Remove effects').click();
        await expect(original(ada)).toHaveCSS('opacity', '1');
        await expect(overlay(ada)).toBeHidden();
        await expect(button(host, 'Remove effects')).toBeDisabled();
        await button(host, 'Restart').click();
        await expect.poll(() => original(ada).evaluate((clip: HTMLVideoElement) => clip.paused)).toBe(false);
        await expect(original(ada)).toHaveCSS('opacity', '1');

        // After the last effect, the video simply plays on.
        await button(host, 'Next round').click();
        await expect(original(ada)).toHaveCSS('opacity', '0');
        await button(host, 'Play').click();
        await expect(original(ada)).toHaveCSS('opacity', '1');
        await expect(button(host, 'Stop')).toBeVisible();
        // And if it starts again, so do they.
        await button(host, 'Restart').click();
        await button(host, 'Stop').click();
        await expect(original(ada)).toHaveCSS('opacity', '0');
    },
);

test('videos have their own effects in the Creator', { tag: '@graphics' }, async ({ openApp }, testInfo) => {
    const page = await openApp('Ada');
    await button(page, /^Create/).click();
    const file = await battleFile('videos.battle', [
        [
            {
                question: 'What?',
                media: [{ type: 'video', value: 'fractal.mp4' }],
                answer: 'x',
                answerType: BUZZER,
            },
        ],
    ]);
    await chooseFile(page, 'Open .battle file', file);
    await button(page, /^Game 1/).click();
    await button(page, 'Inheritance').click();
    const pictures = page.getByRole('region', { name: 'Effects for all pictures' });
    const section = page.getByRole('region', { name: 'Effects for all videos' });
    await expect(section.getByText('1 file', { exact: true })).toBeVisible();
    await section.getByRole('heading').click();
    await button(section, 'Add effect').click();
    await expect(pictures.getByText('no effects')).toBeVisible();
    await expect(section.getByText('The effects take longer than the video (8 s)')).toBeVisible();

    const preview = section.getByRole('group', { name: 'Preview' });
    const pixels = () =>
        preview.locator('canvas').evaluate((element: HTMLCanvasElement) => element.toDataURL());
    await expect(preview.locator('canvas')).toBeVisible();
    const first = await pixels();
    await preview.getByRole('slider', { name: 'Position' }).fill('4');
    await expect.poll(pixels).not.toBe(first);
    await button(preview, 'Play').click();
    await expect(preview.getByText('0:05 / 0:30')).toBeVisible();
    await section.scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath('inheritance.png') });
    // It ends together with the video.
    await expect(preview.getByText('0:08 / 0:30')).toBeVisible({ timeout: 10_000 });
    await expect(button(preview, 'Play')).toBeVisible();
    await section.getByLabel('Lasts (s)').fill('5');
    await expect(section.getByText('The effects take longer')).toHaveCount(0);
});
