/*
 * Lines that end a side quest's directions. They wait behind "Show how" with the rest of it: the app draws
 * its own lines for what a quest needs and gives openly, and either may name what she has not met.
 */

/** What a place takes, by the items' names. */
export function takesLine(needs: readonly string[] = [], items: readonly { readonly id: string; readonly name: string }[]): string {
    const names = needs.map(id => items.find(i => i.id === id)?.name ?? id);
    return names.length === 0 ? '' : ` It takes: ${names.join(', ')}.`;
}

export const givesLine = (name: string): string => ` What you get: ${name}.`;
