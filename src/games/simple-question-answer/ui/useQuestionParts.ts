import { useState } from 'react';
import type { QuestionPart } from '../logic/schema.ts';

interface Entry {
    key: number;
    type: QuestionPart['type'];
    /** Null as long as no media file has been chosen. */
    value: string | null;
}

/** A media part without a file is not part of the battle yet, so it only exists in the editor. */
function toQuestion(entries: readonly Entry[]): QuestionPart[] {
    return entries.flatMap(({ type, value }) => (value === null ? [] : [{ type, value }]));
}

/** Edits the parts of a question. The editor of each round needs its own instance (React key). */
export function useQuestionParts(
    question: readonly QuestionPart[],
    onChange: (question: QuestionPart[]) => void,
) {
    const [entries, setEntries] = useState<Entry[]>(() => question.map((part, key) => ({ ...part, key })));

    const update = (changed: Entry[]) => {
        setEntries(changed);
        onChange(toQuestion(changed));
    };

    return {
        entries,
        add(type: QuestionPart['type']) {
            const key = Math.max(-1, ...entries.map((entry) => entry.key)) + 1;
            const added = [...entries, { key, type, value: type === 'text' ? '' : null }];
            if (type === 'text') update(added);
            else setEntries(added);
        },
        change(index: number, value: string) {
            update(entries.map((entry, i) => (i === index ? { ...entry, value } : entry)));
        },
        move(from: number, to: number) {
            const moved = [...entries];
            moved.splice(to, 0, ...moved.splice(from, 1));
            update(moved);
        },
        remove(index: number) {
            update(entries.filter((_, i) => i !== index));
        },
    };
}
