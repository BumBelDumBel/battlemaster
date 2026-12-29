import type { AssetSource } from '@/presentation/gameModules/gameUi.ts';
import { useAssetUrl } from '@/presentation/state/useAssetUrl.ts';
import { Icon } from '@/presentation/widgets/Icon.tsx';
import type { AnswerMedia } from '../logic/schema.ts';
import styles from './Round.module.css';
import { useGameTexts } from './texts.ts';

interface AnswerPreviewsProps {
    media: readonly AnswerMedia[];
    assets: AssetSource;
}

/** Tells the host which files will be shown with the solution. */
export function AnswerPreviews({ media, assets }: AnswerPreviewsProps) {
    const t = useGameTexts();
    if (media.length === 0) return null;
    return (
        <ul className={`${styles.previews} bm-answer-previews`} aria-label={t('host.answerMedia')}>
            {media.map(({ type, value }, index) => (
                <li key={index} title={value}>
                    <Preview type={type} path={value} assets={assets} />
                </li>
            ))}
        </ul>
    );
}

function Preview({ type, path, assets }: { type: AnswerMedia['type']; path: string; assets: AssetSource }) {
    const asset = useAssetUrl(assets, path);
    if (type === 'audio' || asset.status === 'failed') {
        return (
            <span>
                <Icon name={asset.status === 'failed' ? 'warning' : 'audio'} />
                {path}
            </span>
        );
    }
    if (asset.status === 'loading') return null;
    return type === 'image' ? (
        <img src={asset.url} alt={path} draggable={false} />
    ) : (
        // Shows its first frame.
        <video src={asset.url} aria-label={path} preload="metadata" muted playsInline />
    );
}
