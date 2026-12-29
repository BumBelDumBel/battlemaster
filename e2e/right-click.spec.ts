import type { Locator, Page } from '@playwright/test';
import {
    answer,
    button,
    endRound,
    expect,
    expectPoints,
    getReady,
    join,
    openLobby,
    startFirstRound,
    test,
    tile,
} from './support/app.ts';
import { battleFile, BUZZER, INPUT } from './support/battles.ts';

const item = (page: Page, name: string) => page.getByRole('menuitem', { name, exact: true });

/** Whether the menu of the browser would be shown. */
const showsBrowserMenu = (target: Locator) =>
    target.evaluate((element) =>
        element.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 5 })),
    );

test('the host corrects everything with right clicks, and reopens a round', async ({
    openApp,
    browserName,
}, testInfo) => {
    const file = await battleFile('test.battle', [
        [
            { question: 'Who?', pictures: ['who.svg'], answer: 'Me', answerType: BUZZER },
            { question: 'Capital?', answer: 'Paris', answerType: INPUT },
        ],
        [{ question: 'Last?', answer: 'Yes', answerType: BUZZER }],
    ]);
    const [host, ben, cleo] = await Promise.all([openApp('Host'), openApp('Ben'), openApp('Cleo')]);
    const code = await openLobby(host, file);
    await Promise.all([ben, cleo].map((page) => join(page, code, file)));
    await tile(host, 'Ben').click({ button: 'right' });
    await item(host, 'Remove').click();
    await expect(host.getByText('Remove Ben?')).toBeVisible();
    await button(host, 'Cancel').click();
    await Promise.all([ben, cleo].map(getReady));
    await button(host, 'Start battle').click();
    await startFirstRound(host);
    await expect(button(ben, 'Buzz')).toBeEnabled();

    // Points: the menu stays open. It belongs to the host alone.
    await tile(host, 'Ben').click({ button: 'right' });
    await item(host, 'One more round point').click();
    await item(host, 'One more round point').click();
    await item(host, 'One round point less').click();
    await expect(host.getByText('Ben: 1')).toBeVisible();
    await expectPoints(ben, 'Ben', 1);
    await expect(item(host, 'Free answer')).toHaveCount(0);
    await host.screenshot({ path: testInfo.outputPath('player-menu.png') });
    await item(host, 'Ban from buzzing').click();
    await expect(host.getByRole('menu')).toHaveCount(0);
    await expect(button(ben, 'Buzz')).toBeDisabled();
    await tile(ben, 'Ben').click({ button: 'right' });
    await expect(ben.getByRole('menu')).toHaveCount(0);
    expect(await showsBrowserMenu(ben.locator('.bm-question-image'))).toBe(false);

    // Directly from one player to the next, and closing with Escape or a click.
    await tile(host, 'Ben').click({ button: 'right' });
    await tile(host, 'Cleo').click({ button: 'right' });
    await expect(host.getByRole('menu')).toHaveAccessibleName('Cleo: 0');
    await host.keyboard.press('Escape');
    await expect(host.getByRole('menu')).toHaveCount(0);

    // With the keyboard.
    await tile(host, 'Ben').focus();
    // Playwright cannot open a menu with the keys in Firefox.
    if (browserName === 'firefox') await tile(host, 'Ben').click({ button: 'right' });
    else await host.keyboard.press('Shift+F10');
    await expect(item(host, 'One more round point')).toBeFocused();
    await host.keyboard.press('ArrowUp');
    await expect(item(host, 'Allow to buzz again')).toBeFocused();
    await host.keyboard.press('Enter');
    await expect(button(ben, 'Buzz')).toBeEnabled();
    await expect(tile(host, 'Ben')).toBeFocused();

    await endRound(host);
    await button(host, 'Next round').click();
    const field = ben.getByLabel('Your answer');
    await field.fill('Pari');
    expect(await showsBrowserMenu(field)).toBe(true);
    await button(ben, 'Log in answer').click();
    await answer(host, 'Ben').click({ button: 'right' });
    await expect(item(host, 'Ban from buzzing')).toHaveCount(0);
    await expect(item(host, 'Reveal answer')).toBeDisabled();
    await item(host, 'Free answer').click();
    await expect(field).toHaveValue('Pari');
    await button(ben, 'Log in answer').click();
    await cleo.getByLabel('Your answer').fill('Rome');

    // Closed by accident. Nothing was revealed, so nothing is asked.
    await button(host, 'Close answering').click();
    await expect(cleo.getByLabel('Your answer')).toHaveCount(0);
    await button(host, 'Edit').click();
    await button(host, 'Reopen answering').click();
    await expect(field).toHaveValue('Pari');
    await expect(cleo.getByLabel('Your answer')).toHaveValue('Rome');
    await expect(button(host, 'Reopen answering')).toBeDisabled();
    await button(host, 'Done').click();

    // After revealing an answer, there is a warning.
    await field.fill('Paris');
    await button(ben, 'Log in answer').click();
    await button(host, 'Close answering').click();
    await answer(host, 'Ben').click({ button: 'right' });
    await item(host, 'Reveal answer').click();
    await expect(answer(cleo, 'Ben')).toHaveText('Paris');
    await button(host, 'Edit').click();
    await button(host, 'Reopen answering').click();
    await expect(host.getByText('Reopen answering?')).toBeVisible();
    await host.getByRole('button', { name: 'Reopen answering' }).last().click();
    await expect(tile(cleo, 'Ben')).not.toContainText('Paris');
    await expect(field).toHaveValue('Paris');
    await button(host, 'Done').click();
    await button(host, 'Close answering').click();
    await button(host, 'Reveal solution').click();
    await tile(host, 'Cleo').click({ button: 'right' });
    await item(host, 'Give a point').click();
    await button(host, 'Confirm').click();
    await expectPoints(cleo, 'Cleo', 1);

    // An open menu disappears with the round.
    await tile(host, 'Ben').click({ button: 'right' });
    await expect(host.getByRole('menu')).toBeVisible();
    await button(host, 'Finish game').evaluate((element) => (element as HTMLElement).click());
    await expect(host.getByRole('menu')).toHaveCount(0);
    await tile(host, 'Ben').click({ button: 'right' });
    await item(host, 'One more battle point').click();
    await expect(host.getByRole('menu')).toHaveAccessibleName(/^Ben: [12]$/);
});

test('games, rounds and files have menus in the Creator', async ({ openApp }, testInfo) => {
    const page = await openApp('Ada');
    await button(page, /^Create/).click();
    await page.getByLabel('Name of the new battle').fill('Menus');
    await button(page, 'Create new battle').click();
    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    for (const question of ['First', 'Second', 'Third']) {
        await button(page, 'Add round').click();
        await page.getByRole('textbox', { name: 'Question', exact: true }).fill(question);
    }
    const itemsOf = (name: string) => page.getByRole('list', { name, exact: true }).getByRole('listitem');
    const rounds = itemsOf('Rounds');
    const tiebreakers = itemsOf('Tiebreakers');

    // A round that is not selected gets selected first.
    await rounds.nth(0).click({ button: 'right' });
    await expect(page.getByRole('heading', { name: 'Round 1', exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('round-menu.png') });
    await item(page, 'Duplicate round').click();
    await expect(rounds).toHaveText([/First/, /First/, /Second/, /Third/]);

    // The menu applies to the whole selection.
    await rounds.nth(0).click();
    await rounds.nth(1).click({ modifiers: ['Shift'] });
    await rounds.nth(0).click({ button: 'right' });
    await item(page, 'Make them tiebreakers').click();
    await expect(rounds).toHaveText([/Second/, /Third/]);
    await tiebreakers.nth(1).click({ button: 'right' });
    await item(page, 'Make them regular rounds').click();
    await expect(tiebreakers).toHaveCount(0);
    await rounds.nth(3).click({ button: 'right' });
    await item(page, 'Delete 2 rounds').click();
    await button(page, 'Delete').click();
    await expect(rounds).toHaveText([/Second/, /Third/]);
    await page.keyboard.press('Control+z');
    await expect(rounds).toHaveCount(4);

    // Files, with a menu that fits on the screen.
    const picture = (name: string) => ({
        name,
        mimeType: 'image/svg+xml',
        buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="60" height="40"/>'),
    });
    await rounds.nth(0).click();
    const chooser = page.waitForEvent('filechooser');
    await button(page, 'Add media').click();
    await (await chooser).setFiles([picture('a.svg'), picture('b.svg')]);
    const files = page.locator('.bm-media-field');
    await expect(files).toContainText([/a\.svg/, /b\.svg/]);
    await files.nth(0).locator('img').click({ button: 'right' });
    await expect(item(page, 'Move up')).toBeDisabled();
    await item(page, 'Move down').click();
    await expect(files).toContainText([/b\.svg/, /a\.svg/]);
    await files.nth(0).click({ button: 'right' });
    await item(page, 'Remove from the question').click();
    await expect(files).toContainText([/a\.svg/]);
    expect(await showsBrowserMenu(page.getByRole('textbox', { name: 'Question', exact: true }))).toBe(true);

    const games = page.getByRole('list', { name: 'Games' }).getByRole('listitem');
    await games.nth(0).click({ button: 'right' });
    await item(page, 'Duplicate game').click();
    await expect(games).toHaveCount(2);
    await games.nth(1).click({ button: 'right' });
    await item(page, 'Make it the tiebreaker game').click();
    await expect(games).toHaveCount(1);
});
