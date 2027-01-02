import { useState } from 'react';
import { Button } from './Button.tsx';
import { ConfirmDialog } from './Popup.tsx';

interface EndRoundButtonProps {
    label: string;
    disabled: boolean;
    title: string;
    /** What happens with the round. */
    text: string;
    confirmLabel: string;
    onEnd(): void;
}

/** Ends a round before its time. Asks first, as a single wrong click would ruin the round. */
export function EndRoundButton({ label, disabled, title, text, confirmLabel, onEnd }: EndRoundButtonProps) {
    const [isAsking, setIsAsking] = useState(false);
    return (
        <>
            <Button icon="stop" disabled={disabled} onClick={() => setIsAsking(true)}>
                {label}
            </Button>
            {isAsking && (
                <ConfirmDialog
                    title={title}
                    text={text}
                    confirmLabel={confirmLabel}
                    confirmLook="wrong"
                    onConfirm={() => {
                        onEnd();
                        setIsAsking(false);
                    }}
                    onCancel={() => setIsAsking(false)}
                />
            )}
        </>
    );
}
