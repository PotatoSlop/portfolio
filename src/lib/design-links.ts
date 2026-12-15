import type { CollectionEntry } from 'astro:content';

/*
  Single source of truth for whether a design piece can be reached, and what its
  card DOES when clicked. Every surface reads from here: the drift rows
  (MarqueeRow), the master grid (FilterGrid), the featured card
  (FeaturedProject), the /design/<id> route and its "next study" ring. A card
  links to /design/<id> exactly when that page is in the ring, so the two can't drift
  apart, and nothing here depends on the build (dev renders what ships).
  (A 3D piece with a `glb` keeps opening its viewer even if it also has a
  study page; no 3D piece has one today.)

  Study states (studyState):
    published — caseStudy: true. The full study page, linked from its card and
                in the "next study" ring.
    wip       — wip: true. Under construction: the shared "case study in
                progress" stub page, linked from its card and in the ring.
    disabled  — disabled: true, or a UI/UX piece with no case study. No page,
                not in the ring, and the card is the uniform disabled card on
                every surface. Separate from wip on purpose: wip pages exist,
                disabled ones don't.
    none      — no case study involved (a 3D model, an outbound link).
  `draft` is internal process tracking only and changes nothing here.

  Card kinds (resolveCardAction):
    model    — a 3D piece with a wired `.glb`; opens the interactive viewer.
    case     — a published study; navigates to /design/<id>.
    wip      — a wip study; navigates to its stub at /design/<id>.
    link     — a real outbound/internal destination (Figma, external, route).
    disabled — everything else. Rendered as a disabled link (no href,
               aria-disabled, still focusable) so keyboard and screen-reader
               users find it and hear that it's unavailable.
*/
export type StudyState = 'published' | 'wip' | 'disabled' | 'none';

export type CardAction =
  | { kind: 'model'; glb: string }
  | { kind: 'case'; href: string }
  | { kind: 'wip'; href: string }
  | { kind: 'link'; href: string }
  | { kind: 'disabled' };

const isRealHref = (href?: string): href is string =>
  !!href && href !== '#' && (/^https?:\/\//.test(href) || href.startsWith('/'));

/* Is this entry shown on the site at all? 2D work (illustration, design/branding,
   game assets) was taken off the site in Nov 2026 — Photography took its place.
   The 2D entries and their images are KEPT in src/content/design and
   public/Assets/design/2d; delete '2d' from this list to bring them back. */
const HIDDEN_CATEGORIES: ReadonlyArray<CollectionEntry<'design'>['data']['category']> = ['2d'];
export const isOnSite = (entry: CollectionEntry<'design'>): boolean =>
  !HIDDEN_CATEGORIES.includes(entry.data.category);

/* The study state above. `disabled` wins over everything, then `wip`. */
export function studyState(entry: CollectionEntry<'design'>): StudyState {
  const { disabled, wip, caseStudy, category } = entry.data;
  if (disabled) return 'disabled';
  if (wip) return 'wip';
  if (caseStudy) return 'published';
  return category === 'uiux' ? 'disabled' : 'none';
}

/* Does /design/<id> exist (full study or wip stub)? The route builds exactly
   these pages and the "next study" ring is exactly these pages. */
export const hasCasePage = (entry: CollectionEntry<'design'>): boolean => {
  const state = studyState(entry);
  return isOnSite(entry) && (state === 'published' || state === 'wip');
};

/* Template layout for an entry's study: explicit `caseLayout`, else by category. */
export const caseLayoutOf = (entry: CollectionEntry<'design'>): 'ux' | 'visual' =>
  entry.data.caseLayout ?? (entry.data.category === 'uiux' ? 'ux' : 'visual');

export function resolveCardAction(entry: CollectionEntry<'design'>): CardAction {
  const { category, glb, href } = entry.data;
  const state = studyState(entry);

  if (state === 'disabled') return { kind: 'disabled' };
  if (category === '3d' && glb) return { kind: 'model', glb };
  if (hasCasePage(entry)) return { kind: state === 'wip' ? 'wip' : 'case', href: `/design/${entry.id}` };
  if (isRealHref(href)) return { kind: 'link', href };
  return { kind: 'disabled' };
}

/* Does this card navigate on click (real anchor) vs. get intercepted by JS? */
export const cardNavigates = (a: CardAction): a is Extract<CardAction, { href: string }> =>
  a.kind === 'link' || a.kind === 'case' || a.kind === 'wip';

/* The ONE wording and markup for a disabled card, shared by every surface so a
   disabled piece looks and reads the same wherever it appears. The badge text
   is visible and is part of the card's accessible name. */
export const DISABLED_LABEL = 'Unavailable';
export const WIP_LABEL = 'Case study in progress';
export const disabledLinkAttrs = { role: 'link', 'aria-disabled': 'true', tabindex: 0 } as const;

/* The ONE category label shown in a card's corner chip — mirrors the filter chips
   so the badge always names a real filter (code matches UI). Photo tiles label
   themselves "Photo" in FilterGrid. */
export function primaryTagLabel(entry: CollectionEntry<'design'>): string {
  const { category } = entry.data;
  return category === '3d' ? '3D' : category === 'uiux' ? 'UI / UX' : category.toUpperCase();
}

/* Inline object-fit/position overrides for a gallery cover <img>, from the
   entry's coverFit/coverPosition. Returns undefined when neither is set so the
   component's default framing (object-fit: cover) stands. */
export function coverStyle(d: { coverFit?: string; coverPosition?: string }): string | undefined {
  const parts: string[] = [];
  if (d.coverFit) parts.push(`object-fit:${d.coverFit}`);
  if (d.coverPosition) parts.push(`object-position:${d.coverPosition}`);
  return parts.length ? parts.join(';') : undefined;
}
