import type en from './en.json';

export const languagesList = ['en', 'zh', 'fil'] as const;
export type Language = (typeof languagesList)[number];
export const defaultLang: Language = 'en';

export type SiteMessages = typeof en;
