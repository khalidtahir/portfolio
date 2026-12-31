// The one place the app takes its words from: ../content/site.json, plus the headings and short lines below.
import type { Metadata } from 'next';
import data from '../content/site.json';

import type { Id } from './scene';

const project = (id: string) => data.projects.find((p) => p.id === id)!;

export const identity = data.identity;
export const roles = data.roles;
export const opening = data.opening;

type Shot = { src: string; w: number; h: number; alt: string };
const phone = (src: string, alt: string): Shot => ({ src: `/shots/${src}.webp`, w: 1170, h: 2532, alt });
const cho = project('chotime'), wn = project('wats-next'), saw = project('sawalif'), rns = project('rn-sync');
const text = (l: string[]) => l.join(' ');

export type Words = {
  name: string; kind: string; heading: string[]; about: string; mine: string; others: string; caption: string; shots: Shot[];
  demo: { link: string; heading: string[]; body: string; label: string; note: string };
};
export const projects: Record<Id, Words> = {
  chotime: {
    name: cho.name, kind: 'fitness and lifestyle app',
    heading: ['Training, food and goals, ', 'in one place.'],
    about: `${text(cho.functionality)} It is in development on TestFlight.`, mine: text(cho.contribution), others: '', caption: '',
    shots: [
      phone('chotime-today', 'ChoTime’s Today screen: quick logging above a goal outlook that reads “You’re on track”.'),
      phone('chotime-workout-sets', 'ChoTime’s workout screen with logged sets.'),
    ],
    demo: {
      link: 'See one engineering problem', heading: ['Two saves, ', 'one connection.'], body: text(cho.deepDive.body),
      label: cho.deepDive.demo.label.replace('. On a phone', '. Each block is one statement; the first is at the bottom. On a phone'), note: '',
    },
  },
  wats: {
    name: wn.name, kind: 'meeting follow-up, team project',
    heading: ['Code, not the model, ', 'updates the records.'],
    about: text(wn.functionality), mine: text(wn.contribution), others: text(wn.othersContribution),
    caption: 'The team’s review screen, running a mock model on synthetic data.',
    shots: [
      { src: '/shots/wats-review.webp', w: 2028, h: 1304, alt: 'Wats Next? review screen: open action items beside the proposed changes, with approve and reject buttons.' },
      { src: '/shots/wats-applied.webp', w: 2028, h: 1480, alt: 'Wats Next? project screen after a proposal is applied: action items updated.' },
    ],
    demo: {
      link: 'Try the approval gate', heading: ['Updates match on IDs, ', 'never on wording.'], body: text(wn.deepDive.body),
      label: wn.deepDive.demo.label, note: wn.deepDive.knownGap!,
    },
  },
  sawalif: {
    name: saw.name, kind: 'spoken Arabic practice',
    heading: ['Spoken Arabic, ', 'practised out loud.'],
    about: `${saw.purpose} ${text(saw.functionality)} ${saw.status}`, mine: '', others: '',
    caption: 'The prototype’s screens, with sample data.',
    shots: [
      phone('sawalif-journey', 'Sawalif’s coffee shop scenario with its three conversation objectives.'),
      phone('sawalif-vocabulary', 'Sawalif’s vocabulary list: saved Arabic words with English meanings and an example sentence.'),
    ],
    demo: { link: 'Spend the daily voice limit', heading: ['A daily limit ', 'that cannot be overshot.'], body: text(saw.deepDive.body), label: saw.deepDive.demo.label, note: '' },
  },
  rnsync: {
    name: rns.name, kind: 'team capstone',
    heading: ['Simulated readings, ', 'sensor to screen.'],
    about: `${rns.purpose} ${text(rns.functionality)} It is not running today.`,
    mine: text(rns.contribution), others: text(rns.othersContribution),
    caption: 'A teammate built this interface. Web renders of its code, with synthetic data and mocked services.',
    shots: [
      phone('rn-patients', 'RN Sync patient list showing invented sample patients. Interface built by a teammate.'),
      phone('rn-vitals', 'RN Sync charts of synthetic heart rate and oxygen readings. Interface built by a teammate.'),
    ],
    demo: {
      link: 'Send a simulated reading', heading: ['Serverless over ', 'a long-running server.'], body: text(rns.deepDive.body),
      label: `${rns.deepDive.demo.label} Lit in gold: my part.`, note: '',
    },
  },
};

/** The one navigation. */
export const nav = data.navigation.map((label, i) => [label, ['/', '/experience', '/projects', '/about', '/resume', '/contact'][i]] as const);

export const slugs: Record<Id, 'chotime' | 'wats-next' | 'sawalif' | 'rn-sync'> = { chotime: 'chotime', wats: 'wats-next', sawalif: 'sawalif', rnsync: 'rn-sync' };
export type PageKey = keyof typeof data.pages;
export const SITE_URL = 'https://khalidtahir.com';
const PREVIEW = { url: '/og.jpg', width: 1200, height: 630, alt: identity.name };

/** A title and description, the same two for link previews, and the address the page is known by. */
export function meta(title: string, description: string, path?: string): Metadata {
  return {
    title,
    description,
    ...(path ? { alternates: { canonical: path } } : {}),
    openGraph: { type: 'website', siteName: identity.name, title, description, images: [PREVIEW], ...(path ? { url: path } : {}) },
    twitter: { card: 'summary_large_image', title, description, images: [PREVIEW] },
  };
}
export const pageMeta = (key: PageKey, path?: string) => meta(data.pages[key].title, data.pages[key].description, path);
export { data };
