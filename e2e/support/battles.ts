import { readFile } from 'node:fs/promises';
import { BlobWriter, configure, TextReader, ZipWriter } from '@zip.js/zip.js/index-native.js';

configure({ useWebWorkers: false });

/** What a file chooser of Playwright accepts. */
export interface TestFile {
    name: string;
    mimeType: string;
    buffer: Buffer;
}

interface TestRound {
    question: string;
    /** Can be played, but not edited. */
    secondText?: string;
    /** The file gets a simple picture for each name. */
    pictures?: string[];
    answer?: string | number | string[] | object;
    answerType: Record<string, unknown>;
}

export const BUZZER = { type: 'buzzer', openAgain: true, bannedAfterWrong: true };
export const INPUT = { type: 'input' };
export const METERS = { type: 'estimation', unitType: 'length', unit: 'meter' };

const PICTURE =
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#b5483a"/></svg>';

/** Creates a .battle file that is independent of the Creator. */
export async function battleFile(
    fileName: string,
    games: TestRound[][],
    tiebreakerCount = 0,
    tiebreakerGames = 0,
): Promise<TestFile> {
    const zip = new ZipWriter(new BlobWriter('application/zip'));
    const add = (path: string, content: unknown) => zip.add(path, new TextReader(JSON.stringify(content)));
    await add('battle.json', {
        // Older files still have to work.
        formatVersion: 1,
        appVersion: '0.1.0',
        id: '0d3f7c6e-9f1b-4a55-8f5f-0d8f5c1f7a10',
        lastEdited: '2026-01-01T12:00:00.000Z',
        name: 'Test battle',
        description: '',
        playersMin: 1,
        playersMax: 8,
        winCondition: { type: 'playAll' },
        pointAllocation: 'linear',
        assets: {},
        tiebreakerCount: tiebreakerGames,
        games: games.map(() => ({ gameType: 'simple-question-answer' })),
    });
    for (const [index, rounds] of games.entries()) {
        await add(`${index}/game.json`, {
            name: `Game ${String.fromCharCode(65 + index)}`,
            winCondition: { type: 'playAll' },
            tiebreakerCount,
            defaults: { answerType: BUZZER },
            rounds: rounds.map(({ question, secondText, pictures = [], ...round }) => ({
                question: [
                    ...[question, secondText ?? []].flat().map((value) => ({ type: 'text', value })),
                    ...pictures.map((value) => ({ type: 'image', value })),
                ],
                ...round,
            })),
        });
    }
    for (const [index, rounds] of games.entries()) {
        for (const name of new Set(rounds.flatMap(({ pictures = [] }) => pictures))) {
            await zip.add(`${index}/assets/${name}`, new TextReader(PICTURE));
        }
    }
    const blob = await zip.close();
    return { name: fileName, mimeType: 'application/zip', buffer: Buffer.from(await blob.arrayBuffer()) };
}

export async function exampleBattle(): Promise<TestFile> {
    return {
        name: 'example.battle',
        mimeType: 'application/zip',
        buffer: await readFile(new URL('../../examples/example.battle', import.meta.url)),
    };
}
