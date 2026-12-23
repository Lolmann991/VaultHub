import data from '../data/projects.json';
import type { L10n } from './i18n';

export type Project = {
  slug: string; kind: 'web' | 'program' | 'other'; runtime: string;
  title: L10n; description: L10n; tags: string[];
  status: 'done' | 'wip' | 'archived'; pinned: boolean; unlisted: boolean; example: boolean;
  icon: string; version: string | null; created: string; updated: string; number: number;
  changelog: { hash: string; date: string; subject: string }[];
  readmeHtml: string | null; changelogHtml: string | null;
  port: number | null; source: string | null; links: { label: string; url: string }[];
  spa: boolean;
  scripts: null | { own: { sh: boolean; ps1: boolean }; sh: { text: string; sha256: string } | null; ps1: { text: string; sha256: string } | null; hasEnv: boolean };
};

export const site = data.site as { base: string; origin: string; url: string };
export const all = data.projects as unknown as Project[];
export const listed = all.filter(p => !p.unlisted);
// Beispiele stehen immer hinter echten Projekten.
export const byUpdated = [...listed].sort((a, b) => Number(a.example) - Number(b.example) || b.updated.localeCompare(a.updated));
