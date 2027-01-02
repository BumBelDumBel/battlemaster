import { button, expect, test } from './support/app.ts';

test('the browser check shows limitations and tests the connection', async ({ openApp }) => {
    const page = await openApp('Ada');
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await button(page, 'Check browser').click();
    // By default, the tests hide the function for saving files directly.
    await expect(page.getByText('The .bpg file is not updated automatically')).toBeVisible();

    await button(page, 'Test connection').click();
    // The tests run without the internet, so this is exactly what should come out.
    await expect(page.getByText('Probably only works in your own network')).toBeInViewport();
    await expect(page.getByText('Has arrived through a real connection.')).toBeVisible();

    await button(page, 'Copy result').click();
    await expect(button(page, 'Copied')).toBeVisible();
    const report = await page.evaluate(() => navigator.clipboard.readText());
    expect(report).toMatch(/^Battlemaster check with Chrom/);
    expect(report).toContain('[ok] Test message');
    expect(report).toContain('[!] Saving the progress of a battle');

    await button(page, 'Close').click();
    await expect(page.getByRole('dialog')).toBeHidden();
});

test('the main menu warns if the browser cannot draw maps and effects', async ({ openApp }) => {
    const page = await openApp('Ada');
    await expect(button(page, 'Check browser')).toBeVisible();
    await page.addInitScript(() => {
        HTMLCanvasElement.prototype.getContext = () => null;
    });
    await page.reload();
    await button(page, 'Check browser: maps and effects do not work').click();
    await expect(page.getByText('because WebGL 2 is missing')).toBeVisible();
});
