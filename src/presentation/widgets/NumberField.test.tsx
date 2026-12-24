import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render } from '@/testing/render.tsx';
import { IntegerField, NumberField } from './NumberField.tsx';

function setUp(initial: number | null = null) {
    const onChange = vi.fn();
    function Example() {
        const [value, setValue] = useState(initial);
        return (
            <NumberField
                label="Answer"
                value={value}
                onChange={(number) => {
                    onChange(number);
                    setValue(number);
                }}
            />
        );
    }
    render(<Example />);
    const field: HTMLInputElement = screen.getByLabelText('Answer');
    return { field, onChange, user: userEvent.setup() };
}

describe('NumberField', () => {
    it('groups thousands while typing', async () => {
        const { field, onChange, user } = setUp();
        await user.type(field, '1234567.891');
        expect(field).toHaveValue('1 234 567.891');
        expect(onChange).toHaveBeenLastCalledWith(1234567.891);
    });

    it('keeps the cursor next to the same digit', async () => {
        const { field, user } = setUp(1234);
        await user.click(field);
        // Between 2 and 3.
        field.setSelectionRange(3, 3);
        await user.keyboard('99');
        expect(field).toHaveValue('129 934');
        expect(field.selectionStart).toBe(5);
    });

    it('deletes the digit in front of a space', async () => {
        const { field, user } = setUp(1234);
        await user.click(field);
        field.setSelectionRange(2, 2);
        await user.keyboard('{Backspace}');
        expect(field).toHaveValue('234');
    });

    it('refuses a comma and explains it', async () => {
        const { field, user } = setUp();
        await user.type(field, '1,');
        expect(field).toHaveValue('1');
        expect(screen.getByText(/Use a dot/)).toBeInTheDocument();
        await user.type(field, '.5');
        expect(field).toHaveValue('1.5');
        expect(screen.queryByText(/Use a dot/)).not.toBeInTheDocument();
    });

    it('refuses letters', async () => {
        const { field, user } = setUp();
        await user.type(field, '1e5x');
        expect(field).toHaveValue('15');
    });

    it('accepts negative and unfinished numbers', async () => {
        const { field, onChange, user } = setUp();
        await user.type(field, '-');
        expect(onChange).not.toHaveBeenCalled();
        await user.type(field, '0.');
        await user.type(field, '05');
        expect(onChange).toHaveBeenLastCalledWith(-0.05);
    });

    it('accepts pasted numbers, but no other text', async () => {
        const { field, user } = setUp();
        await user.click(field);
        await user.paste('hello');
        expect(field).toHaveValue('');
        await user.paste(' 12 345.6 ');
        expect(field).toHaveValue('12 345.6');
    });
});

describe('IntegerField', () => {
    it('never passes on numbers that are not allowed', async () => {
        const onChange = vi.fn();
        const user = userEvent.setup();
        render(<IntegerField label="Players" value={4} min={1} onChange={onChange} />);
        const field = screen.getByLabelText('Players');
        await user.clear(field);
        await user.type(field, '0');
        await user.tab();
        expect(onChange).not.toHaveBeenCalled();
        expect(field).toHaveValue('4');
    });
});
