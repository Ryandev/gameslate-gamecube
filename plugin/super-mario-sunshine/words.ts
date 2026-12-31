/* What the pack says of numbers the game counts from 0. */

/** The episodes in the player's words: "Episodes 1, 3 to 5". */
export function episodeWords(episodes: readonly number[]): string {
    const runs: number[][] = [];
    for (const e of episodes) {
        const last = runs.at(-1);
        if (last && last[last.length - 1] === e - 1) last.push(e);
        else runs.push([e]);
    }
    const words = runs.map(r => {
        const [first = 0, last = 0] = [r[0], r.at(-1)];
        return r.length === 1 ? `${first + 1}` : `${first + 1}${r.length === 2 ? ' and' : ' to'} ${last + 1}`;
    });
    return `${episodes.length === 1 ? 'Episode' : 'Episodes'} ${words.join(', ')}`;
}
