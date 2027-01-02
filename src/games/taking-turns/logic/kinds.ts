import type { KindRules } from './board.ts';
import { listRules } from './list.ts';
import type { Kind, Round, RoundOf } from './schema.ts';

const RULES: { [K in Kind]: KindRules<RoundOf<K>> } = { list: listRules };

/** The rules for a round. Each of them only gets rounds of its own kind. */
export const rulesFor = ({ kind }: Round) => RULES[kind];
