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
import { battleFile, BUZZER, INPUT } from './support/battles.ts';

const positionOf = (page: Page) =>
    page.locator('video').evaluate((video: HTMLVideoElement) => video.currentTime);
const isPaused = (page: Page) => page.locator('video').evaluate((video: HTMLVideoElement) => video.paused);

test('media are hidden, start by themselves, and can be scrubbed at the end', async ({
    openApp,
}, testInfo) => {
    const image = { type: 'image', value: 'who.svg' } as const;
    const video = { type: 'video', value: 'fractal.mp4' } as const;
    const file = await battleFile(
        'media.battle',
        [
            [
                { question: 'Who?', media: [image], answer: 'Me', answerType: BUZZER },
                {
                    question: 'What?',
                    media: [
                        { ...video, playback: { autoStart: true, coverBefore: true, coverStopped: false } },
                    ],
                    answer: 'Fractal',
                    answerType: BUZZER,
                },
                { question: 'Again?', media: [video], answer: 'Yes', answerType: INPUT },
            ],
        ],
        0,
        0,
        { media: { image: { coverBefore: true, coverOnBuzz: true } } },
    );
    const [host, ben] = await Promise.all([openApp('Host'), openApp('Ben')]);
    const code = await openLobby(host, file);
    await join(ben, code, file);
    await getReady(ben);
    await button(host, 'Start battle').click();
    await startFirstRound(host);

    // The image is not even part of the page of the player. The host always sees it.
    const picture = (page: Page) => page.getByRole('img', { name: 'Picture' });
    const cover = ben.getByTestId('image-cover');
    await expect(cover).toBeVisible();
    await expect(picture(ben)).toHaveCount(0);
    await expect(picture(host)).toBeVisible();
    await expect(host.getByText('Hidden for players')).toBeVisible();
    await Promise.all(
        [host, ben].map((page) =>
            page.screenshot({
                path: testInfo.outputPath(`${page === host ? 'host' : 'player'}-covered.png`),
            }),
        ),
    );
    await button(host, 'Show to players').click();
    await expect(picture(ben)).toBeVisible();
    await buzz(host, ben, 'Wrong');
    await expect(cover).toBeVisible();
    await picture(host).locator('..').click({ button: 'right' });
    await host.getByRole('menuitem', { name: 'Show to players' }).click();
    await expect(picture(ben)).toBeVisible();
    await button(host, 'Hide from players').click();
    await expect(cover).toBeVisible();
    await endRound(host);
    await expect(picture(ben)).toBeVisible();
    await expect(button(host, 'Hide from players')).toHaveCount(0);

    // Starts by itself, and stays visible after a buzz.
    await button(host, 'Next round').click();
    await expect.poll(() => positionOf(ben)).toBeGreaterThan(0.3);
    await expect(ben.getByTestId('video-cover')).toHaveCount(0);
    await expect(host.getByRole('slider', { name: 'Position' })).toHaveCount(0);
    await button(ben, 'Buzz').click();
    await expect.poll(() => isPaused(ben)).toBe(true);
    await expect(ben.getByTestId('video-cover')).toHaveCount(0);
    await button(host, 'Correct').click();

    // Everyone follows the host.
    const slider = host.getByRole('slider', { name: 'Position' });
    const box = await slider.boundingBox();
    if (!box) throw new Error('The slider is not visible');
    const y = box.y + box.height / 2;
    await host.mouse.move(box.x + box.width * 0.2, y);
    await host.mouse.down();
    await host.mouse.move(box.x + box.width * 0.6, y, { steps: 5 });
    await host.mouse.up();
    await expect
        .poll(async () => Math.abs((await positionOf(ben)) - (await positionOf(host))))
        .toBeLessThan(0.01);
    const position = await positionOf(host);
    expect(position).toBeGreaterThan(3);
    await host.screenshot({ path: testInfo.outputPath('host-scrubbing.png') });
    await slider.press('ArrowLeft');
    await expect.poll(() => positionOf(ben)).toBeCloseTo(position - 1, 1);
    await expect(ben.getByRole('slider', { name: 'Position' })).toHaveCount(0);

    // The last frame stays, and playing starts from the beginning.
    await slider.press('Shift+ArrowRight');
    await slider.press('Shift+ArrowRight');
    await button(host, 'Play').click();
    await expect.poll(() => isPaused(ben)).toBe(true);
    await expect(button(host, 'Play')).toBeVisible();
    expect(await positionOf(ben)).toBeGreaterThan(6);
    await button(host, 'Play').click();
    await expect.poll(() => positionOf(ben)).toBeLessThan(3);

    // Without own settings, a video behaves as it always has.
    await button(host, 'Next round').click();
    await expect(ben.getByTestId('video-cover')).toBeVisible();
    await button(host, 'Play').click();
    await expect(ben.getByTestId('video-cover')).toHaveCount(0);
    await button(host, 'Stop').click();
    await expect(ben.getByTestId('video-cover')).toBeVisible();
});

test('media settings are inherited or set for a single file', async ({ openApp }, testInfo) => {
    const page = await openApp('Ada');
    await button(page, /^Create/).click();
    await page.getByLabel('Name of the new battle').fill('Media');
    await button(page, 'Create new battle').click();
    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    await button(page, 'Add round').click();
    const chooser = page.waitForEvent('filechooser');
    await button(page, 'Add media').click();
    await (
        await chooser
    ).setFiles({
        name: 'who.svg',
        mimeType: 'image/svg+xml',
        buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="60" height="40"/>'),
    });
    await expect(page.getByText('always visible')).toBeVisible();

    await button(page, 'Inheritance').click();
    const pictures = page.getByRole('region', { name: 'Pictures', exact: true });
    await expect(pictures).toContainText('1 file');
    await pictures.getByRole('checkbox', { name: 'Hidden before the start' }).check();
    await page.screenshot({ path: testInfo.outputPath('inheritance.png'), fullPage: true });
    // Hiding something before the start makes no sense if it starts by itself.
    const videos = page.getByRole('region', { name: 'Videos', exact: true });
    await videos.getByRole('heading').click();
    await videos.getByRole('checkbox', { name: 'Start automatically' }).check();
    await expect(videos.getByRole('checkbox', { name: 'Hidden before the start' })).toBeDisabled();

    await page.getByRole('button', { name: /^Round 1/ }).click();
    await expect(page.getByText('hidden before the start')).toBeVisible();
    const playback = page.getByLabel('Playback', { exact: true });
    await playback.getByRole('radio', { name: 'Own values' }).check();
    await expect(page.getByRole('checkbox', { name: 'Hidden before the start' })).toBeChecked();
    await page.getByRole('checkbox', { name: 'Hidden after a buzz' }).check();
    await page.screenshot({ path: testInfo.outputPath('own-values.png'), fullPage: true });
    // Nobody can buzz.
    await page.getByRole('radio', { name: 'Typed answer' }).check();
    await expect(page.getByRole('checkbox', { name: 'Hidden after a buzz' })).toHaveCount(0);
    await playback.getByRole('radio', { name: 'Inherit' }).check();
    await expect(page.getByText('hidden before the start')).toBeVisible();
});
