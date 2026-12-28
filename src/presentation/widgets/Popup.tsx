import { useEffect, useId, useRef, type ReactNode, type SubmitEvent } from 'react';
import { useTexts } from '../i18n/texts.ts';
import { Button } from './Button.tsx';
import type { IconName } from './Icon.tsx';
import { IconBadge } from './IconBadge.tsx';
import styles from './Popup.module.css';

interface PopupProps {
    icon: IconName;
    title: string;
    children?: ReactNode;
    /** Buttons at the bottom. */
    actions: ReactNode;
    /** Called when pressing Escape. Without it, the popup cannot be closed this way. */
    onCancel?: (() => void) | undefined;
    /** Called when pressing Enter in a field, or clicking a button of type "submit". */
    onSubmit?: () => void;
}

/** Shown on top of everything else, as long as it is rendered. */
export function Popup({ icon, title, children, actions, onCancel, onSubmit }: PopupProps) {
    const dialog = useRef<HTMLDialogElement>(null);
    const titleId = useId();

    useEffect(() => {
        const element = dialog.current;
        element?.showModal();
        return () => element?.close();
    }, []);

    const submit = (event: SubmitEvent) => {
        event.preventDefault();
        onSubmit?.();
    };

    return (
        <dialog
            ref={dialog}
            className={`${styles.popup} bm-popup`}
            aria-labelledby={titleId}
            onCancel={(event) => {
                // Only React decides whether the popup is shown.
                event.preventDefault();
                onCancel?.();
            }}
            onKeyDown={(event) => {
                // Browsers close a dialog anyway if Escape is pressed twice.
                if (event.key === 'Escape' && !onCancel) event.preventDefault();
            }}
        >
            <form className={styles.content} onSubmit={submit} noValidate>
                <div className={styles.head}>
                    <IconBadge name={icon} />
                    <h2 id={titleId} className={`${styles.title} bm-popup-title`}>
                        {title}
                    </h2>
                </div>
                {children}
                <div className={styles.actions}>{actions}</div>
            </form>
        </dialog>
    );
}

interface ConfirmDialogProps {
    title: string;
    text: string;
    confirmLabel: string;
    confirmLook?: 'primary' | 'wrong';
    cancelLabel?: string;
    /** Shown below the text. */
    children?: ReactNode;
    onConfirm(): void;
    onCancel(): void;
}

export function ConfirmDialog({
    title,
    text,
    confirmLabel,
    confirmLook = 'primary',
    cancelLabel,
    children,
    onConfirm,
    onCancel,
}: ConfirmDialogProps) {
    const t = useTexts();
    return (
        <Popup
            icon="warning"
            title={title}
            onCancel={onCancel}
            onSubmit={onConfirm}
            actions={
                <>
                    <Button onClick={onCancel}>{cancelLabel ?? t('common.cancel')}</Button>
                    <Button type="submit" look={confirmLook}>
                        {confirmLabel}
                    </Button>
                </>
            }
        >
            <p>{text}</p>
            {children}
        </Popup>
    );
}
