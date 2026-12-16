/*
 * Where and when each figurine's subject can be photographed, in our own words, keyed by figurine
 * number (../figurines.ts). The checklist shows `where` under a figurine and ticks `needItems` off
 * the inventory, so every figurine has an entry: a subject the sources barely cover still gets its
 * hall and the plain fact that it takes a colour pictograph. Carlov only makes figurines from
 * colour pictographs, so all of them take the Deluxe Picto Box, Lenzo's bought ones included (his
 * Legendary Pictographs are sold once you have it).
 */
export interface FigurineGuide {
    /** where and when to photograph the subject, one or two sentences; a missable one ends "Missable: …" */
    readonly where: string;
    /** catalogue item ids it takes: the Deluxe Picto Box, and what reaching the subject needs */
    readonly needItems: readonly string[];
}

const BOX = 'deluxe-picto-box';
const MASTER_SWORD = 'master-sword';

const COMES_WITH_TETRA = 'No picture of its own: it comes with Tetra’s.';
const FROM_LENZO = 'Buy its Legendary Pictograph from Lenzo on Windfall Island; no photo of your own is needed. Lenzo’s stock changes with the moon, so let time pass with the Song of Passing to see the rest.';
const ANY_ENEMY = 'wherever it appears once you hold the Deluxe Picto Box';
const KOROK_LATER = 'once the Forbidden Woods is cleared';
const TOWER_REMATCH = 'the rematch in the last tower';

const g = (where: string, ...needItems: string[]): FigurineGuide => ({ where, needItems: [BOX, ...needItems] });

export const FIGURINE_GUIDE: ReadonlyMap<number, FigurineGuide> = new Map<number, FigurineGuide>([
    /* Outset Island hall */
    [0x00, g('No picture of her own: it comes with Grandma’s, which you take on Outset Island.')],
    [0x01, g('Outset Island: she is in Link’s house. A picture of her also gives you Aryll’s figurine.')],
    [0x02, g('Outset Island: by day she balances a pot on her head, and she sleeps in Sturgeon’s house after dark.')],
    [0x03, g('Outset Island: he is on the upper floor of the big house in the middle of the village.')],
    [0x04, g('Outset Island: the sword master lives on the ground floor of the same house as Sturgeon.')],
    [0x05, g('Outset Island: the bearded man in green wanders the island by day and goes home at night.')],
    [0x06, g('Outset Island: she is by the pig pen by day and at home at night.')],
    [0x07, g('Outset Island: the man in orange with the weedy vegetable patch. Find him at home if he is not outside.')],
    [0x08, g('Outset Island: the boy with the stick plays near the stone bridge by day and is at home at night.')],
    [0x09, g('Outset Island: he wanders about by day and goes home at night.')],
    [0x0a, g(FROM_LENZO)],
    [0x0b, g('Outset Island or Windfall Island: any one picture of a pig, small or large, makes the figurine.')],
    [0x0c, g('Seagulls are nearly everywhere on the Great Sea: shoot one once you hold the Deluxe Picto Box.')],
    [0x0d, g('Outset Island: a crab on the beach. It has to face you and be fully in the frame.')],

    /* Windfall Island hall */
    [0x0e, g('Windfall Island: Tott dances by the gravestone up on the cliff.')],
    [0x0f, g('Windfall Island: any time. She stands near the Potion Shop at first and later by Zunari’s stand.')],
    [0x10, g('Windfall Island: any time. He starts in the big house above the auction, and later he is beneath a tree by the Bomb Shop.')],
    [0x11, g('Windfall Island: any time. She ends up on the upper floor of the big house above the auction.')],
    [0x12, g('Windfall Island: any time. He begins by a tree and later lives in the big house above the auction.')],
    [0x13, g('Windfall Island: the owner of the Bomb Shop, in his shop.')],
    [0x14, g('Windfall Island: the owner of the Chu Jelly Juice shop, in his shop.')],
    [0x15, g('Windfall Island: Lenzo is in his picture studio. The upstairs room or the balcony gives a clear shot.')],
    [0x16, g('Windfall Island: he keeps his stall below the cafe.')],
    [0x17, g('Windfall Island: the teacher is in her school.')],
    [0x18, g('Windfall Island: the kids hang about by the school. One picture of any of them covers the whole group.')],
    [0x19, g('Windfall Island: by the school or the beach. A picture of either girl gives you both.')],
    [0x1a, g('Windfall Island: he walks the path around the town, and you find him in the cafe once you have done Lenzo’s lovers’ picture job.')],
    [0x1b, g('Windfall Island: he stands on the windmill’s wooden walkway, which you reach from the floor above the squid-shooting game.')],
    [0x1c, g('Windfall Island: he sits on the steps in daylight and looks up at the painted stars on the town wall after dark.')],
    [0x1d, g('Windfall Island: she runs the cafe and stays behind the counter.')],
    [0x1e, g('Windfall Island: she wears orange near the stairs up to the windmill and is in the cafe once Lenzo’s lovers’ picture job is done.')],
    [0x1f, g('Windfall Island: he sits on the bench just left of the cafe door.')],
    [0x20, g('Windfall Island: the jumpy old man sits in the cafe by day.')],
    [0x21, g('Windfall Island: he walks to the mailbox each day. Shoot him from the pier.')],
    [0x22, g('Windfall Island: the two gossiping ladies near Zunari’s shop. A picture of either gives you both.')],
    [0x23, g('Windfall Island: she is on the docks below the Potion Shop. Take the shot from your boat.')],
    [0x24, g('Windfall Island: the lady in orange stands near the Potion Shop.')],
    [0x25, g('Windfall Island: after dark he is inside the auction house. Take the shot once the auction ends.')],
    [0x26, g('Windfall Island: he stands at the town gate in daylight and is in the cafe after dark.')],
    [0x27, g('Windfall Island: he is beside the Bomb Shop in daylight and in the cafe after dark.')],
    [0x28, g('Windfall Island: he is on the docks in daylight and in the cafe after dark.')],

    /* Great Sea hall */
    [0x29, g('A few story moments let you shoot the pirate captain, and a picture of her also gives you Gonzo, Senza, Nudge, Zuko, Niko and Mako. Missable: only a few moments in the story allow it.')],
    [0x2a, g(COMES_WITH_TETRA)],
    [0x2b, g(COMES_WITH_TETRA)],
    [0x2c, g(COMES_WITH_TETRA)],
    [0x2d, g(COMES_WITH_TETRA)],
    [0x2e, g(COMES_WITH_TETRA)],
    [0x2f, g(COMES_WITH_TETRA)],
    [0x30, g('Tingle Island: he waits on the tower. Free him from his Windfall cell first, and he gives you the chart to his island.')],
    [0x31, g('Tingle Island: Tingle’s brother in pink stands on the tower.')],
    [0x32, g('Needs the Tingle Tuner with a linked Game Boy Advance; once his challenge is solved he shows up on Tingle Island. Missable: it can’t be made once the closing Link and King of Red Lions figurine has been given.', 'tingle-tuner')],
    [0x33, g('Tingle Island: Tingle’s brother in white stands on the tower.')],
    [0x34, g('Any sector of the Great Sea: shoot the talking fish from a distance while he leaps.')],
    [0x35, g('The Goron merchants sell around Greatfish Isle, Bomb Island and Mother & Child Isles. One picture of any of them covers all three.')],
    [0x36, g('Many islands: he stands with his telescope, pointing out secrets.')],
    [0x37, g('His shop boat sails around Outset Island, Forest Haven and further afield.')],
    [0x38, g('The Windfall windmill building, or Spectacle Island.')],
    [0x39, g('The Boating Course island by day, and the Windfall cafe at night.')],
    [0x3a, g('The diving crew works near islands around the Great Sea.')],
    [0x3b, g('Fairies live in the fairy wells and in pots: shoot one once you hold the Deluxe Picto Box.')],
    [0x3c, g(FROM_LENZO)],
    [0x3d, g(FROM_LENZO)],
    [0x3e, g('No picture of her own: it comes with the next one in this hall, a Legendary Pictograph from Lenzo. The last fight also lets you photograph her.')],
    [0x3f, g(FROM_LENZO)],
    [0x40, g('A bonus for completing the gallery: you get it once every other figurine except Knuckle’s is made. Missable: if this one comes first, Knuckle’s can’t be made.')],

    /* Dragon Roost Island hall */
    [0x41, g('Dragon Roost Island: she is in the Rito village, and later in the Earth Temple’s boss room.')],
    [0x42, g('Dragon Roost Island: he is in his room on the bottom floor, and after the Earth Temple he is on the cliffs.')],
    [0x43, g('Dragon Roost Island: he is in his chamber in the Rito village. A picture of him also gives you Quill’s figurine.')],
    [0x44, g('No picture of his own: it comes with the Rito Chieftain’s.')],
    [0x45, g('Dragon Roost Island: the Chieftain’s two guards. A picture of either gives you both.')],
    [0x46, g('Dragon Roost Island: he is the delivery man on the right launch platform outside. Missable: take it before you conduct the Earth God’s Lyric on Dragon Roost Island.')],
    [0x47, g('Dragon Roost Island: he is on the left launch platform, or at the Windfall cafe.')],
    [0x48, g('Dragon Roost Island: the guard who stands outside the upper room by the mail counter.')],
    [0x49, g('Dragon Roost Island: the Rito who paces the mail station carrying a clipboard.')],
    [0x4a, g('Dragon Roost Island: the guards by the spring entrance and on the top balcony. A picture of either gives you both.')],
    [0x4b, g('Flight Control Platform: shoot him just before you take his challenge.')],
    [0x4c, g('Flight Control Platform: he stands by the ladder.')],
    [0x4d, g('Dragon Roost Island: the lanky Rito behind the mail counter.')],
    [0x4e, g('Dragon Roost Island: the Rito who paces the mail station with a pointed feather-do.')],
    [0x4f, g('Dragon Roost Island: he arrives at the mail counter once you have done well in the letter-sorting game.')],
    [0x50, g('The dragon on the high mountain of Dragon Roost Island. A headshot from far away is enough.')],
    [0x51, g('A tornado carries Cyclos around the sea: let it catch you, then look up and shoot him from inside. Missable: one chance only, before you shoot him down.', 'bow')],
    [0x52, g(FROM_LENZO)],

    /* Forest Haven hall */
    [0x53, g('Forest Haven: the Korok violinist. Once you clear the Wind Temple he lingers in its boss room.')],
    [0x54, g(`Eastern Fairy Island: he appears there ${KOROK_LATER}.`)],
    [0x55, g(`Forest Haven, or Cliff Plateau Isles ${KOROK_LATER}.`)],
    [0x56, g(`Star Island: he appears there ${KOROK_LATER}.`)],
    [0x57, g(`Forest Haven, or Private Oasis ${KOROK_LATER}.`)],
    [0x58, g(`Shark Island: he appears there ${KOROK_LATER}.`)],
    [0x59, g(`Mother & Child Isles: you have to sail there, and he appears ${KOROK_LATER}.`)],
    [0x5a, g('Forest Haven: the Korok inside the potion shop.')],
    [0x5b, g(`Forest Haven, or Needle Rock Isle ${KOROK_LATER}.`)],
    [0x5c, g(`Greatfish Isle: he appears there ${KOROK_LATER}.`)],
    [0x5d, g('Forest Haven: the large tree inside the haven.')],
    [0x5e, g('The Nintendo Gallery itself: he stands behind the counter.')],
    [0x5f, g('The Nintendo Gallery: he is inside by the counter or looking at the figurines in the halls.')],
    [0x60, g(FROM_LENZO)],

    /* Enemies hall */
    [0x61, g(`One picture of a Bokoblin of any colour covers the set. They patrol dungeons and caves, and also rafts and lookout platforms at sea, ${ANY_ENEMY}.`)],
    [0x62, g(`One picture of any Miniblin covers the set. They appear on islands, in dungeons and in caves, ${ANY_ENEMY}.`)],
    [0x63, g(`One picture of a ChuChu of any colour covers the whole set. They appear on islands, in dungeons and in caves, ${ANY_ENEMY}.`)],
    [0x64, g(`One picture of either kind of rat covers both. They are in dungeons and caves, ${ANY_ENEMY}.`)],
    [0x65, g(`One picture of either kind covers both. They are in caves and dungeons, for example Dragon Roost Cavern, ${ANY_ENEMY}.`)],
    [0x66, g(`A fire caterpillar in caves and dungeons, for example Dragon Roost Cavern: shoot one ${ANY_ENEMY}.`)],
    [0x67, g('A big flying bird near rock spires and islands: shoot one over the sea once you hold the Deluxe Picto Box.')],
    [0x68, g(`A small whirring flyer found in caves and dungeons, for example en route to the Forbidden Woods or in the Wind Temple. Shoot one ${ANY_ENEMY}.`)],
    [0x69, g(`A plant in the ground on islands, in Forest Haven, dungeons and caves: shoot one ${ANY_ENEMY}.`)],
    [0x6a, g(`A spiky ball in clusters in caves and dungeons, for example the Forbidden Woods: shoot one ${ANY_ENEMY}.`)],
    [0x6b, g('A flying skull in dungeons and caves. One picture of either colour covers both.')],
    [0x6c, g('A ghostly hand that comes out of the floor in both the Earth and Wind Temples. Shoot one in either place.')],
    [0x6d, g(`A hopping statue in dungeons and caves: shoot one ${ANY_ENEMY}.`)],
    [0x6e, g(`A large statue in dungeons and caves, plus the Tower of the Gods itself: shoot one ${ANY_ENEMY}.`)],
    [0x6f, g('A lantern ghost in caves and dungeons, for example Headstone Island and the Earth Temple. One picture of any colour covers the set.')],
    [0x70, g(`A screaming zombie in caves and dungeons, for example Headstone Island and the Earth Temple: shoot one ${ANY_ENEMY}.`)],
    [0x71, g('Rock-spitting octopuses on the open sea, in rivers and on islands, with an easy shot at Forest Haven. One picture of either kind covers both.')],
    [0x72, g('A flying fish on the open sea: shoot one from your boat.')],
    [0x73, g('A shark on the open sea: you hear its jingle when one is near. Shoot it from your boat.')],

    /* Bosses hall */
    [0x74, g(`Dungeons and caves hold Moblins, and the Forsaken Fortress is full of them: shoot one ${ANY_ENEMY}.`)],
    [0x75, g('One picture covers both. Mothula appears in caves and dungeons, for example the Forbidden Woods.')],
    [0x76, g('The plain Darknut in dungeons and caves. Each kind of Darknut is a separate figurine, so it needs its own picture.')],
    [0x77, g('The Darknut with a shield in dungeons and caves. Each kind of Darknut is a separate figurine, so it needs its own picture.')],
    [0x78, g('Two chances: the fight in the sunken castle’s basement on your way to the last tower, and the stairs inside the tower. Each kind of Darknut is a separate figurine.', MASTER_SWORD)],
    [0x79, g('The Forsaken Fortress courtyard on your second visit, or one of a few fights in the last tower. Missable: only a few fights allow it.', 'bombs')],
    [0x7a, g(`A skeleton in dungeons, such as Headstone Island and the Earth Temple: shoot one ${ANY_ENEMY}.`)],
    [0x7b, g('The ordinary Wizzrobe in dungeons, caves and on lookout platforms. The Wind Temple’s one is its own figurine.')],
    [0x7c, g('The Wind Temple’s mini-boss; shoot it in its fight. Missable: one chance only, before you defeat it.', 'iron-boots', 'skull-hammer', 'wind-gods-aria', 'bow')],
    [0x7d, g('Sea monsters around Two-Eye Reef, Diamond Steppe Island, Private Oasis, Fire Mountain, Tingle Island and Seven-Star Isles; look for circling seagulls. Missable: take it before you have beaten them all.')],
    [0x7e, g(`The Dragon Roost Cavern fight comes before you can take colour pictures, so use ${TOWER_REMATCH}.`, MASTER_SWORD)],
    [0x7f, g(`The Forbidden Woods boss fight, or ${TOWER_REMATCH}.`, 'deku-leaf', 'winds-requiem', 'boomerang')],
    [0x80, g('Gohdan, the boss in the tower the goddesses raise, can be shot only after you beat him, once he has withdrawn into the wall.', 'dins-pearl', 'farores-pearl', 'nayrus-pearl', 'bow', 'bombs')],
    [0x81, g('The boss atop the Forsaken Fortress on your second visit. Missable: one chance only, before you defeat him.', 'bombs', 'skull-hammer')],
    [0x82, g(`The Earth Temple boss fight, or ${TOWER_REMATCH}.`, 'power-bracelets', 'earth-gods-lyric', 'mirror-shield')],
    [0x83, g(`The Wind Temple boss fight, or ${TOWER_REMATCH}.`, 'iron-boots', 'skull-hammer', 'wind-gods-aria', 'hookshot')],
    [0x84, g('The marionette at the top of the last tower. Missable: one chance only, before you defeat him.', MASTER_SWORD, 'light-arrows')],
    [0x85, g('Buy his Legendary Pictograph from Lenzo on Windfall Island, or photograph him in the final fight. Lenzo’s stock changes with the moon, so let time pass with the Song of Passing to see the rest.')],
]);
