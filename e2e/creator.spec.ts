import type { Page } from '@playwright/test';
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
    await page.getByLabel('Points for winning a game').selectOption({ label: '1 for every game' });

    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    await page.getByLabel('Name', { exact: true }).fill('Heights');

    await button(page, 'Add round').click();
    const text = page.getByLabel('Text', { exact: true });
    const answer = page.getByLabel('Answer', { exact: true });
    await text.fill('How high is Mount Everest?');
    await page.getByLabel('Answer type').selectOption({ label: 'Estimation' });
    await page.getByLabel('What is estimated').selectOption({ label: 'Length' });
    await page.getByLabel('Unit of the answer').selectOption({ label: 'Meters (m)' });
    await answer.pressSequentially('8848.86');
    await expect(answer).toHaveValue('8 848.86');

    await button(page, 'Picture').click();
    await putFile(page, PICTURE);
    await chooseFile(page, 'Choose file', PICTURE.name);
    await expectPictureLoaded(page);

    await page.keyboard.press('Control+s');
    await expect(page.getByText('All changes saved')).toBeVisible();
    await button(page, 'Back').click();

    await button(page, /^Create/).click();
    await chooseFile(page, 'Open .battle file', 'My first battle.battle');
    await expect(page.getByLabel('Description')).toHaveValue('Made by a test');
    await expect(page.getByLabel('Points for winning a game')).toHaveValue('constant');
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
        await page.getByLabel('Text', { exact: true }).fill(question);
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
