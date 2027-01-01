/* What he keeps for good or carries for a while: what each does, and where it came from, in our own words. */

export interface KeyUse {
    readonly does: string;
    readonly from?: string;
    /** the step of the story it may be told from before he has it; without one it is told once he has it */
    readonly at?: number;
}

const MERLON = 'Merlon, on Rogueport’s east side, raises a partner’s rank for three Shine Sprites.';
const MOVES_PAGE = 'What they can do is under Ref.';

/** What each partner does outside a fight, and where they come along; then the same for a rank. */
const PARTNER_USES: Readonly<Record<string, readonly [string, string]>> = {
    goombella: ['Tells you about the place, the people and every foe you meet.', 'Comes along from Rogueport’s harbor.'],
    koops: ['Sends his shell out to hit a far switch or fetch a far thing, and holds it there until you let go.', 'Comes along from Petal Meadows, on the way to the castle.'],
    flurrie: ['Blows loose paper, leaves and covers away.', 'Comes along in the Boggly Woods, once she has her necklace back.'],
    yoshi: ['Carries you: fast, and with a flutter over wider gaps.', 'Hatches in Glitzville, from the egg you caught.'],
    vivian: ['Hides the two of you in the ground, where nothing touches you.', 'Comes along in Twilight Town, while nobody knows your name.'],
    bobbery: ['Walks off and goes bang: it opens cracked walls and hits far switches.', 'Comes along on Keelhaul Key, after his last drink.'],
};

export function partnerUse(partner: string, rank: number): KeyUse {
    if (partner === 'ms-mowz') return { does: `Smells out what is hidden in a room. ${MOVES_PAGE}`, from: rank === 0 ? 'Takes up with you after the job she put on the board of the Trouble Center.' : MERLON };
    const use = PARTNER_USES[partner];
    if (use === undefined) throw new RangeError(`nothing says what ${partner} does`);
    const [does, from] = use;
    return { does: `${does} ${MOVES_PAGE}`, from: rank === 0 ? from : MERLON };
}

const CASTLE = 'Hooktail Castle';
const BASE = 'the X-Naut Fortress';
const PARLOR = 'the Pianta Parlor';

/** By the pack's own id. */
export const KEY_USES: Readonly<Record<string, KeyUse>> = {
    'paper-mode': { does: 'Turn sideways and slip through gaps as thin as paper. Hold R.', from: `The black chest in ${CASTLE}.` },
    'plane-mode': { does: 'Fold into a plane on a marked panel and glide. Press Y there.', from: 'The black chest in the Rogueport Sewers.' },
    'tube-mode': { does: 'Roll up and pass under low gaps. Hold R and turn the stick.', from: 'The black chest in Twilight Town’s storeroom.' },
    'boat-mode': { does: 'Fold into a boat on a marked landing and cross water. Press Y there.', from: 'The black chest in the grotto on Keelhaul Key.' },
    'strange-sack': { does: 'You can carry twenty things in place of ten.', from: 'Fifty floors down in the Pit of 100 Trials.', at: 178 },
    boots: { does: 'Jump, and land on foes.', from: 'Yours from the start.' },
    'super-boots': { does: 'Press A again in the air to spin down through a marked floor.', from: 'A chest in the Great Tree.' },
    'ultra-boots': { does: 'Spring straight up and hang from a bar overhead.', from: 'A chest in Riverside Station.' },
    hammer: { does: 'Hits blocks, switches and foes on the ground.', from: 'Yours from the start.' },
    'super-hammer': { does: 'Breaks the big tan blocks.', from: 'A present, left at the juice bar in Glitzville.' },
    'ultra-hammer': { does: 'Breaks the big stone blocks.', from: 'The big chest high up in Rogueport’s main square.' },
    'diamond-star': { does: 'Gives you Earth Tremor: shakes every foe for Star Power.', from: `${CASTLE}.` },
    'emerald-star': { does: 'Gives you Clock Out: may stop every foe for Star Power.', from: 'The Great Tree.' },
    'gold-star': { does: 'Gives you Power Lift: both of you hit harder and take less for Star Power.', from: 'The Glitz Pit.' },
    'ruby-star': { does: 'Gives you Art Attack: draw round the foes for Star Power.', from: 'Creepy Steeple.' },
    'sapphire-star': { does: 'Gives you Sweet Feast: gives back HP and FP for Star Power.', from: 'The grotto on Keelhaul Key.' },
    'garnet-star': { does: 'Gives you Showstopper: may finish foes at once for Star Power.', from: 'Poshley Sanctum.' },
    'crystal-star': { does: 'Gives you Supernova: a great blast on every foe for Star Power.', from: `${BASE}.` },
    'castle-key': { does: `Opens one locked door of ${CASTLE}.`, from: `${CASTLE}.` },
    'red-key': { does: 'Opens the red cell in the Great Tree.', from: 'The Great Tree.' },
    'blue-key': { does: 'Opens the blue cell in the Great Tree.', from: 'The Great Tree.' },
    'storage-key': { does: 'Opens a door of the storage room in the Glitz Pit.', from: 'The Glitz Pit.' },
    'grotto-key': { does: 'Opens a door in the grotto.', from: 'The grotto on Keelhaul Key.' },
    'shop-key': { does: 'Opens the storeroom of the shop in Twilight Town.', from: 'Twilight Trail.' },
    'steeple-key': { does: 'Opens a door in Creepy Steeple.', from: 'Creepy Steeple.' },
    'station-key': { does: 'Opens a door of Riverside Station.', from: 'Riverside Station.' },
    'elevator-key': { does: 'Runs a lift close to where you found it.' },
    'card-key': { does: `Opens a door in ${BASE}.`, from: 'The X-Naut Fortress.' },
    'black-key': { does: 'Opens a black chest that talks.', from: 'Not far from the chest it opens.' },
    'star-key': { does: 'Opens the way on below the Palace of Shadow’s great hall.', from: 'The Palace of Shadow.' },
    'palace-key': { does: 'Fits a pedestal or a door in the Palace of Shadow.', from: 'The Palace of Shadow.' },
    'house-key': { does: 'Opens Garf’s house. He is on the east side, locked out.', from: 'A roof ledge in Rogueport.' },
    'magical-map': { does: 'Shows where the next Crystal Star is, once it has touched the great door.', from: 'The princess sent it to you.' },
    'contact-lens': { does: 'Zess T. wants it: without it nobody gets past her door.', from: 'The shop in Rogueport’s main square.' },
    'blimp-ticket': { does: 'Gets you on the blimp to Glitzville.', from: 'Don Pianta, on Rogueport’s west side.' },
    'train-ticket': { does: 'Gets you on the Excess Express.', from: 'Don Pianta, on Rogueport’s west side.' },
    'mailbox-sp': { does: 'Gets letters. It is at the bottom of the menu.' },
    'super-luigi': { does: 'A book of Luigi’s own journey, to read.', from: 'The shop in Rogueport’s main square.' },
    'super-luigi-2': { does: 'The second book of Luigi’s journey, to read.', from: 'The shop in Rogueport’s main square.' },
    'super-luigi-3': { does: 'The third book of Luigi’s journey, to read.', from: 'The shop in Rogueport’s main square.' },
    'super-luigi-4': { does: 'The fourth book of Luigi’s journey, to read.', from: 'The shop in Rogueport’s main square.' },
    'super-luigi-5': { does: 'The last book of Luigi’s journey, to read.', from: 'The shop in Rogueport’s main square.' },
    cookbook: { does: 'Give it to Zess T.: from then on she cooks two things into one.', from: 'The treasure room of Creepy Steeple.' },
    'moon-stone': { does: 'Fits one of the two gates of the old ruin in Petal Meadows.', from: 'The ruin in Petal Meadows.' },
    'sun-stone': { does: 'Fits one of the two gates of the old ruin in Petal Meadows.', from: 'The ruin in Petal Meadows.' },
    necklace: { does: 'Flurrie’s. She won’t come out without it.', from: 'The Boggly Woods.' },
    'puni-orb': { does: 'The Punies follow whoever holds it.', from: 'The Great Tree.' },
    'champs-belt': { does: 'Shows who is champion of the Glitz Pit.', from: 'The Glitz Pit.' },
    superbombomb: { does: 'The thing Vivian was looking for.', from: 'Twilight Town.' },
    'letter-p': { does: 'The one letter you couldn’t write.', from: 'Creepy Steeple.' },
    'old-letter': { does: 'It is for Bobbery, and has been waiting a long time.', from: 'The barkeep in Rogueport.' },
    'chuckola-cola': { does: 'The drink the old sailor asks for.', from: 'Flavio, on Keelhaul Key.' },
    'skull-gem': { does: 'Fits the rock with the skull’s face.', from: 'Flavio, on Keelhaul Key.' },
    'gate-handle': { does: 'Opens the floodgate in the grotto.', from: 'The grotto on Keelhaul Key.' },
    'wedding-ring': { does: 'Frankie’s. Without it he can’t face Francesca.' },
    'galley-pot': { does: 'The train’s cook is missing it.', from: 'The Excess Express.' },
    'gold-ring': { does: 'A passenger of the Excess Express is missing it.', from: 'The Excess Express.' },
    'shell-earrings': { does: 'The waitress of the Excess Express is missing them.', from: 'The Excess Express.' },
    autograph: { does: 'The birthday boy on the train wants it.', from: 'The engineer of the Excess Express.' },
    'ragged-diary': { does: 'It is the ghost’s. Don’t read it.', from: 'The baggage car of the Excess Express.' },
    blanket: { does: 'The conductor is cold without it.', from: 'The Excess Express.' },
    'vital-paper': { does: 'A businessman on the train is missing it.', from: 'The Excess Express.' },
    briefcase: { does: 'Somebody on the train will want to know what is in it.', from: 'The Excess Express.' },
    'goldbob-guide': { does: 'Goldbob’s leave to fire the great cannon.', from: 'Goldbob, in Poshley Heights.' },
    cog: { does: 'Gets the crane game going.', from: 'The X-Naut Fortress.' },
    'data-disk': { does: 'The computer of the base can read it.', from: 'The X-Naut Fortress.' },
    'special-card': { does: `Opens the plane game in ${PARLOR}.`, from: 'Koopook, for finding him in Hooktail Castle.' },
    'silver-card': { does: `Opens the paper game in ${PARLOR}.`, from: 'The child who waits by the pit, for finding its father.' },
    'gold-card': { does: `Opens the tube game in ${PARLOR}.`, from: 'Frankie, for his ring.' },
    'platinum-card': { does: `Opens the boat game in ${PARLOR}.`, from: 'Toodles, for her magazine.' },
    box: { does: 'For Goomfrey, on Rogueport’s east side.', from: 'McGoomba.' },
    'dubious-paper': { does: 'Names what goes on behind the fights. Hold on to it.', from: 'The Glitz Pit.' },
    'routing-slip': { does: 'Goes from one of the Silver Club to the next.', from: 'The mayor of Twilight Town.' },
    'wrestling-mag': { does: 'Toodles wants it back.', from: 'Jolene, in the Glitz Pit.' },
    present: { does: 'For Bub’s mother, who lives by the station in Poshley Heights.', from: 'Bub, in Poshley Heights.' },
    'blue-potion': { does: 'One of four that change the size and the strength of whoever drinks them.', from: 'The X-Naut Fortress.' },
    'red-potion': { does: 'One of four that change the size and the strength of whoever drinks them.', from: 'The X-Naut Fortress.' },
    'orange-potion': { does: 'One of four that change the size and the strength of whoever drinks them.', from: 'The X-Naut Fortress.' },
    'green-potion': { does: 'One of four that change the size and the strength of whoever drinks them.', from: 'The X-Naut Fortress.' },
    'lottery-pick': { does: 'Lucky, on Rogueport’s west side, draws a number each day. Show it to him.', from: 'Lucky, on Rogueport’s west side.' },
    'battle-trunks': { does: 'Jolene wants twenty of them gone. Goomfrey, on Rogueport’s east side, takes them.', from: 'The storage room of the Glitz Pit.' },
    'up-arrow': { does: 'Give it to Merlon on Rogueport’s east side: from then on he can raise a partner to the highest rank.', from: `${CASTLE}.` },
    package: { does: 'For General White, who never stays anywhere long.', from: 'Goldbob, in Poshley Heights.' },
};
