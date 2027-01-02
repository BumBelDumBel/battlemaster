import { z } from 'zod';
import { pointAllocationSchema } from '../battle/pointAllocation.ts';
import { winConditionSchema } from '../battle/winCondition.ts';
import {
    checkStructure,
    migrate,
    parseJson,
    readFormatVersion,
    withFormatVersion,
    type Migration,
} from './fileFormat.ts';

export const BATTLE_JSON = 'battle.json';
export const SKIN_CSS = 'skin.css';
export const GAME_JSON = 'game.json';
export const ASSETS_FOLDER = 'assets/';

/** Version of the whole .battle file, i.e. battle.json and all game.json files. */
export const BATTLE_FORMAT_VERSION = 10;

/** One entry for each past version, see `migrate`. */
const MIGRATIONS: readonly { battle: Migration; game: Migration }[] = [
    // Version 2 only has additions. Whatever is missing in older files has the same meaning as before.
    { battle: withFormatVersion(2), game: (data) => data },
    // Version 3 only adds maps.
    { battle: withFormatVersion(3), game: (data) => data },
    // Version 4 only adds settings for media, and the standard values are what the app did before.
    { battle: withFormatVersion(4), game: (data) => data },
    // Version 5 only adds effects for images.
    { battle: withFormatVersion(5), game: (data) => data },
    // Version 6 only adds media in answers.
    { battle: withFormatVersion(6), game: (data) => data },
    // Version 7 changes the sections of maps. Older ones are not converted, so some files cannot be read anymore.
    { battle: withFormatVersion(7), game: (data) => data },
    // Version 8 only adds answer types and years.
    { battle: withFormatVersion(8), game: (data) => data },
    // Version 9 only adds a second type of game.
    { battle: withFormatVersion(9), game: (data) => data },
    // Version 10 only adds a third type of game, and content that rounds can share.
    { battle: withFormatVersion(10), game: (data) => data },
];

export function gameFolder(index: number): string {
    return `${index}/`;
}

/** Assets must stay inside of their folder. */
export function isSafeAssetPath(path: string): boolean {
    return (
        path !== '' &&
        !path.includes('\\') &&
        !path.includes(':') &&
        path.split('/').every((part) => part !== '' && part !== '.' && part !== '..')
    );
}

export const assetPathSchema = z.string().refine(isSafeAssetPath);

export const battleJsonSchema = z
    .object({
        formatVersion: z.literal(BATTLE_FORMAT_VERSION),
        appVersion: z.string().optional(),
        id: z.string().min(1),
        lastEdited: z.string().optional(),
        name: z.string(),
        description: z.string().default(''),
        playersMin: z.int().min(1),
        playersMax: z.int().min(1),
        winCondition: winConditionSchema,
        pointAllocation: pointAllocationSchema,
        assets: z
            .object({ background: assetPathSchema.optional(), logo: assetPathSchema.optional() })
            .default({}),
        games: z.array(z.object({ gameType: z.string() })),
        /** 1 if the last game is only played if the battle is tied. */
        tiebreakerCount: z.int().min(0).max(1).default(0),
    })
    .refine((battle) => battle.tiebreakerCount <= battle.games.length, { path: ['tiebreakerCount'] })
    .refine((battle) => battle.playersMin <= battle.playersMax, { path: ['playersMin'] });

export type BattleJson = z.infer<typeof battleJsonSchema>;

/** The fields that every game.json has. Everything else is defined by the type of the game. */
export const baseGameShape = {
    name: z.string(),
    winCondition: winConditionSchema,
    /** The last rounds of the game are only played if there is a tie. This is how many of them there are. */
    tiebreakerCount: z.int().min(0).default(0),
    /** Replaces what the game type says about itself in the intro. One rule per line. */
    rules: z.string().optional(),
    /** Whether the intro explains the game. Not if it is missing. */
    showRules: z.boolean().optional(),
    /** Whether round points can fall below 0. Not possible if it is missing. */
    negativePoints: z.boolean().optional(),
    /** Values for all rounds that do not have their own. Defined by the type of the game. */
    inheritance: z.unknown().optional(),
    /** Content that several rounds use, and that is not a round itself. Defined by the type of the game. */
    pool: z.unknown().optional(),
    /** Replaces the background image of the battle during this game. */
    assets: z.object({ background: assetPathSchema.optional() }).optional(),
};

/** The own rules of a game, or nothing if there are none. */
export function customRulesOf({ rules = '' }: Pick<BaseGame, 'rules'>): string[] {
    return rules
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line !== '');
}

export type BaseGame = z.infer<z.ZodObject<typeof baseGameShape>>;

export function readBattleJson(text: string): { battle: BattleJson; formatVersion: number } {
    const raw = parseJson(text, BATTLE_JSON);
    const formatVersion = readFormatVersion(raw, BATTLE_JSON, BATTLE_FORMAT_VERSION);
    const current = migrate(
        raw,
        formatVersion,
        MIGRATIONS.map(({ battle }) => battle),
    );
    return { battle: checkStructure(battleJsonSchema, current, BATTLE_JSON), formatVersion };
}

export function readGameJson<T extends BaseGame>(
    text: string,
    file: string,
    formatVersion: number,
    schema: z.ZodType<T>,
): T {
    const current = migrate(
        parseJson(text, file),
        formatVersion,
        MIGRATIONS.map(({ game }) => game),
    );
    return checkStructure(schema, current, file);
}
