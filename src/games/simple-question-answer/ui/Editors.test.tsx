import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, expect, it } from 'vitest';
import type { ImportOutcome } from '@/application/editing/BattleEditor.ts';
import { render } from '@/testing/render.tsx';
import type { Round } from '../logic/schema.ts';
import { RoundEditor } from './Editors.tsx';

let round: Round;
let finishImport: (outcome: ImportOutcome) => void;

const media = {
    load: () => Promise.resolve(new Blob(['picture'])),
    importFile: () =>
        new Promise<ImportOutcome>((resolve) => {
            finishImport = resolve;
        }),
};

function Editor() {
    const [current, setCurrent] = useState<Round>({
        question: [{ type: 'text', value: '' }],
        answerType: { type: 'input' },
    });
    const change = (changed: Round) => {
        round = changed;
        setCurrent(changed);
    };
    return <RoundEditor round={current} onChange={change} media={media} />;
}

beforeEach(() => {
    URL.createObjectURL = () => 'blob:test';
    URL.revokeObjectURL = () => undefined;
});

async function startImport() {
    const user = userEvent.setup();
    render(<Editor />);
    await user.click(screen.getByRole('button', { name: 'Picture' }));
    await user.click(screen.getByRole('button', { name: 'Choose file' }));
    const finish = () =>
        act(async () => {
            finishImport({ type: 'imported', path: 'a.png', isLarge: false });
            await Promise.resolve();
        });
    return { user, finish };
}

it('keeps everything that was changed while a file was imported', async () => {
    const { user, finish } = await startImport();
    await user.type(screen.getByLabelText('Text'), 'Who?');
    await user.type(screen.getByLabelText('Answer'), 'Me');
    await user.click(screen.getAllByRole('button', { name: 'Move up' })[1]!);
    await finish();
    expect(round).toMatchObject({
        question: [
            { type: 'image', value: 'a.png' },
            { type: 'text', value: 'Who?' },
        ],
        answer: 'Me',
    });
});

it('does not bring back a part that was removed while its file was imported', async () => {
    const { user, finish } = await startImport();
    await user.click(screen.getAllByRole('button', { name: 'Remove from the question' })[1]!);
    await finish();
    expect(round.question).toEqual([{ type: 'text', value: '' }]);
});
