/** What the current browser is able to do. */
export interface BrowserFeatures {
    /** Name and version, e.g. "Firefox 162". */
    browser: string;
    /** Browsers switch off many features for pages that are neither HTTPS nor on the same computer. */
    isSecure: boolean;
    canConnect: boolean;
    /** Chosen files can be updated without asking every time. */
    canWriteFiles: boolean;
    /** Battle files and backups survive a reload of the page. */
    canStore: boolean;
    /** Maps are drawn by the graphics card. */
    canShowMaps: boolean;
    /** Endings of media files that cannot be played, e.g. "mp4". */
    unplayableFormats: string[];
}
