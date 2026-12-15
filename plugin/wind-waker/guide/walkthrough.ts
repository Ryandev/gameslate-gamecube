import type { Walkthrough } from '@gameslate/sdk';
import {
    ALL_PEARLS,
    ALL_SHARDS,
    FIRE_AND_ICE_HELD,
    SHIELD_HELD,
    SWORD_FULL_POWER,
    SWORD_HALF_POWER_OR_MORE,
    SWORD_HELD,
    has,
} from './conditions.js';

/*
 * The story in chapters: enough to get unstuck, not a full route. Our own words, cut from the
 * master in the git-ignored private/wind-waker/master.md and checked with `gameslate-plugin
 * overlap`. A step ticks from an item, a song, a pearl or a count the save holds; a boss the
 * save keeps no mark of has no `done`, so it reads not tracked and the next-step card passes
 * over it. Chapter places are TWW_PLACES ids (guide.test.ts).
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
                    text: 'Your sister waits on the lookout by your house with a birthday present. Talk to her and it’s yours.',
                    done: has('telescope'),
                },
                {
                    id: 'sword',
                    title: 'Train with Orca',
                    text: 'Orca’s house is the tall one by the beach. Once the giant bird drops a girl into the woods on the hill, he hands you the sword for good.',
                    done: SWORD_HELD,
                },
                {
                    id: 'fairy_woods',
                    title: 'Find the girl in the woods',
                    text: 'Cross the bridge to the top of the island and cut through the woods, clearing the Bokoblins as you go.',
                },
                {
                    id: 'shield',
                    title: 'Take Grandma’s shield',
                    text: 'Before you sail with the pirates, go home: Grandma gives you the family shield.',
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
                    text: 'Aboard the pirate ship, Tetra gives you a stone that lets her talk to you from afar.',
                    done: has('pirates-charm'),
                },
                {
                    id: 'sneak_in',
                    title: 'Sneak to the top',
                    text: 'Your sword is lost on landing. Hide under barrels to slip past the lights, and climb to the room at the top where the girls are held. The bird carries you off before you can free them.',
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
                    text: 'A talking red boat brings you to Windfall. Zunari sells his sail for 80 rupees at his stall; cut grass and break pots to raise it.',
                    done: has('sail'),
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
                    text: 'On the way to Dragon Roost the King of Red Lions stops and gives you a conductor’s baton.',
                    done: has('wind-waker'),
                },
                {
                    id: 'winds_requiem',
                    title: 'Learn the Wind’s Requiem',
                    text: 'Climb the island to the shrine on its back side and read the stone there. Conduct it whenever the wind blows the wrong way.',
                    done: has('winds-requiem'),
                },
                {
                    id: 'delivery_bag',
                    title: 'Meet the Rito',
                    text: 'Inside the aerie the postman gives you a bag for letters. Take the chief’s letter to Prince Komali, then help Medli reach the dragon’s cave.',
                    done: has('delivery-bag'),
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
                    text: 'Medli is caught in a room deep inside, guarded by Moblins. Beat them and she gives you the hook: swing from the posts to cross the lava.',
                    done: has('grappling-hook'),
                },
                {
                    id: 'gohma',
                    title: 'Defeat Gohma',
                    text: 'Hook the dragon’s tail on the ceiling and pull: rocks fall on Gohma and crack its armour. When the shell breaks, hook its eye and strike.',
                },
                {
                    id: 'dins_pearl',
                    title: 'Take Din’s Pearl',
                    text: 'Back in the aerie, Komali gives you the pearl his grandmother left him.',
                    done: has('dins-pearl'),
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
                    text: 'Inside the great tree, bounce up from the flower pads to a high ledge. The leaf floats you on the wind and lets you blow things away; it uses magic.',
                    done: has('deku-leaf'),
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
                    text: 'Glide from the haven’s ledge to the woods. Mothula, a giant moth, guards it. One throw can pick out as many as five targets.',
                    done: has('boomerang'),
                },
                {
                    id: 'kalle_demos',
                    title: 'Defeat Kalle Demos',
                    text: 'Throw the Boomerang at the vines that hold the plant up until it falls and opens, then cut at the core inside. Makar, the lost Korok, is freed.',
                },
                {
                    id: 'farores_pearl',
                    title: 'Take Farore’s Pearl',
                    text: 'Go back to the Great Deku Tree once the ceremony ends; he hands you the pearl.',
                    done: has('farores-pearl'),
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
                    text: 'Tetra’s ship moors at Windfall at night. Beat Niko’s rope challenge in the hold a second time and the chest holds bombs; your boat can lob them too.',
                    done: has('bombs'),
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
                    title: 'Take Nayru’s Pearl',
                    text: 'Greatfish Isle lies in ruins and the water spirit is gone. He hides in a cave at the back of Outset; blow open the boulder from your boat, then go in to meet him.',
                    done: has('nayrus-pearl'),
                },
            ],
        },
        {
            id: 'tower_of_the_gods',
            title: 'The Tower of the Gods',
            locationId: 'tower-of-the-gods',
            steps: [
                {
                    id: 'pearls_placed',
                    title: 'Raise the tower',
                    text: 'Sail to the three Triangle Islands that ring the middle of the sea and set each pearl on its statue: Din’s goes north, Farore’s east and Nayru’s south. The tower rises from the waves.',
                    done: ALL_PEARLS,
                },
                {
                    id: 'command_melody',
                    title: 'Learn the Command Melody',
                    text: 'Take the stone figures back to their places and a tablet appears with a song that lets you control others.',
                    done: has('command-melody'),
                },
                {
                    id: 'bow',
                    title: 'Find the Hero’s Bow',
                    text: 'It waits past the Darknut on an upper floor. Use it on eye switches and on the boss.',
                    done: has('bow'),
                },
                {
                    id: 'gohdan',
                    title: 'Defeat Gohdan',
                    text: 'Arrows to its eyes and hands, then a bomb into its mouth. When it falls, climb up and ring the tower’s bell.',
                },
            ],
        },
        {
            id: 'hyrule',
            title: 'Hyrule beneath the sea',
            locationId: 'hyrule-castle',
            steps: [
                {
                    id: 'master_sword',
                    title: 'Draw the Master Sword',
                    text: 'The bell opens a way down to a castle frozen in time. Solve the puzzle on the ground floor to open the stairs to the basement, then pull the sword from its pedestal; the castle starts moving again.',
                    done: has('master-sword'),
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
                    text: 'The fortress is open now. Phantom Ganon waits inside; when he falls, the hammer is in a chest beyond him. Pound the stakes in your way.',
                    done: has('skull-hammer'),
                },
                {
                    id: 'helmaroc',
                    title: 'Defeat the Helmaroc King',
                    text: 'Climb the tower. Smash the bird’s mask with the hammer, then cut at its head.',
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
                    title: 'Learn the Ballad of Gales',
                    text: 'Cyclos, a frog-like god, spins whirlwinds at sea. Shoot him with an arrow while you can see him and he teaches you a song to warp across the sea.',
                    done: has('ballad-of-gales'),
                },
                {
                    id: 'fire_and_ice_arrows',
                    title: 'Meet the Fairy Queen',
                    text: 'Play the Ballad of Gales and pick the Mother and Child Isles: you land inside the rock, where the queen gives your arrows fire and ice.',
                    done: FIRE_AND_ICE_HELD,
                },
                {
                    id: 'power_bracelets',
                    title: 'Freeze Fire Mountain',
                    text: 'Shoot an ice arrow into the lava pouring off Fire Mountain, then climb in before it thaws. Beat the Magtails inside in time for the Power Bracelets.',
                    done: has('power-bracelets'),
                    locationId: 'fire-mountain',
                },
                {
                    id: 'iron_boots',
                    title: 'Thaw Ice Ring Isle',
                    text: 'A fire arrow melts the ice that seals Ice Ring Isle. The Iron Boots are in the cave; they keep the wind from blowing you away.',
                    done: has('iron-boots'),
                    locationId: 'ice-ring-isle',
                },
            ],
        },
        {
            id: 'earth_temple',
            title: 'The Earth Temple',
            locationId: 'earth-temple',
            steps: [
                {
                    id: 'earth_gods_lyric',
                    title: 'Learn the Earth God’s Lyric',
                    text: 'Lift the stone head on Headstone Island with the bracelets and read the tablet inside. Then play the song for Medli on Dragon Roost.',
                    done: has('earth-gods-lyric'),
                    locationId: 'headstone-island',
                },
                {
                    id: 'mirror_shield',
                    title: 'Win the Mirror Shield',
                    text: 'Three Stalfos guard it. Bounce light from it, or from Medli’s harp under the Command Melody, onto the sun panels and statues.',
                    done: has('mirror-shield'),
                },
                {
                    id: 'jalhalla',
                    title: 'Defeat Jalhalla',
                    text: 'Light from the shield makes the ghost solid. Throw it into the spikes, then cut the small Poes it splits into.',
                },
            ],
        },
        {
            id: 'wind_temple',
            title: 'The Wind Temple',
            locationId: 'wind-temple',
            steps: [
                {
                    id: 'wind_gods_aria',
                    title: 'Learn the Wind God’s Aria',
                    text: 'Wear the Iron Boots against the gale on Gale Isle and read the tablet in its cave. Then play the song for Makar in Forest Haven.',
                    done: has('wind-gods-aria'),
                    locationId: 'gale-isle',
                },
                {
                    id: 'hookshot',
                    title: 'Find the Hookshot',
                    text: 'The Wizzrobe’s room holds it. Pull yourself to targets, and pull statues down with the boots on.',
                    done: has('hookshot'),
                },
                {
                    id: 'molgera',
                    title: 'Defeat Molgera',
                    text: 'Hookshot its tongue when it rears out of the sand, and strike it as you are pulled in.',
                },
                {
                    id: 'sword_woken',
                    title: 'Wake the Master Sword',
                    text: 'Once both sages play their songs, the blade’s full power returns.',
                    done: SWORD_FULL_POWER,
                },
            ],
        },
        {
            id: 'triforce',
            title: 'The Triforce of Courage',
            locationId: 'tingle-island',
            steps: [
                {
                    id: 'one_sage',
                    title: 'Wake the first sage',
                    text: 'Either temple first; the sword is half woken after one.',
                    done: SWORD_HALF_POWER_OR_MORE,
                },
                {
                    id: 'bigger_wallet',
                    title: 'Get a bigger wallet',
                    text: 'Each chart costs 398 rupees to read. Great Fairies on Outset Island and Northern Fairy Island grow your wallet.',
                    done: { counter: 'walletCapacity', gte: 1000 },
                },
                {
                    id: 'charts',
                    title: 'Have Tingle read the charts',
                    text: 'Eight Triforce Charts lie around the sea; Ref’s Secrets lists where. Tingle on Tingle Island deciphers each one.',
                },
                {
                    id: 'shards',
                    title: 'Salvage the eight shards',
                    text: 'Sail to the spot each chart marks and pull the shard up with the Grappling Hook. All eight make the Triforce of Courage.',
                    done: ALL_SHARDS,
                },
            ],
        },
        {
            id: 'ganons_tower',
            title: 'Ganon’s Tower',
            locationId: 'ganons-tower-entrance',
            steps: [
                {
                    id: 'return_to_hyrule',
                    title: 'Return to Hyrule',
                    text: 'With the shards whole, go back down to the castle. Cut through the barrier and cross to the tower.',
                },
                {
                    id: 'rematches',
                    title: 'Face the old bosses again',
                    text: 'Four paths, each to a boss you have beaten before. Clear all four to open the way on.',
                },
                {
                    id: 'light_arrows',
                    title: 'Win the Light Arrows',
                    text: 'Find your way through the maze of doors and beat Phantom Ganon once more. The Light Arrows wait beyond him.',
                    done: has('light-arrows'),
                },
                {
                    id: 'puppet_ganon',
                    title: 'Defeat Puppet Ganon',
                    text: 'A Light Arrow at the glowing tail ends each of its three forms; the Boomerang cuts the strings of the first.',
                },
                {
                    id: 'ganondorf',
                    title: 'Defeat Ganondorf',
                    text: 'On the roof, Zelda fires light arrows. When he dodges, bounce one off the Mirror Shield and strike while he’s stunned.',
                },
            ],
        },
    ],
};
