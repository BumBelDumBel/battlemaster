import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import {
    button,
    createBattle,
    endRound,
    expect,
    getReady,
    join,
    openLobby,
    startFirstRound,
    test,
} from './support/app.ts';
import { battleFile, BUZZER } from './support/battles.ts';

const MAP = {
    type: 'map',
    shape: 'flat',
    section: { type: 'preset', name: 'world' },
    borders: 'countries',
    look: 'basic',
    canMove: true,
};
const PETRA = { type: 'point', lat: 30.3285, lng: 35.4444, name: 'Petra' };

const MELODY = new URL('../examples/example-battle/0/assets/melody.mp3', import.meta.url);

const questionMedia = (page: Page) => page.locator('.bm-question-media');
const answerMedia = (page: Page) => page.locator('.bm-answer-media');

async function boxOf(page: Page, selector: string) {
    const box = await page.locator(selector).boundingBox();
    if (!box) throw new Error(`${selector} is not visible`);
    return box;
}

test('media of the answer appear with the solution', { tag: '@graphics' }, async ({ openApp }, testInfo) => {
    const image = { type: 'image', value: 'who.svg' } as const;
    const video = { type: 'video', value: 'fractal.mp4' } as const;
    const file = await battleFile('answers.battle', [
        [
            {
                question: 'Who?',
                media: [video, image],
                answer: 'Me',
                answerMedia: [{ ...video, autoStart: true }],
                answerType: BUZZER,
            },
            { question: 'And now?', answer: 'You', answerMedia: [image, image], answerType: BUZZER },
            {
                question: 'Where?',
                media: [image],
                answer: PETRA,
                answerMedia: [image, video],
                answerType: MAP,
            },
        ],
    ]);
    const [host, ben] = await Promise.all([openApp('Host'), openApp('Ben')]);
    const shot = (name: string) =>
        Promise.all(
            [host, ben].map((page) =>
                page.screenshot({
                    path: testInfo.outputPath(`${name}-${page === host ? 'host' : 'player'}.png`),
                }),
            ),
        );
    const code = await openLobby(host, file);
    await join(ben, code, file);
    await getReady(ben);
    await button(host, 'Start battle').click();
    await startFirstRound(host);

    // Only the host knows about them.
    await expect(host.getByRole('list', { name: 'Shown with the solution' }).locator('video')).toBeVisible();
    await expect(ben.locator('.bm-answer-previews')).toHaveCount(0);
    await expect(answerMedia(ben)).toHaveCount(0);
    await button(host, 'Play').click();
    await expect(button(host, 'Stop')).toBeVisible();
    await shot('open');

    // The one of the answer starts, and stops that of the question.
    await endRound(host);
    const state = (page: Page, area: string) =>
        page
            .locator(`${area} video`)
            .evaluate((element: HTMLVideoElement) => [element.paused, element.currentTime > 0.3]);
    for (const page of [host, ben]) {
        await expect.poll(() => state(page, '.bm-answer-media')).toEqual([false, true]);
        await expect.poll(async () => (await state(page, '.bm-question-media'))[0]).toBe(true);
    }
    await expect(button(answerMedia(ben), 'Stop')).toHaveCount(0);
    await expect(answerMedia(host).getByRole('slider', { name: 'Position' })).toBeVisible();
    await shot('strip');
    for (const page of [host, ben]) {
        const large = await boxOf(page, '.bm-answer-media');
        const strip = await boxOf(page, '.bm-question-media');
        expect(large.width).toBeGreaterThan(strip.width * 2);
        expect(strip.x).toBeGreaterThan(0);
        expect(strip.x + strip.width).toBeLessThanOrEqual(large.x);
    }
    // For players, the strip is in the empty column, so the answer is as wide as the question.
    const [text, large] = [await boxOf(ben, '.bm-question'), await boxOf(ben, '.bm-answer-media')];
    expect(large.width).toBeCloseTo(text.width, 0);

    // Those of the question can still be played.
    await button(questionMedia(host), 'Play').click();
    await expect.poll(async () => (await state(ben, '.bm-answer-media'))[0]).toBe(true);
    await expect.poll(async () => (await state(ben, '.bm-question-media'))[0]).toBe(false);

    // In portrait format, the strip is below.
    await ben.setViewportSize({ width: 700, height: 1100 });
    await expect
        .poll(async () => {
            const above = await boxOf(ben, '.bm-answer-media');
            return (await boxOf(ben, '.bm-question-media')).y >= above.y + above.height;
        })
        .toBe(true);
    await shot('portrait');
    await ben.setViewportSize({ width: 1600, height: 900 });

    // Without media in the question, there is no strip.
    await button(host, 'Next round').click();
    await expect(ben.getByText('And now?')).toBeVisible();
    await expect(answerMedia(ben)).toHaveCount(0);
    await endRound(host);
    await expect(answerMedia(ben).getByRole('img', { name: 'Picture' })).toHaveCount(2);
    await shot('single');

    // The map keeps its space, and those of the answer are above those of the question.
    await button(host, 'Next round').click();
    await expect(questionMedia(ben)).toBeVisible();
    const before = await boxOf(ben, '.bm-question-media');
    await endRound(host);
    await expect(answerMedia(ben)).toBeVisible();
    await ben.waitForTimeout(1200);
    await shot('map');
    const [answer, question] = [await boxOf(ben, '.bm-answer-media'), await boxOf(ben, '.bm-question-media')];
    expect(answer.x).toBeCloseTo(before.x, 0);
    expect(answer.width).toBeCloseTo(before.width, 0);
    expect(question.y).toBeGreaterThanOrEqual(answer.y + answer.height);
    const last = await answerMedia(ben).locator(':scope > *').last().boundingBox();
    if (!last) throw new Error('There is no video');
    expect(question.y).toBeGreaterThanOrEqual(last.y + last.height);
    // It is on top of the map, but can be clicked.
    await answerMedia(ben).getByRole('button', { name: 'Enlarge' }).first().click();
    await expect(ben.locator('[data-enlarged]')).toHaveCount(1);
    // Also in front of the solution.
    const solution = await boxOf(ben, '.bm-solution');
    const isInFront = await ben.evaluate(
        ([x = 0, y = 0]) => document.elementFromPoint(x, y)?.closest('[data-enlarged]') !== null,
        [solution.x + solution.width / 2, solution.y + solution.height / 2],
    );
    expect(isInFront).toBe(true);
    await shot('map-enlarged');
});

test('media can be added to an answer', async ({ openApp }, testInfo) => {
    const page = await openApp('Ada');
    await createBattle(page, 'Answers');
    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    await button(page, 'Add round').click();
    const melody = await readFile(MELODY, 'base64');
    const files = await page.evaluateHandle((content) => {
        const transfer = new DataTransfer();
        const bytes = Uint8Array.from(atob(content), (character) => character.charCodeAt(0));
        for (const name of ['a.mp3', 'b.mp3']) transfer.items.add(new File([bytes], name));
        return transfer;
    }, melody);
    const area = page.getByRole('region', { name: 'Shown with the solution' });
    await area.dispatchEvent('dragover', { dataTransfer: files });
    await expect(area).toHaveAttribute('data-drop', 'true');
    // Not for the question as well.
    await expect(page.getByRole('region', { name: 'Question' })).not.toHaveAttribute('data-drop', 'true');
    await area.dispatchEvent('drop', { dataTransfer: files });
    const starts = area.getByRole('checkbox', { name: 'Start with the solution' });
    await expect(starts).toHaveCount(2);
    await starts.first().check();
    const warning = area.getByText('only the first one will');
    await expect(warning).toHaveCount(0);
    await starts.last().check();
    await expect(warning).toBeVisible();
    await area.scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath('editor.png') });
    await button(area, 'Remove from the answer').first().click();
    await expect(starts).toHaveCount(1);
    await expect(warning).toHaveCount(0);
});
