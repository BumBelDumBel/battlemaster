import type { ReactNode } from 'react';
import { Icon } from './Icon.tsx';
import styles from './Notice.module.css';

interface NoticeProps {
    tone: 'info' | 'warning' | 'error';
    children: ReactNode;
    /** Buttons at the end. */
    actions?: ReactNode;
}

export function Notice({ tone, children, actions }: NoticeProps) {
    return (
        <div
            className={`${styles.notice} bm-notice`}
            data-tone={tone}
            role={tone === 'info' ? 'status' : 'alert'}
        >
            <Icon name={tone === 'info' ? 'clock' : 'warning'} />
            <div>{children}</div>
            {actions}
        </div>
    );
}
