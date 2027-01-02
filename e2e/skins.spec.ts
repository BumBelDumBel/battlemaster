import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import type { TestFile } from './support/battles.ts';
import {
    button,
    chooseFile,
    expect,
    getReady,
    join,
    openLobby,
    startFirstRound,
    test,
} from './support/app.ts';

const svg = (name: string, color: string): TestFile => ({
    name,
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><path fill="${color}" d="M0 0h9v9H0z"/></svg>`,
    ),
});
const skin = (css: string): TestFile => ({
    name: 'skin.css',
    mimeType: 'text/css',
    buffer: Buffer.from(css),
});

const RED = 'rgb(200, 0, 0)';
const GREEN = 'rgb(0, 200, 0)';

/** What the skins below change. */
async function lookOf(page: Page) {
    const name = page.locator('.bm-player-tile .bm-player-name');
    const style = await name.evaluate((element) => {
        const { color, letterSpacing } = getComputedStyle(element);
        return { color, letterSpacing };
    });
    const image = await page
        .locator('.bm-background')
        .evaluate((element) => getComputedStyle(element).backgroundImage);
    return { ...style, hasPicture: image.includes('blob:') };
}

test('a game has its own skin, background and rules on top of those of the battle', async ({ openApp }) => {
    const page = await openApp('Ada');
    await button(page, /^Create/).click();
    await page.getByLabel('Name of the new battle').fill('Themes');
    await button(page, 'Create new battle').click();
    // More specific than the skin of the game, and without the background image.
    await chooseFile(
        page,
        'Import skin.css',
        skin(`.bm-battle .bm-player-tile .bm-player-name { color: ${RED}; letter-spacing: 3px; }
            .bm-background { background: black; }`),
    );
    await page.getByLabel('Minimum').fill('1');

    for (const name of ['Plain', 'Special']) {
        await button(page, 'Add game').click();
        await button(page, 'Simple question-answer').click();
        await page.getByLabel('Name', { exact: true }).fill(name);
        await page.getByLabel('Show before the game').check();
        await button(page, 'Add round').click();
        await page.getByRole('textbox', { name: 'Question', exact: true }).fill('Who?');
        await page.getByLabel('Answer', { exact: true }).fill('Me');
        const timer = page.getByRole('radiogroup', { name: 'Timer' });
        await timer.getByRole('radio', { name: 'Own values' }).check();
        await page.getByRole('radio', { name: 'Every buzz' }).check();
    }

    await page
        .getByRole('navigation', { name: 'Game 2: Special' })
        .getByRole('button', { name: 'Settings' })
        .click();
    const rules = page.getByLabel('Rules (optional)');
    await expect(rules).toHaveAttribute('placeholder', /^Buzzer: be the first/);
    await rules.fill('Only answer in rhymes.\n\nNo singing.');
    await chooseFile(page, 'Choose file', svg('sky.svg', 'navy'));
    await chooseFile(
        page,
        'Import skin.css',
        skin(`.bm-player-name { color: ${GREEN}; } .bm-question { background: url(assets/gem.svg); }`),
    );
    const files = page.getByRole('list', { name: 'Files used by the skin' });
    await expect(files).toContainText('missing');
    await expect(page.getByText('The skin uses the file gem.svg, which is missing.')).toBeVisible();
    const dialog = page.waitForEvent('filechooser');
    await button(page, 'Add files').click();
    await (await dialog).setFiles([svg('gem.svg', 'red'), svg('unused.svg', 'red')]);
    await expect(files).toContainText('available');
    await expect(page.getByText('unused.svg: Not added')).toBeVisible();

    const download = page.waitForEvent('download');
    await button(page, 'Save').click();
    const file: TestFile = {
        name: 'Themes.battle',
        mimeType: 'application/zip',
        buffer: await readFile(await (await download).path()),
    };
    await expect(page.getByText('All changes saved')).toBeVisible();
    await button(page, 'Back').click();

    const player = await openApp('Bob');
    await join(player, await openLobby(page, file), file);
    await getReady(player);
    const battleLook = { color: RED, letterSpacing: '3px', hasPicture: false };
    const gameLook = { color: GREEN, letterSpacing: '3px', hasPicture: true };
    await expect.poll(() => lookOf(player)).toEqual(battleLook);
    await button(page, 'Start battle').click();

    // The automatic rules, and the timers.
    await expect(player.getByText(/^Buzzer: be the first/)).toBeVisible();
    await expect(page.getByRole('timer')).toBeHidden();
    await startFirstRound(page);
    expect(await lookOf(player)).toEqual(battleLook);
    await expect(page.getByRole('timer')).toHaveText(/^0:0[1-9]$/);
    await expect(player.getByRole('timer')).toBeHidden();
    await button(player, 'Buzz').click();
    await expect(player.locator('.bm-turn-glow')).toHaveAttribute('data-ticking');
    await expect(button(page, 'Restart timer')).toBeVisible();
    await button(page, 'Correct').click();
    const time = await page.getByRole('timer').textContent();
    await page.waitForTimeout(1100);
    await expect(page.getByRole('timer')).toHaveText(time ?? '');
    await button(page, 'Finish game').click();
    expect(await lookOf(player)).toEqual(battleLook);

    // From the very beginning of the announcement up to the results.
    await button(page, 'Start next game').click();
    await player.locator('.bm-announcement').waitFor();
    expect(await lookOf(player)).toEqual(gameLook);
    await expect(player.getByText('No singing.')).toBeVisible();
    await expect(player.locator('.bm-intro-rules li')).toHaveCount(4);
    await expect(player.getByText(/^Buzzer: be the first/)).toBeHidden();
    await startFirstRound(page);
    expect(await lookOf(page)).toEqual(gameLook);
    const question = player.locator('.bm-question');
    expect(await question.evaluate((element) => getComputedStyle(element).backgroundImage)).toContain(
        'blob:',
    );
    await page.screenshot({ path: 'test-results/host-game-skin.png' });
    await button(player, 'Buzz').click();
    await button(page, 'Correct').click();
    await button(page, 'Finish game').click();
    await player.locator('.bm-battle-results').waitFor();
    expect(await lookOf(player)).toEqual(battleLook);
});

test('the version is only shown in the main menu', async ({ openApp }) => {
    const page = await openApp('Ada');
    const version = page.getByText(/^v\d+\.\d+\.\d+$/);
    await expect(version).toBeVisible();
    await button(page, /^Create/).click();
    await page.getByLabel('Name of the new battle').fill('Version');
    await button(page, 'Create new battle').click();
    await expect(version).toBeHidden();
});
