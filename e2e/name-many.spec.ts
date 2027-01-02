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
import { battleFile } from './support/battles.ts';

const COUNTRIES = ['Kenya', 'Kazakhstan', 'Kyrgyzstan | Kirghizia', 'Kiribati', 'Kosovo', 'Kuwait'];

async function typeAll(page: Page, texts: readonly string[]) {
    for (const text of texts) {
        await page.getByLabel('Your next answer').fill(text);
        await page.keyboard.press('Enter');
    }
}

test('everyone names as many as possible, and the host judges the rest', async ({ openApp }, testInfo) => {
    const file = await battleFile('list.battle', [
        [
            {
                question: 'Which countries start with K?',
                answerType: { type: 'nameMany', isComplete: true, points: { strategy: 'each', correct: 1 } },
                answer: COUNTRIES,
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

    await expect(ben.getByText('You can answer as soon as the host starts', { exact: false })).toBeVisible();
    await expect(ben.getByLabel('Your next answer')).toHaveCount(0);
    await shot('locked');
    await button(host, 'Start').click();
    await expect(ben.getByLabel('Your next answer')).toBeFocused();
    await typeAll(ben, ['kenya', 'Kirghizia', 'Kasachstan', 'Kongo', 'Kenya']);
    await expect(ben.getByText('You already have “kenya”.')).toBeVisible();
    await button(ben, 'Remove Kongo').click();
    await typeAll(ben, ['Korea']);
    await typeAll(cleo, ['Korea', 'Kuwait']);
    // Still in the field.
    await cleo.getByLabel('Your next answer').fill('Kosovo');
    await expect(cleo.locator('.bm-answer', { hasText: '4' })).toBeVisible();
    await expect(host.locator('.bm-text-list')).toHaveCount(2);
    await shot('typing');

    await button(host, 'Close answering').click();
    await expect(host.locator('.bm-unknown-texts li')).toHaveCount(2);
    // Without a decision, players do not see a result either.
    await button(host, 'Reveal the answer of Ben').click();
    const open = cleo.locator('.bm-text-list li', { hasText: 'Kasachstan' });
    await expect(open).toHaveAttribute('data-result', 'open');
    await shot('open');
    await host.getByLabel('Entry for Kasachstan').click();
    await host.getByRole('option', { name: 'Kazakhstan' }).click();
    await expect(open).toHaveAttribute('data-result', 'right');
    await button(host, 'Korea is wrong').click();
    await expect(cleo.locator('.bm-text-list', { hasText: 'Kirghizia' })).toBeVisible();
    await expect(cleo.locator('.bm-answer', { hasText: '3 right' })).toContainText('1 wrong');
    await shot('judging');
    await button(host, 'Reveal solution').click();
    await expectPoints(cleo, 'Ben', 3);
    await expectPoints(cleo, 'Cleo', 2);
    await expect(ben.locator('.bm-found-list [data-found]')).toHaveCount(5);
    // Everyone sees what they have found themselves.
    await expect(cleo.locator('.bm-found-list [data-own]')).toHaveCount(2);
    await shot('solution');
});

test('a list can be edited', async ({ openApp }, testInfo) => {
    const page = await openApp('Ada');
    await createBattle(page, 'List');
    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    await button(page, 'Add round').click();
    await page.getByRole('radio', { name: 'Name as many as you can' }).check();
    await page.getByLabel('Correct answers').fill('Kenya\nKyrgyzstan | Kirghizia\nkenya');
    await expect(page.getByText('“kenya” is there twice.')).toBeVisible();
    await page.getByLabel('Correct answers').fill('Kenya\nKyrgyzstan | Kirghizia');
    await expect(page.getByText('is there twice')).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath('editor.png') });
});
