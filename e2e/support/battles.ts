import { readFile } from 'node:fs/promises';
import { BlobReader, BlobWriter, configure, TextReader, ZipWriter } from '@zip.js/zip.js/index-native.js';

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
    /** Parts of the question, after the pictures. Videos are always the one of the example battle. */
    media?: { type: 'image' | 'video'; value: string; playback?: object; effects?: object[] }[];
    answerMedia?: { type: 'image' | 'video'; value: string; autoStart?: boolean }[];
    answer?: string | number | string[] | object;
    answerType: Record<string, unknown>;
}

export const BUZZER = { type: 'buzzer', openAgain: true, bannedAfterWrong: true };
export const INPUT = { type: 'input' };
export const METERS = { type: 'estimation', unitType: 'length', unit: 'meter' };

/** All pictures that belong to the answer type, e.g. those of hints. */
function picturesIn(value: unknown): string[] {
    if (typeof value !== 'object' || value === null) return [];
    return Object.entries(value).flatMap(([key, content]) =>
        (key === 'image' || key === 'solutionImage') && typeof content === 'string'
            ? [content]
            : picturesIn(content),
    );
}

const PICTURE =
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#b5483a"/></svg>';

const VIDEO = new URL('../../examples/example-battle/1/assets/fractal.mp4', import.meta.url);

/** Creates a .battle file that is independent of the Creator. */
export async function battleFile(
    fileName: string,
    games: TestRound[][],
    tiebreakerCount = 0,
    tiebreakerGames = 0,
    /** Additions to every game.json. */
    settings: object = {},
): Promise<TestFile> {
    const { zip, add, finish } = await startFile(
        fileName,
        games.map(() => 'simple-question-answer'),
        tiebreakerGames,
    );
    for (const [index, rounds] of games.entries()) {
        await add(`${index}/game.json`, {
            name: `Game ${String.fromCharCode(65 + index)}`,
            winCondition: { type: 'playAll' },
            tiebreakerCount,
            defaults: { answerType: BUZZER },
            ...settings,
            rounds: rounds.map(({ question, secondText, pictures = [], media = [], ...round }) => ({
                question: [
                    ...[question, secondText ?? []].flat().map((value) => ({ type: 'text', value })),
                    ...pictures.map((value) => ({ type: 'image', value })),
                    ...media,
                ],
                ...round,
            })),
        });
    }
    for (const [index, rounds] of games.entries()) {
        const media = rounds.flatMap((round) => [...(round.media ?? []), ...(round.answerMedia ?? [])]);
        const images = media.filter(({ type }) => type === 'image').map(({ value }) => value);
        for (const name of new Set([
            ...rounds.flatMap(({ pictures = [], answerType }) => [...pictures, ...picturesIn(answerType)]),
            ...images,
        ])) {
            await zip.add(`${index}/assets/${name}`, new TextReader(PICTURE));
        }
        for (const name of new Set(media.filter(({ type }) => type === 'video').map(({ value }) => value))) {
            await zip.add(`${index}/assets/${name}`, new BlobReader(new Blob([await readFile(VIDEO)])));
        }
    }
    return finish();
}

interface RoundOfKind {
    kind: string;
    [key: string]: unknown;
}

/** A single game with rounds of different kinds. They are as in the file. */
async function kindsFile(
    gameType: string,
    fileName: string,
    rounds: RoundOfKind[],
    /** Additions to the game.json. */
    settings: object = {},
): Promise<TestFile> {
    const { zip, add, finish } = await startFile(fileName, [gameType]);
    await add('0/game.json', {
        name: 'Game A',
        winCondition: { type: 'playAll' },
        defaults: { kind: rounds[0]?.kind },
        ...settings,
        rounds,
    });
    for (const name of new Set(picturesIn([rounds, settings]))) {
        await zip.add(`0/assets/${name}`, new TextReader(PICTURE));
    }
    return finish();
}

/** A single game in which players take turns. */
export const turnsFile = (fileName: string, rounds: RoundOfKind[], settings?: object) =>
    kindsFile('taking-turns', fileName, rounds, settings);

/** A single game in which many questions or items follow each other. */
export const successionFile = (fileName: string, rounds: RoundOfKind[], settings?: object) =>
    kindsFile('quick-succession', fileName, rounds, settings);

/** Starts with the battle.json. */
async function startFile(fileName: string, gameTypes: string[], tiebreakerCount = 0) {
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
        tiebreakerCount,
        games: gameTypes.map((gameType) => ({ gameType })),
    });
    const finish = async (): Promise<TestFile> => {
        const blob = await zip.close();
        return {
            name: fileName,
            mimeType: 'application/zip',
            buffer: Buffer.from(await blob.arrayBuffer()),
        };
    };
    return { zip, add, finish };
}

export async function exampleBattle(): Promise<TestFile> {
    return {
        name: 'example.battle',
        mimeType: 'application/zip',
        buffer: await readFile(new URL('../../examples/example.battle', import.meta.url)),
    };
}

/** For choosing a file in the Creator. */
export const PICTURE_FILE: TestFile = {
    name: 'picture.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(PICTURE),
};
