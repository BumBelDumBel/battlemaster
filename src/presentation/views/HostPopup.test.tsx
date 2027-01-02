import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import type { OpenedBattle } from '@/application/battle/openBattle.ts';
import type { PickedFile } from '@/application/ports/files.ts';
import type { Progress } from '@/domain/files/progressFile.ts';
import { silentLogger } from '@/testing/fakes.ts';
import { render } from '@/testing/render.tsx';
import { ServicesContext, type Services } from '../state/services.ts';
import { HostPopup } from './HostPopup.tsx';

it('does not save a battle into the progress file of another one', async () => {
    // jsdom does not know modal dialogs.
    HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
        this.open = false;
    };
    const fileNames = ['a.battle', 'a.bpg', 'b.battle'];
    const open = (): Promise<PickedFile> => {
        const name = fileNames.shift() ?? '';
        const writable = { name, requestAccess: () => Promise.resolve(), write: () => Promise.resolve() };
        return Promise.resolve({ name, content: new Blob(), writable });
    };
    const services = {
        files: { canWrite: true, open },
        logger: silentLogger,
        lastBattles: { isSupported: false },
        canConnect: () => Promise.resolve(true),
        openForHosting: () => Promise.resolve({ errors: [], backup: null } as unknown as OpenedBattle),
        readProgress: () => Promise.resolve({ players: [{ name: 'Ada' }] } as unknown as Progress),
    } as unknown as Services;

    const user = userEvent.setup();
    render(
        <ServicesContext value={services}>
            <HostPopup username="Host" onHost={() => undefined} onCancel={() => undefined} />
        </ServicesContext>,
    );
    await user.click(screen.getByRole('button', { name: 'Choose .battle file' }));
    await user.click(screen.getByRole('button', { name: 'Choose .bpg file' }));
    expect(screen.getByRole('button', { name: 'Open lobby and resume' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Choose .battle file' }));
    expect(screen.getByText('b.battle')).toBeInTheDocument();
    expect(screen.queryByText('a.bpg')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open lobby' })).toBeDisabled();
});
