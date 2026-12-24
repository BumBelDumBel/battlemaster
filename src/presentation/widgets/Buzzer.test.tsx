import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Buzzer } from './Buzzer.tsx';

function setUp(props: Partial<ComponentProps<typeof Buzzer>> = {}) {
    const onBuzz = vi.fn();
    render(
        <>
            <button type="button">Other</button>
            <input aria-label="Text" />
            <Buzzer label="Buzz" opening={1} disabled={false} isFirst={false} onBuzz={onBuzz} {...props} />
        </>,
    );
    return { onBuzz, user: userEvent.setup() };
}

describe('Buzzer', () => {
    it('buzzes exactly once per click, as soon as the button is pressed', async () => {
        const { onBuzz, user } = setUp();
        const buzzer = screen.getByRole('button', { name: 'Buzz' });
        fireEvent.pointerDown(buzzer, { button: 0 });
        expect(onBuzz).toHaveBeenCalledTimes(1);
        await user.click(buzzer);
        expect(onBuzz).toHaveBeenCalledTimes(2);
    });

    it('reacts to the space bar, no matter which button is focused', async () => {
        const { onBuzz, user } = setUp();
        await user.keyboard(' ');
        expect(onBuzz).toHaveBeenCalledTimes(1);
        screen.getByRole('button', { name: 'Other' }).focus();
        await user.keyboard(' ');
        expect(onBuzz).toHaveBeenCalledTimes(2);
        screen.getByRole('button', { name: 'Buzz' }).focus();
        await user.keyboard(' ');
        expect(onBuzz).toHaveBeenCalledTimes(3);
    });

    it('ignores the space bar while typing', async () => {
        const { onBuzz, user } = setUp();
        await user.type(screen.getByLabelText('Text'), 'a b');
        expect(onBuzz).not.toHaveBeenCalled();
    });

    it('does nothing while the buzzers are closed', async () => {
        const { onBuzz, user } = setUp({ disabled: true });
        await user.keyboard(' ');
        await user.click(screen.getByRole('button', { name: 'Buzz' }));
        expect(onBuzz).not.toHaveBeenCalled();
    });
});
