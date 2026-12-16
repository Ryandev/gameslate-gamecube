import type { Walkthrough } from '@gameslate/sdk';
import {
    ALL_PEARLS,
    ALL_SHARDS,
    BATON_HELD,
    BOSS_BEATEN,
    BOW_HELD,
    DINS_PEARL_TOLD,
    FARORES_PEARL_TOLD,
    FIRE_AND_ICE_HELD,
    MASTER_SWORD_HELD,
    MET,
    NAYRUS_PEARL_TOLD,
    SHIELD_HELD,
    SAGES_DONE,
    SWORD_HELD,
    TRIFORCE_QUEST_STARTED,
} from './conditions.js';

/*
 * The story in chapters: enough to get unstuck, not a full route. Our own words, cut from the
 * master in the git-ignored private/wind-waker/master.md and checked with `gameslate-plugin
 * overlap`. A step ticks from an item, a song, a pearl, a count or a boss bit the save holds; a
 * boss the save keeps no mark of (Puppet Ganon, Ganondorf) has no `done`, so it reads not tracked
 * and the next-step card passes over it. Chapter places are TWW_PLACES ids (guide.test.ts).
 * A chapter or step ahead whose title would name what the player hasn't met (a boss, a pearl, a
 * song, the tower's sword) carries the same `revealWhen` as the thing it names (TWW-49).
 */
export const walkthrough: Walkthrough = {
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
                    done: { has: 'telescope' },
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
                    title: 'Take Tetra’s charm',
                    text: 'Tetra fires you into the fortress and slips a charm into your pocket. It lets her talk to you from far away.',
                    done: { has: 'pirates-charm' },
                },
                {
                    id: 'sneak_in',
                    title: 'Sneak to the top',
                    text: 'You land without your sword, so hide under barrels and keep still while guards and searchlights look your way. If you’re caught, you wake in a cell: climb to the shelf, move the pot and crawl out. Work upward until you reach your sword; you’re whisked away before you can free the captives.',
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
                    done: { has: 'sail' },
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
                    done: { has: 'wind-waker' },
                },
                {
                    id: 'winds_requiem',
                    revealWhen: BATON_HELD,
                    title: 'Learn the Wind’s Requiem',
                    text: 'Swim out from the shore to the small island with stone slabs and conduct the tune carved on one of them. The song turns the wind to any direction you choose.',
                    done: { has: 'winds-requiem' },
                },
                {
                    id: 'delivery_bag',
                    title: 'Meet the Rito',
                    text: 'In the village, the postman Quill gives you a bag for letters and Medli hands you a letter for Prince Komali. Deliver it, then toss Medli up to her ledge once the wind favours it, and follow her to the cave.',
                    done: { has: 'delivery-bag' },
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
                    done: { has: 'grappling-hook' },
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
                    done: { has: 'dins-pearl' },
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
                    done: { has: 'deku-leaf' },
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
                    done: { has: 'boomerang' },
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
                    text: 'When Makar is safe, the warp returns you to the Great Deku Tree, who hands you the second pearl.',
                    done: { has: 'farores-pearl' },
                },
            ],
        },
        {
            id: 'bombs',
            title: 'Bombs from the pirates',
            locationId: 'windfall-island',
            steps: [
                {
                    id: 'bombs',
                    title: 'Get the pirates’ bombs',
                    text: 'The pirates are moored at Windfall. Crawl into the gap behind the bomb shop to overhear their password, then enter their ship and cross Niko’s rope room again against a clock. The chest holds bombs, and your boat can fire them as cannon shot.',
                    done: { has: 'bombs' },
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
                    done: { has: 'nayrus-pearl' },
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
                    id: 'pearls_placed',
                    title: 'Raise the tower',
                    text: 'Sail to the three Triangle Islands and put each pearl in its statue’s hands: Din’s on the northern island, Farore’s on the eastern and Nayru’s on the southern. When all three are set, a tower climbs out of the sea.',
                    /* the save keeps the pearls once they're set: holding all three doesn't say the tower rose */
                },
                {
                    id: 'command_melody',
                    title: 'Learn the Command Melody',
                    text: 'Guide the first stone servant to the main chamber. A tablet rises beside the altar and teaches a song that lets you steer statues and other beings.',
                    done: { has: 'command-melody' },
                },
                {
                    id: 'bow',
                    title: 'Find the Hero’s Bow',
                    text: 'A Darknut guards it in a room on an upper floor. Beat it and the chest is yours. Arrows hit eye switches and far-off targets.',
                    done: { has: 'bow' },
                },
                {
                    id: 'gohdan',
                    revealWhen: MET.gohdan,
                    title: 'Defeat Gohdan',
                    text: 'Shoot the eyes in its hands, then the eyes in its face. When the head drops, throw bombs into its mouth. After the fight, climb to the top and swing on the bell with your hook.',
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
                    text: 'The bell opens a portal down to a castle frozen in time. Push the three triangular blocks into a Triforce shape and a passage under the hero’s statue opens. Pull the sword from its pedestal below, then beat the castle’s guards, who start moving again.',
                    done: { has: 'master-sword' },
                },
            ],
        },
        {
            id: 'forsaken_fortress_2',
            title: 'Back to the Forsaken Fortress',
            locationId: 'forsaken-fortress-sector',
            steps: [
                {
                    id: 'skull_hammer',
                    title: 'Take the Skull Hammer',
                    text: 'Blast the wooden gate with your boat’s bombs. In the courtyard, send Phantom Ganon’s magic back at him until he’s hurt, then slash. The hammer is in the chest that appears; use it on stakes and barricades.',
                    done: { has: 'skull-hammer' },
                },
                {
                    id: 'helmaroc',
                    revealWhen: MET.helmarocKing,
                    title: 'Defeat the Helmaroc King',
                    text: 'Run up the tower as the path breaks behind you. At the top, hit the bird’s mask with the hammer until it cracks, then cut at its head.',
                    done: BOSS_BEATEN.helmarocKing,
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
                    done: { has: 'ballad-of-gales' },
                },
                {
                    id: 'fire_and_ice_arrows',
                    title: 'Meet the Fairy Queen',
                    text: 'Conduct the Ballad of Gales and choose the Mother and Child Isles. You land inside the rock, where the queen gives your bow fire and ice arrows.',
                    done: FIRE_AND_ICE_HELD,
                },
                {
                    id: 'power_bracelets',
                    title: 'Freeze Fire Mountain',
                    text: 'Shoot an ice arrow at the lava flowing from Fire Mountain, then climb to the crater and drop in. You have a few minutes: clear the bats and Magtails, and the chest holds the Power Bracelets.',
                    done: { has: 'power-bracelets' },
                    locationId: 'fire-mountain',
                },
                {
                    id: 'iron_boots',
                    title: 'Thaw Ice Ring Isle',
                    text: 'Loose a fire arrow at the island west of Forest Haven to warm it for a short while, then cross the ice to the cave. The chest holds the Iron Boots, which keep strong wind from blowing you over.',
                    done: { has: 'iron-boots' },
                    locationId: 'ice-ring-isle',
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
                    id: 'earth_gods_lyric',
                    title: 'Learn the Earth God’s Lyric',
                    text: 'Use the bracelets to lift and smash the stone head on Headstone Island, then conduct the tune on the seal in the cave. Next, warp to Dragon Roost, find Medli on a high cliff behind the village and conduct the song for her.',
                    done: { has: 'earth-gods-lyric' },
                    locationId: 'headstone-island',
                },
                {
                    id: 'mirror_shield',
                    title: 'Win the Mirror Shield',
                    text: 'Three Stalfos guard it: smash their skulls so they can’t reform, then open the chest up the stairs. Light from the shield or from Medli’s harp, which you steer with the Command Melody, opens sun-marked doors and breaks statues.',
                    done: { has: 'mirror-shield' },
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
                    id: 'wind_gods_aria',
                    title: 'Learn the Wind God’s Aria',
                    text: 'On Gale Isle, wear the Iron Boots to walk against the gale and smash the stone head blowing it with the hammer. Conduct the tune on the seal in the cave. Then warp to Forest Haven, swing into the waterfall and play it for Makar.',
                    done: { has: 'wind-gods-aria' },
                    locationId: 'gale-isle',
                },
                {
                    id: 'hookshot',
                    title: 'Find the Hookshot',
                    text: 'A Wizzrobe guards it in a locked room: shoot it with arrows and a chest appears. The hook pulls you to targets, and with the boots on it yanks heavy stones off walls.',
                    done: { has: 'hookshot' },
                },
                {
                    id: 'molgera',
                    revealWhen: MET.molgera,
                    title: 'Defeat Molgera',
                    text: 'Hookshot its tongue when it rises from the sand and slash as you are pulled in. Pull its small followers out of the sand the same way.',
                    done: BOSS_BEATEN.molgera,
                },
                {
                    id: 'sword_woken',
                    title: 'Wake the sword',
                    text: 'Clear both temples. With both done, the sword gets its full power back.',
                    done: SAGES_DONE,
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
                    done: { counter: 'walletCapacity', gte: 1000 },
                },
                {
                    id: 'charts',
                    title: 'Have Tingle read the charts',
                    text: 'Eight Triforce Charts lie around the sea; Ref’s Secrets lists where. Pay Tingle on Tingle Island to decipher each one.',
                },
                {
                    id: 'shards',
                    title: 'Salvage the eight shards',
                    text: 'Each deciphered chart marks where a shard lies on the sea floor. Sail there and lift it with the boat’s crane, the Grappling Hook. All eight make the Triforce of Courage.',
                    done: ALL_SHARDS,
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
                    id: 'return_to_hyrule',
                    title: 'Return to the sunken castle',
                    text: 'With the shards whole, go back down to the sunken castle. Two tough Darknuts attack in the basement. Then cut through the red barrier outside with the Master Sword and cross to the tower.',
                },
                {
                    id: 'rematches',
                    title: 'Face the old bosses again',
                    text: 'Four paths lead to Gohma, Kalle Demos, Jalhalla and Molgera again, and you have only limited gear in each. Beat all four to open the way on.',
                },
                {
                    id: 'light_arrows',
                    title: 'Win the Light Arrows',
                    text: 'Drop into the darkness below the chandelier room to start a run of duels with Phantom Ganon. After each, take the door his dropped sword’s handle points to. A chest with the Light Arrows appears.',
                    done: { has: 'light-arrows' },
                },
                {
                    id: 'puppet_ganon',
                    revealWhen: MET.puppetGanon,
                    title: 'Defeat Puppet Ganon',
                    text: 'In each of its three forms, aim a Light Arrow at the glowing orb at the end of its tail. The Boomerang cuts the strings of the first form.',
                },
                {
                    id: 'ganondorf',
                    revealWhen: MET.ganondorf,
                    title: 'Defeat Ganondorf',
                    text: 'Your ally fires Light Arrows that stun him; strike while he reels. Later, when he starts dodging, hold up the Mirror Shield so the arrow bounces into him, then finish the fight.',
                },
            ],
        },
    ],
};
