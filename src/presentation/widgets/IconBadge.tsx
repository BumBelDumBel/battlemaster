import { Icon, type IconName } from './Icon.tsx';
import styles from './IconBadge.module.css';

/** Tells at a glance what something is about, next to its title. */
export function IconBadge({ name }: { name: IconName }) {
    return (
        <span className={`${styles.badge} bm-icon-badge`}>
            <Icon name={name} />
        </span>
    );
}
