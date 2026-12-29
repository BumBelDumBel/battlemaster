import type { ReactNode } from 'react';
import { useTexts } from '@/presentation/i18n/texts.ts';
import { ChoiceField, Tags } from '@/presentation/widgets/Choices.tsx';
import { Icon, type IconName } from '@/presentation/widgets/Icon.tsx';
import type { CommonValue } from './common.ts';
import styles from './Editor.module.css';
import { useGameTexts } from './texts.ts';

interface InheritableGroupProps {
    icon: IconName;
    label: string;
    /** Whether the values are its own. */
    isOwn: CommonValue<boolean>;
    /** What is inherited. */
    tags: readonly string[];
    onInherit(): void;
    onOwn(): void;
    /** The fields for own values. */
    children: ReactNode;
}

/** Settings that are either inherited from the game or own ones. */
export function InheritableGroup({
    icon,
    label,
    isOwn,
    tags,
    onInherit,
    onOwn,
    children,
}: InheritableGroupProps) {
    const t = useGameTexts();
    const app = useTexts();
    return (
        <div className={styles.group}>
            <div className={styles.groupHead}>
                <Icon name={icon} />
                <strong>{label}</strong>
                {!isOwn.isMixed && !isOwn.value && <Tags items={tags} />}
                {isOwn.isMixed && <Tags items={[app('common.multiple')]} />}
                <div className={styles.groupChoice}>
                    <ChoiceField
                        label={label}
                        hidesLabel
                        value={isOwn.value ? 'own' : 'inherit'}
                        isMixed={isOwn.isMixed}
                        options={(['inherit', 'own'] as const).map((value) => ({
                            value,
                            label: t(`settings.${value}`),
                            // Only what is different from the rest of the game should stand out.
                            ...(value === 'inherit' && { color: 'var(--bm-color-text-muted)' }),
                        }))}
                        onChange={(chosen) => (chosen === 'inherit' ? onInherit() : onOwn())}
                    />
                </div>
            </div>
            {isOwn.value && !isOwn.isMixed && children}
        </div>
    );
}
