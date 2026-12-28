import type { Page } from '@playwright/test';
import { battleFile, INPUT } from './support/battles.ts';
import { button, chooseFile, expect, putFile, readFile, test } from './support/app.ts';

const PICTURE = {
    name: 'dot.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64',
    ),
};

async function createBattle(page: Page, name: string): Promise<void> {
    await button(page, /^Create/).click();
    await page.getByLabel('Name of the new battle').fill(name);
    await button(page, 'Create new battle').click();
}

async function expectPictureLoaded(page: Page): Promise<void> {
    const picture = page.getByRole('img', { name: 'Picture' });
    await expect(picture).toBeVisible();
    expect(await picture.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1);
}

test('a battle can be created, saved and opened again', async ({ openApp }) => {
    const page = await openApp('Ada', { savesFiles: true });
    await createBattle(page, 'My first battle');
    await page.getByLabel('Description').fill('Made by a test');
    await page.getByRole('radio', { name: 'Rising: 1, 2, 3…' }).check();

    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    await page.getByLabel('Name', { exact: true }).fill('Heights');

    await button(page, 'Add round').click();
    const text = page.getByRole('textbox', { name: 'Question', exact: true });
    const answer = page.getByLabel('Answer', { exact: true });
    await text.fill('How high is Mount Everest?');
    await page.getByRole('radio', { name: 'Estimation' }).check();
    await page.getByLabel('What is estimated').selectOption({ label: 'Length' });
    await page.getByLabel('Unit of the answer').selectOption({ label: 'm (meters)' });
    await answer.pressSequentially('8848.86');
    await expect(answer).toHaveValue('8 848.86');

    await putFile(page, PICTURE);
    await chooseFile(page, 'Add media', PICTURE.name);
    await expectPictureLoaded(page);

    await page.keyboard.press('Control+s');
    await expect(page.getByText('All changes saved')).toBeVisible();
    await button(page, 'Back').click();

    await button(page, /^Create/).click();
    await chooseFile(page, 'Open .battle file', 'My first battle.battle');
    await expect(page.getByLabel('Description')).toHaveValue('Made by a test');
    await expect(page.getByRole('radio', { name: 'Rising: 1, 2, 3…' })).toBeChecked();
    await button(page, 'Game 1: Heights').click();
    await button(page, 'Round 1: How high is Mount Everest?').click();
    await expect(text).toHaveValue('How high is Mount Everest?');
    await expect(answer).toHaveValue('8 848.86');
    await expectPictureLoaded(page);

    // The opened file is overwritten, and still contains the picture afterwards.
    await text.fill('How high is the highest mountain?');
    await button(page, 'Save').click();
    await expect(page.getByText('All changes saved')).toBeVisible();
    await expectPictureLoaded(page);
    expect((await readFile(page, 'My first battle.battle')).subarray(0, 2).toString()).toBe('PK');
});

test('rounds and games can be reordered, duplicated and deleted', async ({ openApp }) => {
    const page = await openApp('Ada');
    await createBattle(page, 'Order');
    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    for (const question of ['First', 'Second', 'Third']) {
        await button(page, 'Add round').click();
        await page.getByRole('textbox', { name: 'Question', exact: true }).fill(question);
    }
    const rounds = page.getByRole('list', { name: 'Rounds' }).getByRole('listitem');
    await expect(rounds).toHaveText([/First/, /Second/, /Third/]);

    await button(page, 'Round 3: Third').press('Alt+ArrowUp');
    await expect(rounds).toHaveText([/First/, /Third/, /Second/]);
    await rounds.nth(0).dragTo(rounds.nth(2));
    await expect(rounds).toHaveText([/Third/, /Second/, /First/]);

    await button(page, 'Round 2: Second').click();
    await button(page, 'Duplicate round').click();
    await expect(rounds).toHaveText([/Third/, /Second/, /Second/, /First/]);
    await button(page, 'Delete round').click();
    await button(page, 'Delete').click();
    await expect(rounds).toHaveText([/Third/, /Second/, /First/]);
});

test('unsaved changes are not lost by accident', async ({ openApp }) => {
    const page = await openApp('Ada');
    await createBattle(page, 'Draft');
    await page.getByLabel('Description').fill('Not saved');
    await button(page, 'Back').click();
    await expect(page.getByRole('dialog', { name: 'Save your changes?' })).toBeVisible();
    await button(page, 'Cancel').click();
    await expect(page.getByLabel('Description')).toHaveValue('Not saved');

    // Browsers that cannot write files get a download instead.
    const download = page.waitForEvent('download');
    await button(page, 'Save').click();
    expect((await download).suggestedFilename()).toBe('Draft.battle');
});

test('problems are shown at their fields and in the list of errors', async ({ openApp }) => {
    const page = await openApp('Ada');
    await createBattle(page, 'Problems');
    await button(page, 'Overview').click();
    await expect(page.getByText('The battle has no games.')).toBeVisible();

    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    const name = page.getByLabel('Name', { exact: true });
    const nameMissing = page.getByText('The game has no name.');
    await expect(nameMissing).toBeHidden();
    await name.focus();
    await name.blur();
    await expect(nameMissing).toBeVisible();
    await name.fill('Named');
    await expect(nameMissing).toBeHidden();

    // Missing rounds are also a problem of the settings, and those of a round are not.
    const settings = page.getByRole('navigation', { name: 'Game 1: Named' }).getByRole('button', {
        name: 'Settings',
    });
    await expect(settings.getByTestId('problem-error')).toBeVisible();
    await button(page, 'Add round').click();
    await expect(settings.getByTestId('problem-error')).toBeHidden();
    await page.getByRole('textbox', { name: 'Question', exact: true }).fill('Who?');
    await expect(page.getByText('There is no answer.')).toBeHidden();

    await button(page, 'General settings').click();
    await page.getByRole('radio', { name: 'Best of' }).check();
    await expect(page.getByText('Best of 3 is set, but there is only 1 game.')).toBeVisible();

    await button(page, 'Errors').click();
    await expect(page.getByRole('row')).toHaveCount(3);
    await button(page, 'Show Game 1, round 1: There is no answer.').click();
    const answer = page.getByLabel('Answer', { exact: true });
    await expect(answer).toBeFocused();
    await expect(answer).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByText('There is no answer.')).toBeVisible();
});

test('changes can be undone, also after deleting without a warning', async ({ openApp }) => {
    const page = await openApp('Ada');
    await createBattle(page, 'Undo');
    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    const text = page.getByRole('textbox', { name: 'Question', exact: true });
    for (const question of ['First', 'Second', 'Third']) {
        await button(page, 'Add round').click();
        await text.fill(question);
    }
    const rounds = page.getByRole('list', { name: 'Rounds' }).getByRole('listitem');

    await button(page, 'Delete round').click();
    await page.getByLabel('Do not warn me anymore this session').check();
    await button(page, 'Delete').click();
    await expect(rounds).toHaveText([/First/, /Second/]);
    await button(page, 'Delete round').click();
    await expect(rounds).toHaveText([/First/]);
    await page.keyboard.press('Control+z');
    await page.keyboard.press('Control+z');
    await expect(rounds).toHaveText([/First/, /Second/, /Third/]);
    await expect(text).toHaveValue('Third');

    // Typing is a single step, and the field can be used right away afterwards.
    await text.press('End');
    await text.pressSequentially(' question');
    await page.keyboard.press('Control+z');
    await expect(text).toHaveValue('Third');
    await expect(text).toBeFocused();
    await page.keyboard.press('Control+Shift+z');
    await expect(text).toHaveValue('Third question');

    // Games still ask.
    await page.getByRole('navigation').getByRole('button', { name: 'Settings', exact: true }).click();
    await button(page, 'Delete game').click();
    await button(page, 'Delete').click();
    await expect(button(page, 'Game 1')).toBeHidden();
    await button(page, 'Undo (Ctrl+Z)').click();
    await expect(rounds).toHaveCount(3);
});

test('rounds can be turned into tiebreakers', async ({ openApp }) => {
    const page = await openApp('Ada');
    await createBattle(page, 'Ties');
    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    for (const question of ['First', 'Second', 'Third']) {
        await button(page, 'Add round').click();
        await page.getByRole('textbox', { name: 'Question', exact: true }).fill(question);
    }
    const itemsOf = (name: string) => page.getByRole('list', { name, exact: true }).getByRole('listitem');
    const rounds = itemsOf('Rounds');
    const tiebreakers = itemsOf('Tiebreakers');

    await page.getByRole('checkbox', { name: 'Tiebreaker' }).check();
    await expect(tiebreakers).toHaveText([/T1.*Third/]);
    await expect(page.getByRole('heading', { name: 'Tiebreaker 1', exact: true })).toBeVisible();
    await page.keyboard.press('Control+z');
    await expect(tiebreakers).toHaveCount(0);

    // Into the empty section, and then in front of what is already there.
    await rounds.nth(0).dragTo(page.getByText('Drag rounds here that are only played if there is a tie.'));
    await expect(tiebreakers).toHaveText([/First/]);
    await rounds.nth(1).dragTo(tiebreakers.nth(0), { targetPosition: { x: 20, y: 3 } });
    await expect(tiebreakers).toHaveText([/Third/, /First/]);
    await expect(rounds).toHaveText([/Second/]);

    const third = page.getByRole('button', { name: /: Third$/ });
    await third.press('Alt+ArrowUp');
    await expect(rounds).toHaveText([/Second/, /Third/]);
    await expect(third).toBeFocused();
    await page.keyboard.press('Alt+ArrowDown');
    await expect(tiebreakers).toHaveText([/Third/, /First/]);

    await button(page, 'General settings').click();
    await button(page, 'Overview').click();
    await expect(page.getByRole('cell', { name: '1 + 2 tiebreakers' })).toBeVisible();
});

test('several rounds can be created from files', async ({ openApp }) => {
    const page = await openApp('Ada');
    await createBattle(page, 'Pictures');
    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    await button(page, 'Defaults').click();
    const question = page.getByRole('textbox', { name: 'Question', exact: true });
    const answer = page.getByLabel('Answer', { exact: true });
    await question.fill('Which year?');
    await page.getByRole('radio', { name: 'Estimation' }).check();

    const chooser = page.waitForEvent('filechooser');
    await button(page, 'Create multiple rounds from media').click();
    const named = (name: string) => ({ ...PICTURE, name });
    await (
        await chooser
    ).setFiles([named('1990.png'), named('800.png'), named('Unknown.png'), named('a.txt')]);
    const dialog = page.getByRole('dialog', { name: 'Create 4 rounds' });
    await expect(dialog.getByLabel('Question', { exact: true })).toHaveValue('Which year?');
    await dialog.getByLabel('Answer', { exact: true }).fill('%title%');
    await button(page, 'Create 4 rounds').click();
    await expect(page.getByText('3 rounds were created from 4 files.')).toBeVisible();
    await expect(page.getByRole('dialog').getByText('a.txt')).toBeVisible();
    await button(page, 'Close').click();

    const rounds = page.getByRole('list', { name: 'Rounds' }).getByRole('listitem');
    await expect(rounds).toHaveText([/800/, /1990/, /Unknown/]);
    await button(page, 'Round 2: 1990').click();
    await expect(question).toHaveValue('Which year?');
    await expect(answer).toHaveValue('1 990');
    await expect(page.getByLabel('Short name (optional)')).toHaveValue('1990');
    await expectPictureLoaded(page);
    await button(page, 'Round 3: Unknown').click();
    await expect(answer).toHaveValue('');

    await page.keyboard.press('Control+z');
    await expect(rounds).toHaveCount(0);
});

test('files can be dropped on a question, and nowhere else', async ({ openApp }) => {
    const page = await openApp('Ada');
    await createBattle(page, 'Drop');
    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    await button(page, 'Add round').click();
    const files = await page.evaluateHandle((content) => {
        const transfer = new DataTransfer();
        const bytes = Uint8Array.from(atob(content), (character) => character.charCodeAt(0));
        transfer.items.add(new File([bytes], 'dot.png'));
        return transfer;
    }, PICTURE.buffer.toString('base64'));
    const area = page.getByRole('region', { name: 'Question' });
    await area.dispatchEvent('dragover', { dataTransfer: files });
    await expect(area).toHaveAttribute('data-drop', 'true');
    await area.dispatchEvent('drop', { dataTransfer: files });
    await expectPictureLoaded(page);

    const isIgnored = await page.evaluate((dataTransfer) => {
        const event = new DragEvent('drop', { dataTransfer, bubbles: true, cancelable: true });
        document.querySelector('nav')?.dispatchEvent(event);
        return event.defaultPrevented;
    }, files);
    expect(isIgnored).toBe(true);
});

test('a question with several texts cannot be edited', async ({ openApp }) => {
    const page = await openApp('Ada');
    const round = { question: 'One', secondText: 'Two', answer: 'Yes', answerType: INPUT };
    await button(page, /^Create/).click();
    await chooseFile(page, 'Open .battle file', await battleFile('two.battle', [[round]]));
    await expect(page.getByText(/Game 1, round 1: The question has several texts/)).toBeVisible();
});

test('several rounds can be edited at once', async ({ openApp }) => {
    const page = await openApp('Ada');
    await createBattle(page, 'Several');
    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    const question = page.getByRole('textbox', { name: 'Question', exact: true });
    const answer = page.getByLabel('Answer', { exact: true });
    const estimation = page.getByRole('radio', { name: 'Estimation' });
    for (const text of ['One', 'Two', 'Three', 'Four']) {
        await button(page, 'Add round').click();
        await question.fill(text);
        await answer.fill('Same');
    }
    const itemsOf = (name: string) => page.getByRole('list', { name, exact: true }).getByRole('listitem');
    const rounds = itemsOf('Rounds');
    const titled = (name: string) => page.getByRole('heading', { name, exact: true });

    await rounds.nth(0).click();
    await rounds.nth(2).click({ modifiers: ['Shift'] });
    await rounds.nth(1).click({ modifiers: ['ControlOrMeta'] });
    await expect(titled('2 rounds')).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Game 1' }).locator('li[data-selected]')).toHaveText([
        /One/,
        /Three/,
    ]);

    // Different values stay as they are until something is entered.
    await expect(answer).toHaveValue('Same');
    await expect(question).toHaveValue('');
    await expect(question).toHaveAttribute('placeholder', 'multiple');
    await question.focus();
    await question.blur();
    await expect(rounds).toHaveText([/One/, /Two/, /Three/, /Four/]);
    await question.fill('Both');
    await expect(rounds).toHaveText([/Both/, /Two/, /Both/, /Four/]);
    await page.keyboard.press('Control+z');
    await expect(rounds).toHaveText([/One/, /Two/, /Three/, /Four/]);
    await expect(titled('2 rounds')).toBeVisible();

    // Problems say how many rounds are affected.
    await answer.fill('');
    await answer.blur();
    await expect(page.getByText('There is no answer. (2 rounds)')).toBeVisible();
    await button(page, 'Add round').click();
    await rounds.nth(0).click({ modifiers: ['ControlOrMeta'] });
    await expect(page.getByText('There is no answer. (2 rounds)')).toBeVisible();
    await page.keyboard.press('Control+z');
    await expect(rounds).toHaveCount(4);
    await page.keyboard.press('Control+z');

    // A number and a text cannot be edited together.
    await rounds.nth(0).click();
    await estimation.check();
    await answer.fill('5');
    await rounds.nth(1).click({ modifiers: ['ControlOrMeta'] });
    await expect(answer).toBeDisabled();
    await expect(
        page.getByRole('radiogroup', { name: 'Answer type' }).getByRole('radio', { checked: true }),
    ).toHaveCount(0);
    await estimation.check();
    await expect(answer).toBeEnabled();
    await expect(answer).toHaveAttribute('placeholder', 'multiple');
    await answer.focus();
    await answer.blur();
    await rounds.nth(0).click();
    await expect(answer).toHaveValue('5');

    // New files are added to all, even if the others are different.
    await chooseFile(page, 'Add media', PICTURE);
    await expectPictureLoaded(page);
    await rounds.nth(1).click({ modifiers: ['Shift'] });
    await expect(page.getByText('The rounds have different files')).toBeVisible();
    // A new change means that there is nothing to redo anymore, which shows when the file has been added.
    await question.fill('Changed');
    await page.keyboard.press('Control+z');
    const redo = button(page, 'Redo (Ctrl+Y)');
    await expect(redo).toBeEnabled();
    await chooseFile(page, 'Add media', PICTURE);
    await expect(redo).toBeDisabled();
    await rounds.nth(1).click();
    await expect(page.getByRole('group', { name: 'Picture' })).toHaveCount(1);
    await rounds.nth(0).click();
    await expect(page.getByRole('group', { name: 'Picture' })).toHaveCount(2);
});

test('several rounds can be moved, duplicated and deleted at once', async ({ openApp }) => {
    const page = await openApp('Ada');
    await createBattle(page, 'Group');
    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    for (const text of ['One', 'Two', 'Three', 'Four']) {
        await button(page, 'Add round').click();
        await page.getByRole('textbox', { name: 'Question', exact: true }).fill(text);
    }
    const itemsOf = (name: string) => page.getByRole('list', { name, exact: true }).getByRole('listitem');
    const rounds = itemsOf('Rounds');
    const tiebreakers = itemsOf('Tiebreakers');
    const selected = page.getByRole('navigation', { name: 'Game 1' }).locator('li[data-selected]');

    await rounds.nth(0).click();
    await rounds.nth(2).click({ modifiers: ['ControlOrMeta'] });
    // Dropped on one of the selected rounds, nothing happens.
    await rounds.nth(0).dragTo(rounds.nth(2));
    await expect(rounds).toHaveText([/One/, /Two/, /Three/, /Four/]);
    await rounds.nth(0).dragTo(rounds.nth(3));
    await expect(rounds).toHaveText([/Two/, /Four/, /One/, /Three/]);
    // A round that is not selected moves alone.
    await rounds.nth(0).dragTo(rounds.nth(1));
    await expect(rounds).toHaveText([/Four/, /Two/, /One/, /Three/]);
    await expect(selected).toHaveText([/One/, /Three/]);

    await button(page, 'Duplicate 2 rounds').click();
    await expect(rounds).toHaveText([/Four/, /Two/, /One/, /Three/, /One/, /Three/]);
    await expect(rounds.nth(4)).toHaveAttribute('data-selected');
    await expect(selected).toHaveCount(2);

    const checkbox = page.getByRole('checkbox', { name: 'Tiebreaker' });
    await checkbox.check();
    await expect(tiebreakers).toHaveText([/One/, /Three/]);
    await rounds.nth(0).click({ modifiers: ['ControlOrMeta'] });
    await expect(checkbox).toBeChecked({ indeterminate: true });
    await checkbox.click();
    await expect(tiebreakers).toHaveText([/One/, /Three/, /Four/]);

    await button(page, 'Delete 3 rounds').click();
    await expect(page.getByRole('dialog', { name: 'Delete 3 rounds?' })).toBeVisible();
    await button(page, 'Delete').click();
    await expect(tiebreakers).toHaveCount(0);
    await expect(rounds).toHaveText([/Two/, /One/, /Three/]);
    await page.keyboard.press('Control+z');
    await expect(tiebreakers).toHaveCount(3);
    await expect(selected).toHaveCount(3);
});

test('the names of the games are shown while the mouse is over them', async ({ openApp }) => {
    const page = await openApp('Ada');
    await createBattle(page, 'Columns');
    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    await page.getByLabel('Name', { exact: true }).fill('Capitals');
    await button(page, 'Add round').click();
    const longName = 'A very long name that does not fit into the narrow column at all';
    await page.getByLabel('Short name (optional)').fill(longName);

    // Long names are shortened, and do not make the column wider.
    const column = page.getByRole('navigation', { name: 'Game 1: Capitals' });
    const roundName = column.getByText(longName);
    const rightEdgeOf = (locator: typeof column) =>
        locator.evaluate((element) => element.getBoundingClientRect().right);
    expect(await roundName.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
    expect(await rightEdgeOf(button(page, 'Add round'))).toBeLessThan(await rightEdgeOf(column));

    const main = page.getByRole('main');
    const before = await main.boundingBox();
    const gameName = page.getByRole('list', { name: 'Games' }).getByText('Capitals');
    await expect(gameName).toBeHidden();
    await button(page, 'Game 1: Capitals').hover();
    await expect(gameName).toBeVisible();
    await expect(roundName).toBeHidden();
    await expect.poll(async () => (await main.boundingBox())?.x).toBe(before?.x);
    await main.hover();
    await expect(gameName).toBeHidden();
    await expect(roundName).toBeVisible();

    await button(page, 'Game 1: Capitals').click();
    await expect(gameName).toBeHidden();
    await expect(roundName).toBeVisible();
});

test('nothing jumps while games and rounds swap their widths', async ({ openApp }) => {
    const page = await openApp('Ada');
    await createBattle(page, 'Animation');
    const expectNoJumps = async (rounds: string) => {
        await page.getByRole('main').hover();
        await page.waitForTimeout(300);
        /** Top and height of everything in both columns, in every frame until the animation is over. */
        const jumps = page.evaluate(async () => {
            const measure = () =>
                [...document.querySelectorAll('nav :is(h2, h3, hr, p, ol, li, button)')].map((element) => {
                    const { top, height } = element.getBoundingClientRect();
                    const name = `${element.tagName} ${element.textContent.slice(0, 20)}`;
                    return `${name}: ${top.toFixed(1)} + ${height.toFixed(1)}`;
                });
            const before = measure();
            const changed = new Set<string>();
            const end = performance.now() + 900;
            while (performance.now() < end) {
                await new Promise(requestAnimationFrame);
                measure().forEach((place, index) => {
                    if (place !== before[index]) changed.add(`${before[index]} -> ${place}`);
                });
            }
            return [...changed];
        });
        await page.waitForTimeout(100);
        await page.getByRole('navigation', { name: 'Creator' }).hover({ position: { x: 30, y: 300 } });
        await page.waitForTimeout(300);
        await page.getByRole('main').hover();
        expect(await jumps, rounds).toEqual([]);
    };
    await expectNoJumps('general settings');

    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    await page.getByLabel('Name', { exact: true }).fill('A long name that needs several lines');
    await page.getByLabel('Name', { exact: true }).blur();
    await expectNoJumps('no rounds');

    await button(page, 'Add round').click();
    await button(page, 'Add round').click();
    await page.getByLabel('Tiebreaker', { exact: true }).check();
    await expectNoJumps('tiebreaker round');

    // Enough for a scrollbar.
    for (let count = 0; count < 12; count++) await button(page, 'Add round').click();
    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    await page.getByLabel('Tiebreaker', { exact: true }).check();
    await button(page, /^Game 1/).click();
    await expectNoJumps('tiebreaker game and many rounds');
});

test('a game can be the tiebreaker of the battle', async ({ openApp }) => {
    const page = await openApp('Ada');
    await createBattle(page, 'Decider');
    for (const name of ['One', 'Two', 'Three']) {
        await button(page, 'Add game').click();
        await button(page, 'Simple question-answer').click();
        await page.getByLabel('Name', { exact: true }).fill(name);
    }
    const itemsOf = (name: string) => page.getByRole('list', { name, exact: true }).getByRole('listitem');
    const games = itemsOf('Games');
    const tiebreaker = itemsOf('Tiebreaker game');
    await page.getByRole('checkbox', { name: 'Tiebreaker' }).check();
    await expect(page.getByRole('heading', { name: 'Tiebreaker game', exact: true })).toBeVisible();
    await expect(games).toHaveText([/One/, /Two/]);
    await expect(tiebreaker).toHaveText([/T.*Three/]);

    // There is only one, so they change places.
    await games.nth(0).dragTo(tiebreaker.nth(0));
    await expect(tiebreaker).toHaveText([/One/]);
    await expect(games).toHaveText([/Two/, /Three/]);
    await tiebreaker.nth(0).dragTo(games.nth(0), { targetPosition: { x: 20, y: 3 } });
    await expect(games).toHaveText([/One/, /Two/, /Three/]);
    await expect(tiebreaker).toHaveCount(0);
});

test('Ctrl+A selects all rounds outside of text fields', async ({ openApp }) => {
    const page = await openApp('Ada');
    await createBattle(page, 'All');
    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    const question = page.getByRole('textbox', { name: 'Question', exact: true });
    for (const text of ['One', 'Two', 'Three']) {
        await button(page, 'Add round').click();
        await question.fill(text);
    }
    await page.getByRole('checkbox', { name: 'Tiebreaker' }).check();
    const selected = page.getByRole('navigation', { name: 'Game 1' }).locator('li[data-selected]');
    await question.press('Control+a');
    await expect(selected).toHaveText([/Three/]);
    await button(page, 'Round 1: One').click();
    await page.keyboard.press('Control+a');
    await expect(selected).toHaveText([/One/, /Two/]);
    await page.keyboard.press('Control+a');
    await expect(selected).toHaveText([/One/, /Two/, /Three/]);
});
