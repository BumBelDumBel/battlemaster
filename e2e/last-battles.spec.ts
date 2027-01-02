import type { Page } from '@playwright/test';
import { button, chooseFile, createBattle, expect, putFile, test } from './support/app.ts';
import { battleFile } from './support/battles.ts';

const entries = (page: Page) => page.getByRole('region', { name: 'Last battles' }).getByRole('listitem');

async function deleteFile(page: Page, name: string): Promise<void> {
    await page.evaluate(
        async (fileName) => (await navigator.storage.getDirectory()).removeEntry(fileName),
        name,
    );
}

test('battles can be opened again without looking for the file', async ({ openApp }, testInfo) => {
    const page = await openApp('Ada', { savesFiles: true });
    await button(page, /^Create/).click();
    await expect(page.getByLabel('Name of the new battle')).toBeVisible();
    await expect(entries(page)).toHaveCount(0);
    await button(page, 'Cancel').click();

    // Saving a new battle adds it, and the list survives reloading.
    await createBattle(page, 'First');
    await page.keyboard.press('Control+s');
    await expect(page.getByText('All changes saved')).toBeVisible();
    await button(page, 'Back').click();
    await page.reload();

    // So does choosing a file for hosting.
    const file = await battleFile('second.battle', [
        [{ question: 'Who?', answer: 'Me', answerType: { type: 'input' } }],
    ]);
    await putFile(page, file);
    await button(page, /^Host/).click();
    await expect(entries(page)).toHaveCount(1);
    await chooseFile(page, 'Choose .battle file', 'second.battle');
    await expect(page.getByText('second.battle')).toBeVisible();
    await expect(entries(page)).toHaveCount(0);
    await button(page, 'Cancel').click();

    await button(page, /^Create/).click();
    await expect(entries(page)).toHaveText([/second\.battle/, /First.*First\.battle/]);
    await page.screenshot({ path: testInfo.outputPath('create.png') });
    await entries(page).nth(1).getByRole('button').first().click();
    await expect(page.getByLabel('Name', { exact: true })).toHaveValue('First');

    // It is the same file again, so it can be saved without choosing a location.
    await page.getByLabel('Name', { exact: true }).fill('Renamed');
    await page.keyboard.press('Control+s');
    await expect(page.getByText('All changes saved')).toBeVisible();
    await button(page, 'Back').click();

    await button(page, /^Host/).click();
    await expect(entries(page)).toHaveText([/Renamed.*First\.battle/, /second\.battle/]);
    await page.screenshot({ path: testInfo.outputPath('host.png') });
    await entries(page).nth(1).getByRole('button').first().click();
    await expect(button(page, 'Choose location')).toBeEnabled();
    await button(page, 'Cancel').click();

    await deleteFile(page, 'second.battle');
    await button(page, /^Host/).click();
    await entries(page).first().getByRole('button').first().click();
    await expect(page.getByText('second.battle was not found.', { exact: false })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('missing.png') });
    await button(page, 'Remove from the list').click();
    await expect(entries(page)).toHaveText([/First\.battle/]);
    await button(page, 'Remove Renamed from the list').click();
    await expect(entries(page)).toHaveCount(0);
});

test('there is no list if the browser cannot remember files', async ({ openApp }) => {
    const page = await openApp('Ada');
    const file = await battleFile('a.battle', [
        [{ question: 'Who?', answer: 'Me', answerType: { type: 'input' } }],
    ]);
    await button(page, /^Host/).click();
    await chooseFile(page, 'Choose .battle file', file);
    await expect(button(page, 'Open lobby')).toBeEnabled();
    await button(page, 'Cancel').click();
    await button(page, /^Create/).click();
    await expect(button(page, 'Open .battle file')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Last battles' })).toHaveCount(0);
});
