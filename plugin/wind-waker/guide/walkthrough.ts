import type { Condition, Walkthrough, WalkthroughStep } from '@mabelguide/sdk';
import { chartHeldBy, chartSalvagedBy, TRIFORCE_CHART_COUNT } from '../chart-bits.js';
import { deliveryHandedOver, eventBit, STORY_EVENTS } from '../events.js';
import { shardIcon } from '../items.js';
import { placeId } from '../places.js';
import { chestCollectedBy } from '../save-flags.js';
import {
    ALL_PEARLS,
    ALL_SHARDS,
    BATON_HELD,
    BOSS_BEATEN,
    BOW_HELD,
    DINS_PEARL_TOLD,
    FARORES_PEARL_TOLD,
    FIRE_AND_ICE_HELD,
    held,
    MASTER_SWORD_HELD,
    MET,
    NAYRUS_PEARL_TOLD,
    SHIELD_HELD,
    SWORD_HELD,
    TETRA_MET,
    TRIFORCE_QUEST_STARTED,
} from './conditions.js';
import { DEED_GIVEN } from './side-spots.js';
import { chartStepId, getStepSpot, shardStepId, stepPinId, UNMARKED_STEPS } from './step-spots.js';
import { DECIPHER, GHOST_SHIP_SHARD, SHARDS, type ShardGuide } from './triforce.js';

/*
 * The story in chapters: enough to get unstuck, not a full route. Our own words, cut from the
 * master in the git-ignored private/wind-waker/master.md and checked with `mabel-plugin
 * overlap`. A step ticks from an item, a song, a pearl, a count, a boss's bit or a scene's event
 * (events.ts, STORY_EVENTS). Where a scene can be past without its mark, what the player couldn't
 * have without it counts too. Next takes a chapter as behind once its last step is done, so a
 * chapter's last step can't be done with an earlier one still needed (TWW-69, guide.test.ts).
 * What a step can't be done without is in its `needs`, or a step before it gives it; so is whatever
 * has to have happened for the person or the door it sends the player to to be there (TWW-82).
 * Each step's place and pin are step-spots.ts'. Chapter places are TWW_PLACES ids.
 * A chapter or step ahead whose title would name what the player hasn't met (a boss, a pearl, a
 * song, the tower's sword) carries the same `revealWhen` as the thing it names (TWW-49).
 */

const event = (name: keyof typeof STORY_EVENTS): Condition => eventBit(STORY_EVENTS[name]);
const either = (...any: Condition[]): Condition => ({ any });

const LIGHT_ARROWS_HELD: Condition = held('light-arrows');
/* the last scene plays only once the fights before it are won */
const LAST_FIGHT_WON = event('ganondorfBeaten');
const LAST_FIGHT_REACHED = either(event('puppetGanonBeaten'), LAST_FIGHT_WON);

/* the temples come only after: the boat takes nobody aboard between the two scenes (d_a_ship.cpp) */
const TEMPLE_WON = either(BOSS_BEATEN.jalhalla, BOSS_BEATEN.molgera);
const PAST_THE_CHAMBER = either(event('zeldaAwake'), TEMPLE_WON);
const SEEN_WITH_TETRA = either(event('courtyardSeen'), PAST_THE_CHAMBER);

/* inside it now, or its first room's chest open, or its prize won: out again with neither, the way in is next again */
const IN_CAVERN = either(chestCollectedBy(3, 0), held('grappling-hook'), { at: 'dragon-roost-cavern' }, { at: 'dragon-roost-cavern-moblin-miniboss-room' });

const pearlSet = (name: 'dinsPearlSet' | 'faroresPearlSet' | 'nayrusPearlSet'): Condition => either(event(name), event('towerRaised'), held('command-melody'));

const shardHeld = (no: number): Condition => either({ has: shardIcon(no) }, chartSalvagedBy(no));

/* isGetCollectMap(0x24) */
const GHOST_SHIP_CHART_NO = 36;

/** The Ghost Ship's own chart, asked for just before the chart aboard it: without it the ship can't be entered (d_a_ghostship.cpp). */
const ghostShipChartStep: WalkthroughStep = {
    id: 'ghost_ship_chart',
    title: 'Fetch the Ghost Ship Chart',
    text: 'On Diamond Steppe Island, Hookshot up the palm tree to the hole. The caves below are joined by warping cauldrons, and the chart is in a chest at the end of them.',
    needs: ['hookshot'],
    done: either(chartHeldBy(GHOST_SHIP_CHART_NO), chartHeldBy(GHOST_SHIP_SHARD), shardHeld(GHOST_SHIP_SHARD)),
};

/* gShipMarkAnimeInit (d_menu_fmap.cpp): the sea chart's own mark, at night, once the Ghost Ship Chart has been opened */
const ABOARD_THE_GHOST_SHIP =
    'It shows only at night, from seven until six, at an island that changes with the moon. Open the Ghost Ship Chart once: you can’t board without having read it, and from then on your sea chart marks at night where the ship is. Aboard, beat the two Poes and the Wizzrobe, then open the chest.';

const chartStep = (s: ShardGuide): WalkthroughStep => ({
    id: chartStepId(s.no),
    title: `Find Triforce Chart ${s.no}`,
    text: s.no === GHOST_SHIP_SHARD ? ABOARD_THE_GHOST_SHIP : s.chart,
    needs: [...(s.usedUp ?? []), ...s.needItems],
    done: either(chartHeldBy(s.no), shardHeld(s.no)),
});

/** What only one errand gives, asked for just before the chart it opens the way to. */
const deedStep: WalkthroughStep = {
    id: 'cabana_deed',
    title: 'Get the Cabana Deed',
    text: 'Mrs. Marie, who runs the school on Windfall Island, is fond of Joy Pendants. Give her one, then 20 more in one go, and she makes over her cabana on the Private Oasis to you. Bokoblins carry a pendant each: take it off them with the Grappling Hook.',
    done: either(DEED_GIVEN, chartHeldBy(2), shardHeld(2)),
};

/** The errand each chart needs run first, by its shard. */
const ERRAND_FIRST: ReadonlyMap<number, readonly WalkthroughStep[]> = new Map([[2, [deedStep]], [GHOST_SHIP_SHARD, [ghostShipChartStep]]]);

const shardStep = (s: ShardGuide): WalkthroughStep => ({
    id: shardStepId(s.no),
    title: `Raise ${s.name}`,
    text: `Sail to ${s.sunk}. The deciphered chart shows which of the marked spots is yours: stop over the light on the water and lower the Grappling Hook.`,
    needs: ['grappling-hook'],
    /* the spot is out at sea, where an island's picture has nothing */
    shows: [{ item: shardIcon(s.no) }],
    done: shardHeld(s.no),
});

const story: Walkthrough = {
    chapters: [
        {
            id: 'outset',
            title: 'Outset Island',
            locationId: 'outset-island',
            steps: [
                {
                    id: 'telescope',
                    title: 'Borrow Aryll’s telescope',
                    text: 'Your sister is up in the lookout tower by the shore. Climb up to her and she lends you her spyglass as a birthday present.',
                    done: held('telescope'),
                },
                {
                    id: 'sword',
                    title: 'Train with Orca',
                    text: 'Look through the spyglass until the pirates shoot at a giant bird and it drops a girl in the woods. Then visit Orca on the ground floor of the two-storey house in the middle of the village. Finish his sword drill and the blade is yours.',
                    done: SWORD_HELD,
                },
                {
                    id: 'fairy_woods',
                    title: 'Find the girl in the woods',
                    text: 'Follow the path up the island, cutting the small trees in your way, then cross the bridge into the cave and the woods beyond. A few Bokoblins stand between you and her.',
                    done: TETRA_MET,
                },
                {
                    id: 'shield',
                    title: 'Take Grandma’s shield',
                    text: 'Tetra won’t take you aboard without a shield, and the bird has just snatched Aryll. Go home and Grandma hands over the family shield.',
                    done: SHIELD_HELD,
                },
            ],
        },
        {
            id: 'forsaken_fortress',
            title: 'The Forsaken Fortress',
            locationId: 'forsaken-fortress-sector',
            steps: [
                {
                    id: 'pirates_charm',
                    revealWhen: MET.tetra,
                    title: 'Take Tetra’s charm',
                    text: 'Talk to Tetra by the pirates’ ship when you’re ready to leave Outset. On the way she fires you into the fortress and slips a charm into your pocket, which lets her talk to you from far away.',
                    done: held('pirates-charm'),
                },
                {
                    id: 'sneak_in',
                    title: 'Sneak to the top',
                    text: 'You land without your sword, so hide under barrels and keep still while guards and searchlights look your way. If you’re caught, you wake in a cell: climb to the shelf, move the pot and crawl out. Work upward until you reach your sword; you’re whisked away before you can free the captives.',
                    done: either(event('fortressLeft'), held('sail')),
                },
            ],
        },
        {
            id: 'windfall',
            title: 'Windfall and a boat',
            locationId: 'windfall-island',
            steps: [
                {
                    id: 'sail',
                    title: 'Buy a sail',
                    text: 'You come to on Windfall aboard a talking red boat that has no sail. The merchant Zunari sells one at his stall; if you’re short, cut grass and smash pots around the island.',
                    done: held('sail'),
                },
            ],
        },
        {
            id: 'dragon_roost',
            title: 'Dragon Roost Island',
            locationId: 'dragon-roost-island',
            steps: [
                {
                    id: 'wind_waker',
                    title: 'Take the Wind Waker',
                    text: 'As you reach Dragon Roost, the boat hands you a conductor’s baton and shows you how to use it.',
                    done: held('wind-waker'),
                },
                {
                    id: 'winds_requiem',
                    revealWhen: BATON_HELD,
                    title: 'Learn the Wind’s Requiem',
                    text: 'Swim out from the shore to the small island with stone slabs and conduct the tune carved on one of them. The song turns the wind to any direction you choose.',
                    done: held('winds-requiem'),
                },
                {
                    id: 'delivery_bag',
                    title: 'Meet the Rito',
                    text: 'In the village, the postman Quill gives you a bag for letters and Medli hands you a letter for Prince Komali. Take it to him in his room.',
                    /* the bag comes first; she is at the spring only once her letter is delivered (d_a_npc_md.cpp) */
                    done: { all: [held('delivery-bag'), either(deliveryHandedOver(0x0c, 'fathers-letter'), IN_CAVERN)] },
                },
                {
                    id: 'cavern',
                    title: 'Reach the cavern',
                    text: 'The way on is the ledge over the dried-up spring, and Medli can only reach it on the wind. Throw her when it blows that way; she leaves you a bottle. Then take the path to the cave.',
                    /* neither song nor bag can be left behind: the chapter stays open until both are held */
                    done: { all: [held('winds-requiem'), held('delivery-bag'), IN_CAVERN] },
                },
            ],
        },
        {
            id: 'dragon_roost_cavern',
            title: 'Dragon Roost Cavern',
            locationId: 'dragon-roost-cavern',
            steps: [
                {
                    id: 'grappling_hook',
                    title: 'Win the Grappling Hook',
                    text: 'Medli is locked in a room high up, watched by Bokoblins and a Moblin. Beat them and she gives you the hook, which swings from poles and steals from enemies.',
                    done: held('grappling-hook'),
                },
                {
                    id: 'gohma',
                    revealWhen: MET.gohma,
                    title: 'Defeat Gohma',
                    text: 'Grab the dragon’s tail on the ceiling with the hook and swing off it: falling rock cracks Gohma’s shell. Repeat until it breaks, then hook its eye and slash it.',
                    done: BOSS_BEATEN.gohma,
                },
                {
                    id: 'dins_pearl',
                    revealWhen: DINS_PEARL_TOLD,
                    title: 'Take Din’s Pearl',
                    text: 'Leave by the glowing warp that opens after the fight. Back on Dragon Roost Island, the first pearl is yours.',
                    done: held('dins-pearl'),
                },
            ],
        },
        {
            id: 'forest_haven',
            title: 'Forest Haven',
            locationId: 'forest-haven',
            steps: [
                {
                    id: 'deku_leaf',
                    title: 'Climb to the Deku Leaf',
                    text: 'Roll into the Great Deku Tree to shake off its ChuChus, then hop from flower bud to flower bud up the inside of Forest Haven and take the leaf from the tree’s top branches. It lets you glide and blow things around, and it uses magic.',
                    done: held('deku-leaf'),
                },
            ],
        },
        {
            id: 'forbidden_woods',
            title: 'The Forbidden Woods',
            locationId: 'forbidden-woods',
            steps: [
                {
                    id: 'boomerang',
                    title: 'Find the Boomerang',
                    text: 'Glide from the haven’s high ledge to the woods. A winged Mothula guards the Boomerang: knock it down with a gust from the leaf and finish it. Aimed, the Boomerang marks as many as five targets for one throw.',
                    done: held('boomerang'),
                },
                {
                    id: 'kalle_demos',
                    revealWhen: MET.kalleDemos,
                    title: 'Defeat Kalle Demos',
                    text: 'With the Boomerang, cut the thin vines that hold the plant up. When it falls and opens, slash its core before it shuts. Makar, the lost Korok, is freed.',
                    done: BOSS_BEATEN.kalleDemos,
                },
                {
                    id: 'farores_pearl',
                    revealWhen: FARORES_PEARL_TOLD,
                    title: 'Take Farore’s Pearl',
                    text: 'When Makar is safe, the warp takes you back to the Great Deku Tree, and he hands you the second pearl.',
                    done: held('farores-pearl'),
                },
            ],
        },
        {
            id: 'bombs',
            title: 'Bombs from the pirates',
            locationId: 'windfall-island',
            steps: [
                {
                    id: 'greatfish_isle',
                    revealWhen: NAYRUS_PEARL_TOLD,
                    title: 'Sail to Greatfish Isle',
                    text: 'The spirit who keeps the third pearl lives on Greatfish Isle. Sail right up to the island and see what is there. The pirates put in at Windfall only after you have been.',
                    done: either(event('greatfishReached'), event('passwordHeard'), held('bombs')),
                },
                {
                    id: 'password',
                    title: 'Overhear the pirates',
                    text: 'The pirates are in Windfall’s bomb shop. Crawl into the gap behind it and listen from above until they say their ship’s password.',
                    done: either(event('passwordHeard'), held('bombs')),
                },
                {
                    id: 'bombs',
                    title: 'Get the pirates’ bombs',
                    text: 'Their ship is moored at Windfall. Give the password at the door, then cross Niko’s rope room again against a clock. The chest holds bombs, and your boat can fire them as cannon shot.',
                    shows: [{ item: 'bombs' }],
                    done: held('bombs'),
                },
            ],
        },
        {
            id: 'jabun',
            title: 'Jabun',
            locationId: 'outset-island',
            steps: [
                {
                    id: 'nayrus_pearl',
                    revealWhen: NAYRUS_PEARL_TOLD,
                    title: 'Take Nayru’s Pearl',
                    text: 'Greatfish Isle lies wrecked and the water spirit has fled. He hides in a cave behind Outset: a whirlpool pulls your boat before a stone gate, which you blast apart with bombs from the boat. Then go in and meet him.',
                    done: held('nayrus-pearl'),
                },
            ],
        },
        {
            id: 'tower_of_the_gods',
            revealWhen: ALL_PEARLS,
            title: 'The Tower of the Gods',
            locationId: 'tower-of-the-gods',
            steps: [
                {
                    id: 'place_dins_pearl',
                    revealWhen: DINS_PEARL_TOLD,
                    title: 'Set Din’s Pearl',
                    text: 'Sail to Northern Triangle Island and put Din’s Pearl in the statue’s hands. The three pearls go in any order.',
                    done: pearlSet('dinsPearlSet'),
                },
                {
                    id: 'place_farores_pearl',
                    revealWhen: FARORES_PEARL_TOLD,
                    title: 'Set Farore’s Pearl',
                    text: 'Eastern Triangle Island’s statue takes Farore’s Pearl.',
                    done: pearlSet('faroresPearlSet'),
                },
                {
                    id: 'place_nayrus_pearl',
                    revealWhen: NAYRUS_PEARL_TOLD,
                    title: 'Set Nayru’s Pearl',
                    text: 'Southern Triangle Island’s statue takes Nayru’s Pearl. When all three are set, a tower climbs out of the sea between the islands.',
                    done: pearlSet('nayrusPearlSet'),
                },
                {
                    id: 'command_melody',
                    title: 'Learn the Command Melody',
                    text: 'Guide the first stone servant to the main chamber. A tablet rises beside the altar and teaches a song that lets you steer statues and other beings.',
                    done: held('command-melody'),
                },
                {
                    id: 'bow',
                    title: 'Find the Hero’s Bow',
                    text: 'A Darknut guards it in a room on an upper floor. Beat it and the chest is yours. Arrows hit eye switches and far-off targets.',
                    done: held('bow'),
                },
                {
                    id: 'gohdan',
                    revealWhen: MET.gohdan,
                    title: 'Defeat Gohdan',
                    text: 'Shoot the eyes in its hands, then the eyes in its face. When the head drops, throw bombs into its mouth.',
                    done: BOSS_BEATEN.gohdan,
                },
            ],
        },
        {
            id: 'hyrule',
            revealWhen: ALL_PEARLS,
            title: 'The bell’s portal',
            locationId: 'hyrule-castle',
            steps: [
                {
                    id: 'master_sword',
                    title: 'Draw the Master Sword',
                    text: 'Once the tower’s last fight is won, take the warp out and climb the ladder to the bell at the top. Swing on it with the Grappling Hook: a portal of light opens at the foot of the tower. Sail into it, down to a castle frozen in time. Push the three triangular blocks into a Triforce shape and a passage under the hero’s statue opens. Pull the sword from its pedestal below.',
                    needs: ['grappling-hook'],
                    done: held('master-sword'),
                },
            ],
        },
        {
            id: 'forsaken_fortress_2',
            title: 'Back to the Forsaken Fortress',
            locationId: 'forsaken-fortress-sector',
            steps: [
                {
                    id: 'castle_way_out',
                    title: 'Get back to the sea',
                    text: 'Still where you drew the sword? The way out stays barred until you have beaten every guard, upstairs too. Then go out by the front door, board your boat and sail into the light you came in by.',
                    done: either(event('castleLeft'), held('skull-hammer')),
                },
                {
                    id: 'skull_hammer',
                    title: 'Take the Skull Hammer',
                    text: 'At the fortress, blast the wooden gate with your boat’s bombs. In the courtyard, send Phantom Ganon’s magic back at him until he’s hurt, then slash. The hammer is in the chest that appears; use it on stakes and barricades.',
                    done: held('skull-hammer'),
                },
                {
                    id: 'helmaroc',
                    revealWhen: MET.helmarocKing,
                    title: 'Defeat the Helmaroc King',
                    text: 'Run up the tower as the path breaks behind you. At the top, hit the bird’s mask with the hammer until it cracks, then cut at its head.',
                    done: BOSS_BEATEN.helmarocKing,
                },
                {
                    id: 'fortress_top',
                    revealWhen: BOSS_BEATEN.helmarocKing,
                    title: 'Climb to the last door',
                    text: 'The captives are free, but someone is still up there. The door is at the very top of the tower, higher than where the bird fell. What happens behind it takes you back under the sea.',
                    done: SEEN_WITH_TETRA,
                },
                {
                    id: 'sword_chamber',
                    revealWhen: BOSS_BEATEN.helmarocKing,
                    title: 'Go down to the sword’s chamber',
                    text: 'You are in the sunken castle with Tetra. Go in by the front door and down to the chamber where you drew the sword: someone is waiting for you both. Your boat won’t take you aboard until you have been.',
                    done: PAST_THE_CHAMBER,
                },
                {
                    id: 'castle_left_again',
                    revealWhen: BOSS_BEATEN.helmarocKing,
                    title: 'Sail back up to the sea',
                    text: 'Your boat takes you aboard again. Go out by the front door, board it and sail into the light you came in by.',
                    /* last of its chapter, so the bird's fall counts: one of the temples can't be won before it */
                    done: { all: [BOSS_BEATEN.helmarocKing, either(event('seaWithZeldaAwake'), TEMPLE_WON)] },
                },
            ],
        },
        {
            id: 'fire_and_ice',
            title: 'Fire and ice',
            locationId: 'mother-and-child-isles',
            steps: [
                {
                    id: 'ballad_of_gales',
                    revealWhen: BOW_HELD,
                    title: 'Learn the Ballad of Gales',
                    text: 'Cyclos, a wind god, hides in a big tornado at sea. As its pull drags your boat toward it, aim high and shoot him before you’re sucked in; beaten, he teaches a song that warps you to places across the sea.',
                    done: held('ballad-of-gales'),
                },
                {
                    id: 'fire_and_ice_arrows',
                    title: 'Get fire and ice for your bow',
                    text: 'Play the Ballad of Gales and pick the Mother and Child Isles. You land inside the rock, where the queen gives your bow fire and ice arrows.',
                    done: FIRE_AND_ICE_HELD,
                },
            ],
        },
        {
            id: 'earth_temple',
            revealWhen: MASTER_SWORD_HELD,
            title: 'The Earth Temple',
            locationId: 'earth-temple',
            steps: [
                {
                    id: 'power_bracelets',
                    title: 'Freeze Fire Mountain',
                    text: 'Shoot an ice arrow at the lava flowing from Fire Mountain, then climb to the crater and drop in. You have a few minutes: clear the bats and Magtails, and the chest holds the Power Bracelets.',
                    done: held('power-bracelets'),
                },
                {
                    id: 'earth_gods_lyric',
                    title: 'Learn the Earth God’s Lyric',
                    text: 'Use the bracelets to lift and smash the stone head on Headstone Island, then conduct the tune on the seal in the cave.',
                    done: held('earth-gods-lyric'),
                },
                {
                    id: 'medli',
                    title: 'Play it at Dragon Roost',
                    text: 'Warp to Dragon Roost, find Medli on a high cliff behind the village and conduct the song for her. She comes with you to the temple.',
                    done: either(event('lyricPlayed'), held('mirror-shield'), BOSS_BEATEN.jalhalla),
                },
                {
                    id: 'mirror_shield',
                    title: 'Win the Mirror Shield',
                    text: 'Three Stalfos guard it: smash their skulls so they can’t reform, then open the chest up the stairs. Light from the shield or from Medli’s harp, which you steer with the Command Melody, opens sun-marked doors and breaks statues.',
                    done: held('mirror-shield'),
                },
                {
                    id: 'jalhalla',
                    revealWhen: MET.jalhalla,
                    title: 'Defeat Jalhalla',
                    text: 'Bounce light at the huge Poe until it goes solid. Lift it and hurl it into a spiked pillar, then cut down the small Poes it splits into.',
                    done: BOSS_BEATEN.jalhalla,
                },
            ],
        },
        {
            id: 'wind_temple',
            revealWhen: MASTER_SWORD_HELD,
            title: 'The Wind Temple',
            locationId: 'wind-temple',
            steps: [
                {
                    id: 'iron_boots',
                    title: 'Thaw Ice Ring Isle',
                    text: 'Loose a fire arrow at the island west of Forest Haven to warm it for a short while, then cross the ice to the cave. The chest holds the Iron Boots, which keep strong wind from blowing you over.',
                    done: held('iron-boots'),
                },
                {
                    id: 'wind_gods_aria',
                    title: 'Learn the Wind God’s Aria',
                    text: 'On Gale Isle, wear the Iron Boots to walk against the gale and smash the stone head blowing it with the hammer. Conduct the tune on the seal in the cave.',
                    done: held('wind-gods-aria'),
                },
                {
                    id: 'makar',
                    title: 'Play it at Forest Haven',
                    text: 'Warp to Forest Haven, swing into the cave behind the waterfall and conduct the song for Makar. He comes with you to the temple.',
                    done: either(event('ariaPlayed'), held('hookshot'), BOSS_BEATEN.molgera),
                },
                {
                    id: 'hookshot',
                    title: 'Find the Hookshot',
                    text: 'A Wizzrobe guards it in a locked room: shoot it with arrows and a chest appears. The hook pulls you to targets, and with the boots on it yanks heavy stones off walls.',
                    done: held('hookshot'),
                },
                {
                    id: 'molgera',
                    revealWhen: MET.molgera,
                    title: 'Defeat Molgera',
                    text: 'Hookshot its tongue when it rises from the sand and slash as you are pulled in. Pull its small followers out of the sand the same way. With both temples done, your sword gets its full power back.',
                    done: BOSS_BEATEN.molgera,
                },
            ],
        },
        {
            id: 'triforce',
            revealWhen: TRIFORCE_QUEST_STARTED,
            title: 'The Triforce of Courage',
            locationId: 'tingle-island',
            steps: [
                {
                    id: 'bigger_wallet',
                    title: 'Get a bigger wallet',
                    text: 'Tingle charges 398 Rupees to read a chart, more than the smallest wallet holds. Great Fairies on Outset Island and Northern Fairy Island each enlarge it.',
                    done: either({ counter: 'walletCapacity', gte: 1000 }, { counter: 'chartsDeciphered', gte: TRIFORCE_CHART_COUNT }, ALL_SHARDS),
                },
                ...SHARDS.flatMap(s => [...(ERRAND_FIRST.get(s.no) ?? []), chartStep(s)]),
                {
                    id: 'free_tingle',
                    title: 'Let Tingle out of jail',
                    text: 'Tingle reads the charts, but he is locked up on Windfall Island until you let him out. Go in by the door in the wall at the northwest of the town, break the jars and step on the switch they hide.',
                    done: either(event('tingleFreed'), held('tingle-tuner'), { counter: 'chartsDeciphered', gte: 1 }, ALL_SHARDS),
                },
                {
                    id: 'charts',
                    title: 'Have Tingle read the charts',
                    text: `${DECIPHER} It is 398 Rupees each. A deciphered chart marks where its shard lies on the sea floor.`,
                    done: either({ counter: 'chartsDeciphered', gte: TRIFORCE_CHART_COUNT }, ALL_SHARDS),
                },
                ...SHARDS.map(shardStep),
                {
                    id: 'castle_basement',
                    revealWhen: ALL_SHARDS,
                    title: 'Return to the sunken castle',
                    text: 'With the shards whole, go back down to the sunken castle through the Tower of the Gods’ portal, then down to the chamber where you drew the sword. Two tough Darknuts attack there, and the barrier outside holds until both are beaten.',
                    done: either(event('basementWon'), event('barrierCut'), LIGHT_ARROWS_HELD),
                },
                {
                    id: 'return_to_hyrule',
                    revealWhen: ALL_SHARDS,
                    title: 'Cut through the barrier',
                    text: 'The way to the last tower is behind the castle, across a red barrier. The Master Sword cuts it now; then cross to the tower.',
                    /* last of the hunt, so the hunt is behind only with every shard raised */
                    done: { all: [ALL_SHARDS, either(event('barrierCut'), LIGHT_ARROWS_HELD)] },
                },
            ],
        },
        {
            id: 'ganons_tower',
            revealWhen: ALL_SHARDS,
            title: 'The last tower',
            locationId: 'ganons-tower-entrance',
            steps: [
                {
                    id: 'gohma_again',
                    revealWhen: MET.gohma,
                    title: 'Beat Gohma again',
                    text: 'Four paths lead to old bosses, in any order, and you have only limited gear in each. For Gohma, swing on the dragon’s tail with the Grappling Hook again.',
                    done: either(event('gohmaAgain'), LIGHT_ARROWS_HELD),
                },
                {
                    id: 'kalle_demos_again',
                    revealWhen: MET.kalleDemos,
                    title: 'Beat Kalle Demos again',
                    text: 'The Boomerang cuts its vines, as before.',
                    done: either(event('kalleDemosAgain'), LIGHT_ARROWS_HELD),
                },
                {
                    id: 'jalhalla_again',
                    revealWhen: MET.jalhalla,
                    title: 'Beat Jalhalla again',
                    text: 'Turn the light on him with the Mirror Shield, then throw him at the spiked pillars.',
                    done: either(event('jalhallaAgain'), LIGHT_ARROWS_HELD),
                },
                {
                    id: 'molgera_again',
                    revealWhen: MET.molgera,
                    title: 'Beat Molgera again',
                    text: 'Pull its tongue in with the Hookshot. With all four beaten, the way on opens.',
                    done: either(event('molgeraAgain'), LIGHT_ARROWS_HELD),
                },
                {
                    id: 'light_arrows',
                    title: 'Win the Light Arrows',
                    text: 'Drop into the darkness below the chandelier room to start a run of duels with Phantom Ganon. After each, take the door his dropped sword’s handle points to. A chest with the Light Arrows appears.',
                    done: held('light-arrows'),
                },
                {
                    id: 'puppet_ganon',
                    revealWhen: MET.puppetGanon,
                    title: 'Defeat Puppet Ganon',
                    text: 'In each of its three forms, aim a Light Arrow at the glowing orb at the end of its tail. The Boomerang cuts the strings of the first form.',
                    done: LAST_FIGHT_REACHED,
                },
                {
                    id: 'ganondorf',
                    revealWhen: MET.ganondorf,
                    title: 'Defeat Ganondorf',
                    text: 'Your ally fires Light Arrows that stun him; strike while he reels. Later, when he starts dodging, hold up the Mirror Shield so the arrow bounces into him, then finish the fight.',
                    done: LAST_FIGHT_WON,
                },
            ],
        },
    ],
};

/** A step with the place and the pin its row in step-spots.ts gives it (TWW-70), or its place alone (TWW-85). */
function withPin(step: WalkthroughStep): WalkthroughStep {
    const unmarked = UNMARKED_STEPS.get(step.id);
    if (unmarked !== undefined) return { ...step, locationId: placeId(unmarked) };
    return { ...step, locationId: placeId(getStepSpot(step.id).place), pinId: stepPinId(step.id) };
}

export const walkthrough: Walkthrough = { chapters: story.chapters.map(c => ({ ...c, steps: c.steps.map(withPin) })) };
