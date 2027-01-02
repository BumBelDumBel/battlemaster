import type { KindRules } from './board.ts';
import { listRules } from './list.ts';
import { matchRules } from './match.ts';
import type { Kind, Round, RoundOf } from './schema.ts';
import { sortRules } from './sort.ts';

const RULES: { [K in Kind]: KindRules<RoundOf<K>> } = { sort: sortRules, list: listRules, match: matchRules };

/** The rules for a round. Each of them only gets rounds of its own kind. */
export const rulesFor = ({ kind }: Round) => RULES[kind] as KindRules<Round>;
