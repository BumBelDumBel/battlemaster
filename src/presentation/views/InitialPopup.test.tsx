import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { render } from '@/testing/render.tsx';
import { InitialPopup } from './InitialPopup.tsx';

it('counts the characters of the username while typing', async () => {
    // jsdom does not know modal dialogs.
    HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
        this.open = false;
    };
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    render(<InitialPopup current={null} onConfirm={onConfirm} />);
    expect(screen.getByText(/^0 of 20 characters used/)).toBeInTheDocument();
    await user.type(screen.getByLabelText('Username'), 'Cleo');
    expect(screen.getByText(/^4 of 20 characters used/)).toBeInTheDocument();
    await user.type(screen.getByLabelText('Username'), 'patra the Seventh of Egypt');
    expect(screen.getByText(/^20 of 20 characters used/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save name' }));
    expect(onConfirm).toHaveBeenCalledWith('Cleopatra the Sevent');
});
