import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { render } from '@/testing/render.tsx';
import { ChoiceField, Switch } from './Choices.tsx';
import { IntegerField } from './NumberField.tsx';

type Letter = 'a' | 'b' | 'c';
const options = (['a', 'b', 'c'] as const).map((value) => ({ value, label: `Option ${value}` }));

it('chooses one of several options, also with the keyboard', async () => {
    const user = userEvent.setup();
    function Example() {
        const [value, setValue] = useState<Letter | null>(null);
        return <ChoiceField<Letter> label="Letter" value={value} options={options} onChange={setValue} />;
    }
    render(<Example />);
    const option = (letter: string) => screen.getByRole('radio', { name: `Option ${letter}` });
    expect(screen.getByRole('radiogroup', { name: 'Letter' })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { checked: true })).toBeNull();
    await user.click(screen.getByText('Option b'));
    expect(option('b')).toBeChecked();
    await user.keyboard('{ArrowRight}');
    expect(option('c')).toBeChecked();
});

it('can still be set to the first value if several are edited together', async () => {
    const change = vi.fn();
    render(<ChoiceField label="Letter" value="a" isMixed options={options} onChange={change} />);
    expect(screen.getByText('multiple')).toBeInTheDocument();
    expect(screen.queryByRole('radio', { checked: true })).toBeNull();
    await userEvent.setup().click(screen.getByText('Option a'));
    expect(change).toHaveBeenCalledWith('a');
});

it('shows switches that are neither on nor off, and disabled ones', async () => {
    const change = vi.fn();
    render(
        <>
            <Switch label="Mixed" checked isMixed onChange={change} />
            <Switch label="Disabled" hint="Why" checked disabled onChange={change} />
        </>,
    );
    const user = userEvent.setup();
    expect(screen.getByRole('checkbox', { name: 'Mixed' })).toBePartiallyChecked();
    expect(screen.getByRole('checkbox', { name: 'Disabled' })).toHaveAccessibleDescription('Why');
    await user.click(screen.getByText('Disabled'));
    expect(change).not.toHaveBeenCalled();
    await user.click(screen.getByText('Mixed'));
    expect(change).toHaveBeenCalledWith(true);
});

it('counts up and down within the limits', async () => {
    const user = userEvent.setup();
    function Example() {
        const [value, setValue] = useState(2);
        return <IntegerField label="Points" min={0} max={3} value={value} onChange={setValue} />;
    }
    const { container } = render(<Example />);
    const field = screen.getByLabelText('Points');
    const [minus, plus] = container.querySelectorAll('button');
    await user.click(plus!);
    expect(field).toHaveValue('3');
    expect(plus).toBeDisabled();
    await user.type(field, '{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}');
    expect(field).toHaveValue('0');
    expect(minus).toBeDisabled();
});

it('has no limit after the maximum', async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    function Example() {
        const [value, setValue] = useState(9);
        return (
            <IntegerField
                label="Decimals"
                min={0}
                max={10}
                hasInfinity
                value={value}
                onChange={(changed) => {
                    change(changed);
                    setValue(changed);
                }}
            />
        );
    }
    const { container } = render(<Example />);
    const field = screen.getByLabelText('Decimals');
    const [minus, plus] = container.querySelectorAll('button');
    await user.click(plus!);
    expect(field).toHaveValue('10');
    await user.click(plus!);
    expect(field).toHaveValue('∞');
    expect(change).toHaveBeenLastCalledWith(Infinity);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(plus).toBeDisabled();
    await user.click(minus!);
    expect(field).toHaveValue('10');
    await user.click(plus!);
    await user.type(field, '4');
    expect(field).toHaveValue('4');
    expect(change).toHaveBeenLastCalledWith(4);
});
