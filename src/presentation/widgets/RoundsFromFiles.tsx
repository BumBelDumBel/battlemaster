import { useState, type ReactNode } from 'react';
import type { NamedFile } from '@/application/ports/files.ts';
import type { AcceptedMedia } from '@/domain/media/mediaFormats.ts';
import type { MediaImporter } from '../gameModules/gameUi.ts';
import { useTexts } from '../i18n/texts.ts';
import { importAll, type ImportedFile, type ImportResult } from '../state/useMediaImport.ts';
import { Button } from './Button.tsx';
import { Card } from './Card.tsx';
import { ImportMessages } from './ImportMessages.tsx';
import { Popup } from './Popup.tsx';

const byName = new Intl.Collator(undefined, { numeric: true });

type Step =
    { type: 'closed' } | { type: 'template'; files: NamedFile[] } | { type: 'done'; results: ImportResult[] };

/** A file that is now part of the battle, with its original name. */
export interface RoundFile {
    name: string;
    file: ImportedFile;
}

interface RoundsFromFilesProps {
    media: MediaImporter;
    accepts: AcceptedMedia;
    /** The fields for what all rounds have in common. They start from the beginning with every opening. */
    template(props: TemplateProps): ReactNode;
}

export interface TemplateProps {
    count: number;
    onCancel(): void;
    /** Imports the files, and lets the callback turn them into rounds. */
    onCreate(create: (files: RoundFile[]) => Promise<void> | void): Promise<void>;
}

/** Lets the user choose files, asks for what their rounds have in common, and then creates one for each file. */
export function RoundsFromFiles({ media, accepts, template }: RoundsFromFilesProps) {
    const t = useTexts();
    const [step, setStep] = useState<Step>({ type: 'closed' });
    const close = () => setStep({ type: 'closed' });

    const choose = async () => {
        const files = await media.choose(accepts, true);
        if (files.length === 0) return;
        setStep({ type: 'template', files: files.toSorted((a, b) => byName.compare(a.name, b.name)) });
    };

    return (
        <Card icon="image" title={t('fromFiles.card')} hint={t('fromFiles.cardHint')}>
            <div>
                <Button icon="plus" onClick={() => void choose()}>
                    {t('fromFiles.open')}
                </Button>
            </div>
            {step.type === 'template' &&
                template({
                    count: step.files.length,
                    onCancel: close,
                    onCreate: async (create) => {
                        const results = await importAll(media, accepts, step.files);
                        const imported = results.flatMap(({ name, outcome }) =>
                            outcome.type === 'imported' ? [{ name, file: outcome }] : [],
                        );
                        if (imported.length > 0) await create(imported);
                        const needsAttention = results.some(
                            ({ outcome }) => outcome.type !== 'imported' || outcome.isLarge,
                        );
                        setStep(needsAttention ? { type: 'done', results } : { type: 'closed' });
                    },
                })}
            {step.type === 'done' && (
                <Popup
                    icon="image"
                    title={t('fromFiles.card')}
                    onCancel={close}
                    onSubmit={close}
                    actions={
                        <Button type="submit" look="primary">
                            {t('common.close')}
                        </Button>
                    }
                >
                    <p>
                        {t('fromFiles.done', {
                            count: step.results.filter(({ outcome }) => outcome.type === 'imported').length,
                            total: step.results.length,
                        })}
                    </p>
                    <ImportMessages results={step.results} accepts={accepts} />
                </Popup>
            )}
        </Card>
    );
}

interface TemplatePopupProps extends Pick<TemplateProps, 'count' | 'onCancel'> {
    /** Called once. */
    onSubmit(): void;
    children: ReactNode;
}

/** The popup around the fields of a template. */
export function TemplatePopup({ count, onCancel, onSubmit, children }: TemplatePopupProps) {
    const t = useTexts();
    const [isCreating, setIsCreating] = useState(false);
    return (
        <Popup
            icon="image"
            title={t('fromFiles.create', { count })}
            onCancel={isCreating ? undefined : onCancel}
            onSubmit={() => {
                if (isCreating) return;
                setIsCreating(true);
                onSubmit();
            }}
            actions={
                <>
                    <Button disabled={isCreating} onClick={onCancel}>
                        {t('common.cancel')}
                    </Button>
                    <Button type="submit" look="primary" disabled={isCreating}>
                        {isCreating ? t('common.loading') : t('fromFiles.create', { count })}
                    </Button>
                </>
            }
        >
            {children}
        </Popup>
    );
}
