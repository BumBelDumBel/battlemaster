import type { GameProblem } from '@/application/gameModules/gameLogic.ts';
import { isInside, type Bounds } from '@/domain/geo/bounds.ts';
import { boundsOfSection } from '@/domain/geo/mapSettings.ts';
import { kilometersPerPixelAt, MAX_ZOOM } from '@/domain/geo/scale.ts';
import { findDuplicate, nameOfEntry } from '@/domain/texts/matching.ts';
import { sizeOfSpot, type SpotTarget } from '@/domain/geo/flat.ts';
import { distanceBetween, isInArea, largestPartOf, type Target } from '@/domain/geo/targets.ts';
import { normalizeColor } from '@/domain/numbers/colors.ts';
import { isDate } from '@/domain/numbers/dates.ts';
import { countDecimals, parseNumber } from '@/domain/numbers/numberFormat.ts';
import { isMeasured } from '@/domain/numbers/units.ts';
import { allowedUnitsOf, pickLimits } from './judging.ts';
import {
    answerKindOf,
    isYesNo,
    MAX_CELLS,
    maxDecimalsOf,
    MIN_CELLS,
    spotTargetOf,
    targetOf,
    type AnswerKind,
    type Answering,
    type AnswerType,
    type AnswerTypeOf,
    type FieldCell,
    type Game,
    type ImagePinType,
    type Item,
    type MapType,
    type MediaPart,
    type QuestionPart,
    type Round,
    type Solution,
} from './schema.ts';
import { effectsOf, mediaRules, startsWithSolution } from './media.ts';
import { hasTinyCells } from './field.ts';
import { MAX_ENTRIES } from './lists.ts';
import { isInOrder } from './order.ts';
import { resolveSettings } from './settings.ts';

/** The order of the list. Points and timer are inherited. */
export const DEFAULT_ANSWER_TYPES: { [T in AnswerType['type']]: AnswerTypeOf<T> } = {
    buzzer: { type: 'buzzer', openAgain: true, bannedAfterWrong: true },
    multibuzzer: { type: 'multibuzzer' },
    input: { type: 'input' },
    estimation: { type: 'estimation', unitType: 'number', maxDecimals: 2 },
    yesNo: { type: 'yesNo' },
    multipleChoice: {
        type: 'multipleChoice',
        pick: 'one',
        options: [
            { text: '', correct: false },
            { text: '', correct: false },
        ],
    },
    color: { type: 'color' },
    map: {
        type: 'map',
        shape: 'flat',
        section: { type: 'preset', name: 'world' },
        borders: 'countries',
        look: 'basic',
        canMove: true,
    },
    imagePin: { type: 'imagePin' },
    tolerance: {
        type: 'tolerance',
        unitType: 'year',
        steps: [0, 1, 2, 3, 5, 10, 15],
        start: 'manual',
        buzzAgain: 'never',
    },
    hints: {
        type: 'hints',
        hints: Array.from({ length: 10 }, () => ({})),
        start: 'manual',
        buzzAgain: 'nextStep',
    },
    order: { type: 'order', items: [{}, {}, {}, {}] },
    nameMany: { type: 'nameMany', isComplete: true },
    field: { type: 'field', columns: 4, cells: Array.from({ length: 8 }, () => ({ answer: '' })) },
};

export const ANSWER_TYPES = Object.keys(DEFAULT_ANSWER_TYPES) as AnswerType['type'][];

export function createGame(name: string): Game {
    return {
        name,
        winCondition: { type: 'playAll' },
        tiebreakerCount: 0,
        defaults: { answerType: DEFAULT_ANSWER_TYPES.buzzer },
        rounds: [],
    };
}

export function createRound({ defaults: { question = '', ...answering } }: Game): Round {
    return { question: createQuestion(question, []), ...answering };
}

/** The Creator only supports one text, which comes first. An empty one is left out. */
export function createQuestion(text: string, media: readonly MediaPart[]): QuestionPart[] {
    return [...(text === '' ? [] : [{ type: 'text', value: text } as const]), ...media];
}

export function textOf(question: readonly QuestionPart[]): string {
    return question.find(({ type }) => type === 'text')?.value ?? '';
}

export function mediaOf(question: readonly QuestionPart[]): MediaPart[] {
    return question.filter((part) => part.type !== 'text');
}

export function whyNotEditable({ question }: Round): string | null {
    return question.filter(({ type }) => type === 'text').length > 1 ? 'severalTexts' : null;
}

/** Replaced by the name of the file. */
export const TITLE_PLACEHOLDER = '%title%';

/** What rounds that are created from media files have in common. All texts can contain the placeholder. */
export interface RoundTemplate {
    shortName: string;
    question: string;
    /** Always a text, with one line for each answer of a list. If it does not fit in the end, it is left out. */
    answer: string;
    answerHint: string;
    answerType: AnswerType;
}

/** The name of a file without its extension. */
export const titleOf = (fileName: string) => fileName.replace(/(?<=.)\.[^.]*$/, '');

/** @param ratio Of a picture, which is needed to place pins on it. */
export function createRoundFromMedia(
    template: RoundTemplate,
    fileName: string,
    part: MediaPart,
    ratio: number | null = null,
): Round {
    const title = titleOf(fileName);
    const fill = (text: string) => text.replaceAll(TITLE_PLACEHOLDER, () => title);
    const filled = fillTexts(template.answerType, fill);
    // The solution has to be found on the picture itself.
    const isPinned = filled.type === 'imagePin' && part.type === 'image';
    const answerType = isPinned ? { ...filled, image: part.value, ...(ratio !== null && { ratio }) } : filled;
    const shortName = fill(template.shortName);
    const answer = readAnswer(answerKindOf(answerType), fill(template.answer));
    const answerHint = fill(template.answerHint);
    return {
        ...(shortName && { shortName }),
        question: createQuestion(fill(template.question), isPinned ? [] : [part]),
        answerType,
        ...(answer !== null && { answer }),
        ...(answerHint && { answerHint }),
    };
}

function fillTexts(answerType: AnswerType, fill: (text: string) => string): AnswerType {
    if (answerType.type === 'hints') {
        return { ...answerType, hints: answerType.hints.map((hint) => fillItem(hint, fill)) };
    }
    if (answerType.type === 'order') {
        const { items, startLabel, endLabel } = answerType;
        return {
            ...answerType,
            items: items.map((item) => ({
                ...fillItem(item, fill),
                ...(item.detail !== undefined && { detail: fill(item.detail) }),
            })),
            ...(startLabel !== undefined && { startLabel: fill(startLabel) }),
            ...(endLabel !== undefined && { endLabel: fill(endLabel) }),
        };
    }
    if (answerType.type === 'field') {
        const cells = answerType.cells.map((cell) => ({
            ...fillItem(cell, fill),
            answer: fill(cell.answer),
        }));
        return { ...answerType, cells };
    }
    if (answerType.type !== 'multipleChoice') return answerType;
    const options = answerType.options.map((option) => ({ ...option, text: fill(option.text) }));
    return { ...answerType, options };
}

function fillItem<T extends Item>(item: T, fill: (text: string) => string): T {
    return item.text === undefined ? item : { ...item, text: fill(item.text) };
}

export const isEmptyItem = ({ text = '', image }: Item) => text.trim() === '' && image === undefined;

/** One cell per line, e.g. `France | Paris`. Everything after the first `|` is the solution. */
export function readCells(text: string): FieldCell[] {
    return text.split('\n').flatMap((line) => {
        if (line.trim() === '') return [];
        const [shown = '', ...spellings] = line.split('|').map((part) => part.trim());
        return [
            { ...(shown && { text: shown }), answer: spellings.filter((part) => part !== '').join(' | ') },
        ];
    });
}

/** Empty ones only wait for some content, so new ones replace them. */
export function addCells(cells: readonly FieldCell[], added: readonly FieldCell[]): FieldCell[] {
    const filled = cells.filter((cell) => !isEmptyItem(cell) || cell.answer.trim() !== '');
    const all = [...filled, ...added].slice(0, MAX_CELLS);
    return [...all, ...Array.from({ length: Math.max(0, MIN_CELLS - all.length) }, () => ({ answer: '' }))];
}

/** Nobody could know which one of them belongs where. */
function hasEqualItems(items: readonly Item[]): boolean {
    const contents = items
        .filter((item) => !isEmptyItem(item))
        .map(({ text = '', image = '' }) => JSON.stringify([text.trim().toLowerCase(), image]));
    return new Set(contents).size < contents.length;
}

/** The answers of a list without empty lines. */
export function filledAnswers(answer: Solution | undefined): string[] {
    return Array.isArray(answer) ? answer.filter((text) => text.trim() !== '') : [];
}

/** Turns a text into an answer, or null if it does not fit. */
function readAnswer(kind: AnswerKind, text: string): Solution | null {
    const trimmed = text.trim();
    switch (kind) {
        case 'text':
            return text === '' ? null : text;
        case 'list': {
            const lines = filledAnswers(text.split('\n'));
            return lines.length > 0 ? lines : null;
        }
        case 'number':
            return parseNumber(text);
        case 'date':
            return isDate(trimmed) ? trimmed : null;
        case 'color':
            return normalizeColor(trimmed);
        case 'yesNo': {
            const lower = trimmed.toLowerCase();
            return isYesNo(lower) ? lower : null;
        }
        // A text is not turned into a place.
        case 'map':
        case 'spot':
        case 'none':
            return null;
    }
}

/** The short name, or else the start of the question. */
export function roundLabel({ shortName, question }: Round): string {
    if (shortName?.trim()) return shortName.trim();
    const text = question.find((part) => part.type === 'text' && part.value.trim() !== '');
    return (text ?? question.find((part) => part.type !== 'text'))?.value.trim() ?? '';
}

/** Keeps the answer if it is also valid for the new answer type. */
export function changeAnswerType(answering: Answering, answerType: AnswerType): Answering {
    const { answer, ...rest } = answering;
    const kind = answerKindOf(answerType);
    if (answer === undefined || kind === answerKindOf(answering.answerType)) {
        return { ...answering, answerType };
    }
    // Several answers cannot become a single one, and a place has no equivalent.
    const texts = Array.isArray(answer)
        ? filledAnswers(answer)
        : typeof answer === 'object'
          ? []
          : [String(answer)];
    const converted = texts.length === 1 ? readAnswer(kind, texts[0] ?? '') : null;
    return { ...rest, answerType, ...(converted !== null && { answer: converted }) };
}

/** Each problem with the name of its field in the editor. */
const PROBLEMS = {
    questionMissing: { field: 'question', unfilled: true },
    severalAutoStarts: { field: 'question', unfilled: false, severity: 'warning' },
    severalAnswerAutoStarts: { field: 'answerMedia', unfilled: false, severity: 'warning' },
    movingImageWithEffects: { field: 'question', unfilled: false, severity: 'warning' },
    answerMissing: { field: 'answer', unfilled: true },
    pinImageMissing: { field: 'pinImage', unfilled: true },
    ratioMissing: { field: 'pinImage', unfilled: false },
    hintMissing: { field: 'hints', unfilled: true },
    itemMissing: { field: 'items', unfilled: true },
    equalItems: { field: 'items', unfilled: false },
    itemsNotInOrder: { field: 'items', unfilled: false, severity: 'warning' },
    cellMissing: { field: 'cells', unfilled: true },
    cellAnswerMissing: { field: 'cells', unfilled: true },
    severalCellAutoStarts: { field: 'cells', unfilled: false, severity: 'warning' },
    tinyCells: { field: 'columns', unfilled: false, severity: 'warning' },
    equalEntries: { field: 'answer', unfilled: false },
    tooManyEntries: { field: 'answer', unfilled: false },
    unitMissing: { field: 'unit', unfilled: true },
    noAllowedUnits: { field: 'allowedUnits', unfilled: false },
    optionMissing: { field: 'options', unfilled: true },
    correctOptionMissing: { field: 'options', unfilled: true },
    tooFewCorrectOptions: { field: 'options', unfilled: false },
    tooManyDecimals: { field: 'answer', unfilled: false },
    targetOutside: { field: 'answer', unfilled: false },
    targetTooSmall: { field: 'answer', unfilled: false, severity: 'warning' },
    areaTooSmall: { field: 'answer', unfilled: false, severity: 'warning' },
    bonusWithoutRadius: { field: 'answer', unfilled: false, severity: 'warning' },
} as const satisfies Record<string, Omit<GameProblem, 'code' | 'roundIndex'>>;
type ProblemCode = keyof typeof PROBLEMS;

/** Roughly how much space the section has on a usual screen, in pixels. */
const MAP_SPACE = { width: 1000, height: 600 };
/** Smaller targets, in pixels, can hardly be hit. */
const MIN_TARGET = 10;
/** From this many kilometers per pixel, a single point can only be guessed. */
const MAX_COARSENESS = 10;

function kilometersPerPixel({ west, south, east, north }: Bounds): number {
    const lat = (south + north) / 2;
    const height = distanceBetween({ lat: south, lng: west }, { lat: north, lng: west });
    // In two parts, as the shortest way is in the other direction from 180 degrees on.
    const width = 4 * distanceBetween({ lat, lng: 0 }, { lat, lng: (east - west) / 4 });
    return Math.max(width / MAP_SPACE.width, height / MAP_SPACE.height);
}

/** Kilometers per pixel in the closest view that players can reach. */
function closestScale({ section, canMove }: MapType, latitude: number): number {
    const closest = kilometersPerPixelAt(MAX_ZOOM, latitude);
    const bounds = boundsOfSection(section);
    return canMove || !bounds ? closest : Math.max(kilometersPerPixel(bounds), closest);
}

/** Whether an area or circle is so small that nobody could hit it on purpose. */
export function isTooSmall(target: Target, answerType: MapType): boolean {
    const { lat, size } = largestPartOf(target);
    return size > 0 && size < closestScale(answerType, lat) * MIN_TARGET;
}

/** Everyone can enlarge a picture this much, see `ImageMap`. */
const PICTURE_ZOOM = 8;

/** The same for a picture, which fills the screen as well as a map. */
export function isSpotTooSmall(target: SpotTarget, { ratio = 1 }: ImagePinType): boolean {
    const size = sizeOfSpot(target, ratio);
    return size > 0 && size * MAP_SPACE.width * PICTURE_ZOOM < MIN_TARGET;
}

/** An area only has to be partly inside. */
function isTargetInside(target: Target, bounds: Bounds): boolean {
    if (target.type === 'point') return isInside(target.lng, target.lat, bounds);
    const center = { lat: (bounds.south + bounds.north) / 2, lng: (bounds.west + bounds.east) / 2 };
    return (
        isInArea(center, target) || target.polygons.flat(2).some(([lng, lat]) => isInside(lng, lat, bounds))
    );
}

/** Whether it is inside of a country can only be checked by the map. */
function problemsOfMap(game: Game, target: Target | null, answerType: MapType): ProblemCode[] {
    if (!target) return [];
    const bounds = boundsOfSection(answerType.section);
    const { bonus } = resolveSettings(game, answerType).points;
    const isPoint = target.type === 'point' && target.radius === undefined;
    const isCoarse = bounds !== null && !answerType.canMove && kilometersPerPixel(bounds) > MAX_COARSENESS;
    return [
        ...(bounds && !isTargetInside(target, bounds) ? ['targetOutside' as const] : []),
        ...(isPoint && isCoarse ? ['targetTooSmall' as const] : []),
        ...(isTooSmall(target, answerType) ? ['areaTooSmall' as const] : []),
        ...(isPoint && bonus > 0 ? ['bonusWithoutRadius' as const] : []),
    ];
}

function problemsOfPicture(game: Game, target: SpotTarget | null, answerType: ImagePinType): ProblemCode[] {
    const { image, ratio } = answerType;
    const { bonus } = resolveSettings(game, answerType).points;
    const isPoint = target?.type === 'point' && target.radius === undefined;
    return [
        ...(image === undefined
            ? ['pinImageMissing' as const]
            : ratio === undefined
              ? ['ratioMissing' as const]
              : []),
        ...(target && isSpotTooSmall(target, answerType) ? ['areaTooSmall' as const] : []),
        ...(isPoint && bonus > 0 ? ['bonusWithoutRadius' as const] : []),
    ];
}

/** Problems that are only possible for certain answer types. */
function problemsOfType(game: Game, { answer, answerType }: Round): ProblemCode[] {
    if (answerType.type === 'map') return problemsOfMap(game, targetOf(answer), answerType);
    if (answerType.type === 'imagePin') return problemsOfPicture(game, spotTargetOf(answer), answerType);
    if (answerType.type === 'hints') {
        return answerType.hints.some(isEmptyItem) ? ['hintMissing'] : [];
    }
    if (answerType.type === 'order') {
        const { items } = answerType;
        return [
            ...(items.some(isEmptyItem) ? ['itemMissing' as const] : []),
            ...(hasEqualItems(items) ? ['equalItems' as const] : []),
            ...(isInOrder(items.map(({ detail = '' }) => detail)) ? [] : ['itemsNotInOrder' as const]),
        ];
    }
    if (answerType.type === 'nameMany') {
        const entries = filledAnswers(answer);
        return [
            ...(findDuplicate(entries) !== null ? ['equalEntries' as const] : []),
            ...(entries.length > MAX_ENTRIES ? ['tooManyEntries' as const] : []),
        ];
    }
    if (answerType.type === 'field') {
        const { cells } = answerType;
        return [
            ...(cells.some(isEmptyItem) ? ['cellMissing' as const] : []),
            ...(cells.some((cell) => nameOfEntry(cell.answer) === '') ? ['cellAnswerMissing' as const] : []),
            ...(cells.some(({ answerMedia = [] }) => answerMedia.filter(startsWithSolution).length > 1)
                ? ['severalCellAutoStarts' as const]
                : []),
            ...(hasTinyCells(answerType) ? ['tinyCells' as const] : []),
        ];
    }
    if (answerType.type === 'multipleChoice') {
        const { options } = answerType;
        const correctCount = options.filter(({ correct }) => correct).length;
        const [minPicks] = pickLimits(answerType);
        return [
            ...(options.some(({ text }) => !text.trim()) ? ['optionMissing' as const] : []),
            ...(correctCount === 0
                ? ['correctOptionMissing' as const]
                : correctCount < minPicks
                  ? ['tooFewCorrectOptions' as const]
                  : []),
        ];
    }
    if (answerType.type !== 'estimation' && answerType.type !== 'tolerance') return [];
    const { unitType, unit } = answerType;
    const isTooPrecise = typeof answer === 'number' && countDecimals(answer) > maxDecimalsOf(answerType);
    return [
        ...(unitType === 'custom' && !unit?.trim() ? ['unitMissing' as const] : []),
        ...(answerType.type === 'estimation' &&
        isMeasured(unitType) &&
        allowedUnitsOf(answerType).length === 0
            ? ['noAllowedUnits' as const]
            : []),
        ...(isTooPrecise ? ['tooManyDecimals' as const] : []),
    ];
}

function problemsOfRound(game: Game, round: Round): ProblemCode[] {
    const { question, answer, answerMedia = [], answerType } = round;
    const kind = answerKindOf(answerType);
    const needsAnswer = kind !== 'none' && !(answerType.type === 'nameMany' && !answerType.isComplete);
    const hasAnswer = Array.isArray(answer)
        ? filledAnswers(answer).length > 0
        : typeof answer === 'string'
          ? answer.trim() !== ''
          : answer !== undefined;
    return [
        ...(question.some(({ value }) => value.trim()) ? [] : ['questionMissing' as const]),
        ...(question.filter((part) => mediaRules(game, part).autoStart).length > 1
            ? ['severalAutoStarts' as const]
            : []),
        ...(answerMedia.filter(startsWithSolution).length > 1 ? ['severalAnswerAutoStarts' as const] : []),
        ...(question.some((part) => /\.gif$/i.test(part.value) && effectsOf(game, part).length > 0)
            ? ['movingImageWithEffects' as const]
            : []),
        ...(needsAnswer && !hasAnswer ? ['answerMissing' as const] : []),
        ...problemsOfType(game, round),
    ];
}

export function findProblems(game: Game): GameProblem[] {
    return game.rounds.flatMap((round, roundIndex) =>
        problemsOfRound(game, round).map((code) => ({ code, roundIndex, ...PROBLEMS[code] })),
    );
}

export function listAssets(game: Game): string[] {
    const paths = game.rounds.flatMap(({ question, answerMedia = [], answerType }) => [
        ...[...mediaOf(question), ...answerMedia].map(({ value }) => value),
        ...assetsOf(answerType),
    ]);
    return [...new Set(paths)];
}

/** The files that belong to the answer type itself. */
function assetsOf(answerType: AnswerType): string[] {
    if (answerType.type === 'imagePin') {
        return [answerType.image, answerType.solutionImage].filter((path) => path !== undefined);
    }
    if (answerType.type === 'field') {
        return answerType.cells.flatMap(({ image, answerMedia = [] }) => [
            ...(image === undefined ? [] : [image]),
            ...answerMedia.map(({ value }) => value),
        ]);
    }
    const items: readonly Item[] =
        answerType.type === 'hints' ? answerType.hints : answerType.type === 'order' ? answerType.items : [];
    return items.flatMap(({ image }) => image ?? []);
}
