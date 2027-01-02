import { describe, expect, it } from 'vitest';
import { findGrouping, GROUPING_NAMES, GROUPINGS } from './groupings.ts';

describe('groupings', () => {
    it('contain every country only once', () => {
        for (const name of GROUPING_NAMES) {
            expect(new Set(GROUPINGS[name]).size, name).toBe(GROUPINGS[name].length);
        }
        expect(GROUPINGS.europeanUnion).toHaveLength(27);
        expect(GROUPINGS.formerSovietUnion).toHaveLength(15);
    });

    it('are recognized in any order', () => {
        expect(findGrouping(['LUX', 'BEL', 'NLD'])).toBe('benelux');
        expect(findGrouping(['LUX', 'BEL'])).toBeNull();
    });
});
