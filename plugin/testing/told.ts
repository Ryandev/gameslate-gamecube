import type { Catalogue } from '@mabelguide/sdk';

/*
 * The names a pack tells from the start: their reveal is a count of nothing or more, which always
 * holds in play. Such a name gates nothing, so a text may say it (a plain gun is what its
 * ammunition is called), and `spoilerProblems` is told so.
 */
export const toldFromTheStart = ({ items }: Catalogue): string[] =>
    items.flatMap(({ label, revealWhen: r }) => (r && 'counter' in r && r.gte === 0 && r.lte === undefined ? [label] : []));
