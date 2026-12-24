/* eslint-disable no-console -- This is the only place that writes to the console. */
import type { Logger } from '@/application/ports/system.ts';

const ignore = () => undefined;

/** Nothing is sent anywhere. In the production version, only warnings and errors are shown. */
export function createConsoleLogger(isProduction: boolean): Logger {
    const prefix = '[Battlemaster]';
    return {
        trace: isProduction ? ignore : (message, ...details) => console.debug(prefix, message, ...details),
        info: isProduction ? ignore : (message, ...details) => console.info(prefix, message, ...details),
        warn: (message, ...details) => console.warn(prefix, message, ...details),
        error: (message, ...details) => console.error(prefix, message, ...details),
    };
}
