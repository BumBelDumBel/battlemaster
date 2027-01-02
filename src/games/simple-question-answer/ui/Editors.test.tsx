import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, expect, it } from 'vitest';
import type { ImportOutcome } from '@/application/editing/BattleEditor.ts';
import type { MediaImporter } from '@/presentation/gameModules/gameUi.ts';
import { render } from '@/testing/render.tsx';
import { createGame } from '../logic/editing.ts';
import type { Round } from '../logic/schema.ts';
import { RoundEditor } from './Editors.tsx';

let round: Round;
let finishImport: (outcome: ImportOutcome) => void;

const file = (name: string) => ({ name, content: new Blob([name]) });
const media: MediaImporter = {
    load: () => Promise.resolve(new Blob(['picture'])),
    choose: () => Promise.resolve([file('b.png')]),
    add: (_accepts, { name }) =>
        name.endsWith('.txt')
            ? Promise.resolve({ type: 'unsupportedFormat' })
            : new Promise<ImportOutcome>((resolve) => {
                  finishImport = resolve;
              }),
};

const existing = { type: 'image', value: 'a.png' } as const;
const imported = { type: 'video', value: 'b.mp4' } as const;

function Editor() {
    const [current, setCurrent] = useState<Round>({ question: [existing], answerType: { type: 'input' } });
    const change = (changeRound: (round: Round) => Round) =>
        setCurrent((latest) => {
            round = changeRound(latest);
            return round;
        });
    return <RoundEditor game={createGame('Game')} rounds={[current]} onChange={change} media={media} />;
}

beforeEach(() => {
    URL.createObjectURL = () => 'blob:test';
    URL.revokeObjectURL = () => undefined;
});

const finish = () =>
    act(async () => {
        finishImport({ type: 'imported', kind: 'video', path: 'b.mp4', isLarge: false });
        await new Promise((resolve) => setTimeout(resolve));
    });

it('keeps everything that was changed while a file was imported', async () => {
    const user = userEvent.setup();
    render(<Editor />);
    await user.click(screen.getByRole('button', { name: 'Add media' }));
    await user.type(screen.getByLabelText('Question', { selector: 'textarea' }), 'Who?');
    await user.type(screen.getByLabelText('Answer'), 'Me');
    await finish();
    expect(round).toMatchObject({
        question: [{ type: 'text', value: 'Who?' }, existing, imported],
        answer: 'Me',
    });
    await user.click(screen.getAllByRole('button', { name: 'Move up' })[1]!);
    expect(round.question).toEqual([{ type: 'text', value: 'Who?' }, imported, existing]);
});

it('does not bring back a file that was removed while it was replaced', async () => {
    const user = userEvent.setup();
    render(<Editor />);
    await user.click(screen.getByRole('button', { name: 'Replace file' }));
    await user.click(screen.getByRole('button', { name: 'Remove from the question' }));
    await finish();
    expect(round.question).toEqual([]);
});

it('adds dropped files, or replaces the one below the mouse', async () => {
    render(<Editor />);
    const drop = (element: HTMLElement, ...names: string[]) =>
        fireEvent.drop(element, {
            dataTransfer: { types: ['Files'], files: names.map((name) => new File([name], name)) },
        });
    drop(screen.getByRole('group', { name: 'Picture' }), 'b.mp4');
    await finish();
    expect(round.question).toEqual([imported]);

    // Several files cannot replace a single one.
    drop(screen.getByRole('group', { name: 'Video' }), 'notes.txt', 'b.mp4');
    await act(() => new Promise((resolve) => setTimeout(resolve)));
    await finish();
    expect(round.question).toEqual([imported, imported]);
    expect(screen.getByText('notes.txt')).toBeInTheDocument();
});

it('edits the steps of a tolerance as a list, and suggests them', async () => {
    const user = userEvent.setup();
    render(<Editor />);
    await user.click(screen.getByRole('radio', { name: 'Tolerance' }));
    await user.type(screen.getByLabelText('Answer'), '1971');
    // Years are written without grouping.
    expect(screen.getByLabelText('Answer')).toHaveValue('1971');
    expect(screen.queryByRole('button', { name: 'Suggest' })).not.toBeInTheDocument();

    const steps = screen.getByLabelText('Tolerances');
    await user.clear(steps);
    await user.type(steps, '1, 5, 2');
    expect(screen.getByRole('alert')).toHaveTextContent('growing numbers');
    expect(round.answerType).toMatchObject({ steps: [1, 5] });
    await user.tab();
    expect(steps).toHaveValue('1, 5');

    await user.selectOptions(screen.getByLabelText('Quantity'), 'Length');
    await user.click(screen.getByRole('button', { name: 'Suggest' }));
    expect(round.answerType).toMatchObject({ unit: 'meter', steps: [0, 20, 40, 60, 100, 200, 300] });
});
