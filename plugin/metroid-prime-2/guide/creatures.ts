import { boss, creature, drawnBy, keptBack, shielded, type CreatureWords } from '../../metroid/log/creature-pages.js';
import { beenIn } from './story.js';

/* rooms of a boss: at the top of the fortress and in its middle, and under Torvus */
const AERIE = 65;
const MAIN_RESEARCH = 11;
const MAIN_HYDROCHAMBER = 57;

/*
 * How each creature is beaten, in our own words, by the name the disc's own tree of the log book gives it
 * (the game shows another). What can't hurt it is the log book's own telling; where it lives and what it takes,
 * the player's disc says. A page is drawn whole once she has met its creature, so none names an upgrade she
 * may not have by then.
 */
const both = (title: string, of: readonly string[], how: string): CreatureWords => ({ title, of, how });
const bossOf = (title: string, of: readonly string[], how: string): CreatureWords => ({ ...both(title, of, how), isBoss: true });

/* made of light, with at most a few solid spots: both are drawn */
const LIT = { lit: true } as const;
/* flat, or a swimmer seen best from over its side; of a swarm, one */
const FROM_ABOVE = { round: 210, up: 40 } as const;
/* what is scanned stands by itself in the air: the things of its room that are it. The Contraption hangs on a pole as
   long as the room is high, with a head, four arms and three feelers */
const GUN_STAND = 0x1d024b;
const CONTRAPTION = [0xb01aa, 0xb01c3, 0xb015e, 0xb0119, 0xb012e, 0xb01cc, 0xb0070, 0xb0151, 0xb0096];

export const CREATURES: readonly CreatureWords[] = [
    /* the Ing, and what they have taken */
    creature('Minor Ing', 'It spits from afar and comes in groups. Light kills it quickly.'),
    drawnBy(creature('Ing Swarm', 'Weak, but there are many. Light or a Bomb clears them.'), { lit: true, view: FROM_ABOVE }),
    creature('Medium Ing', 'It goes through you and out of sight before it strikes. Wait until it is solid, then shoot; light is best.'),
    creature('Warrior Ing', 'It melts into a puddle and jumps at you. Step aside, and hit it with a charged shot as it stands up; light is best.'),
    drawnBy(creature('Bacteria Swarm', 'It is a cloud that eats at you. Go round it until your suit keeps it out.'), { spark: { file: 0xf573179e, colour: [1 / 3, 0.5, 1] } }),
    shielded('Wisp Tentacle', 'Nothing kills it. A shot of light sends it away for a while.'),
    creature('Dark Trooper', 'Slow and weak. Keep your distance and shoot; it sometimes gets up again.'),
    boss('Dark Missile Trooper', 'As the other troopers, but it fires Missiles and takes far more. Keep moving sideways, and use what stands about as cover.'),
    creature('Dark Splinter', 'Faster and tougher than a Splinter. It leaps at you: dash sideways, then charged shots.'),
    bossOf('Alpha Splinter', ['Alpha Splinter', 'Dark Alpha Splinter'], 'It charges, then needs a moment to turn: that is when you fire. Halfway through it is taken by an Ing, and is quicker and stronger. Keep the charged shots coming.'),
    creature('Dark Flyer', 'It flies in groups. Lock on and shoot them one by one; light is best.'),
    creature('Dark War Wasp', 'As the War Wasp, but it takes twice as much. Shoot it as it hangs still before its dive.'),
    creature('Dark Space Pirate', 'Keep out of reach of its blades. Charged light sets it alight.'),
    creature('Dark Commando', 'It goes out of sight, and its dark shots hold you fast. Keep moving until it shows, and answer with light.'),
    shielded('Dark Metroid', 'Light hurts it most. If it holds on to you, roll up and lay a Bomb.'),
    creature('Dark Preed', 'It bursts into gas. Shoot it while it is still far off.'),
    creature('Dark Blogg', 'Only the inside of the mouth is soft. Fire as it opens it to ram you, then get aside.'),
    creature('Dark Shredder', 'It jumps out of the dark water and flies at you, then blows up. Shoot it on its way.'),
    creature('Dark Grenchler', 'Break the shell on its back with a Missile, then fire at what was under it.'),
    shielded('Dark Puddlespore', 'Shoot inside as it opens up, and it stays still for a while.'),
    creature('Dark Ingsmasher', 'Its shield changes: black lets light through, white lets dark. Jump the waves from its fists.'),
    shielded('Dark Beta Atomic', 'Most shots do nothing to it. Charged light does, or watch where its beam turns and go by behind it.'),
    both('Dark Quad', ['Dark Splitter', 'Dark Splitter Head'], 'As the Quad: shoot the head off its shield, then roll under the body and lay a Bomb while its vent is open.'),
    shielded('Death Eyes', 'Most shots only stun it. Charged light brings it down.'),

    /* the land's own */
    creature('Splinter', 'It jumps at you from its cocoon. Step aside, then shoot; a charged shot kills it.'),
    creature('Worker Splinter', 'It means no harm. One shot does.'),
    creature('War Wasp', 'Shoot it as it hangs still before it dives. Break the hive, and no more come.'),
    drawnBy(creature('Sandbats', 'They pass over in a cloud. Shoot into it, or wait until it has gone.'), { view: FROM_ABOVE }),
    creature('Lumite', 'In the light you can’t see it and it fires hard. Out of the light it is weak: shoot it there. Dark shots hurt it most.'),
    creature('Green Kralee', 'It walks along floors and walls and does nothing but hurt at a touch. Any shot does.'),
    creature('Kralee', 'It comes and goes between the two worlds. Shoot it while it is there.'),
    drawnBy(creature('Glowbug', 'It is bright, so it is easy to see. Dark shots hurt it most.'), { spark: { file: 0xf18711d7, colour: [1, 1, 0.5], adds: true } }),
    creature('Metaree', 'It drops from the ceiling as you pass below. Shoot it up there first.'),
    creature('Brizgee', 'A shell of sand turns weak shots. Break it with a Missile or a charged shot, and mind the tail.'),
    creature('Sandworm', 'Its hide turns shots. Aim at the eyes of its two heads as they open.'),
    boss('Alpha Sandworm', 'Larger than the others, with the same weak spots: the eyes of both heads. Keep moving, and fire when one opens.'),
    shielded('Pillbug', 'Nothing hurts its back. Lay a Bomb in its path to knock it off the wall, then shoot the soft belly.'),
    shielded('Crystallite', 'It is a friend: its light keeps you safe in the dark air. Walk beside it. Shooting light at it makes its ring stronger.'),
    creature('Krocuss', 'Its shell turns shots. Wait behind it until it opens its gills, then fire at those.'),
    creature('Plant Swarm', 'They blow up and throw a seed at you. Shoot them from afar.'),
    creature('Sporb', 'It hangs from the ceiling and grabs you. Dark shots make it wither, and then a Missile finishes it.'),
    creature('Shrieker', 'It bursts out of the ground and its cry fills your visor with noise. Shoot it as it takes off, before it is out of sight.'),
    shielded('Shredder', 'It jumps out of the ground, flies at you and blows up. Shoot it on its way, or dash aside.'),
    creature('Grenchler', 'Its back is the weak spot: dash round it after a leap, break the shell with a Missile, and go on firing there.'),
    creature('Blogg', 'Only the inside of the mouth is soft. Fire as it opens it to ram you, then get aside.'),
    creature('Baby Blogg', 'Quick, but weak all over. Any shot does.'),
    keptBack(boss('Mega Blogg', 'It opens its three jaws before it rams you: put Missiles in then. Jump or dash aside straight after.'), beenIn('torvus-bog', MAIN_HYDROCHAMBER)),
    drawnBy(creature('Swimmer Swarm', 'They bite in a swarm. Shoot into it, or swim on.'), { lit: true, view: FROM_ABOVE }),

    /* the Luminoth's machines */
    drawnBy(creature('Atomic', 'It sends out waves and a beam. Jump the waves and shoot it as it stands still.'), LIT),
    drawnBy(shielded('Beta Atomic', 'Most shots do nothing to it. A charged dark shot does, or watch where its beam turns and go by behind it.'), LIT),
    creature('Digital Scrubber', 'It only cleans. Leave it be.'),
    creature('Digital WallWalker', 'A shot won’t shake it off the wall. Roll up and lay Bombs beside it from both sides.'),
    creature('Octopede', 'It follows its path and blows up when shot. Shoot one, and the rest of the row goes too.'),
    creature('Mechlops', 'It picks you up when you are rolled up. Lay a Bomb as it comes, and it swallows that.'),
    creature('Elite Pirate', 'Its shield changes: black lets light through, white lets dark. Jump the waves from its fists.'),
    both('Quad', ['Splitter Body', 'Splitter Head'], 'The head flies and the body runs, and each goes on without the other. Roll under the body when its vent is open and lay a Bomb. The head has a shield the beam of the other colour breaks.'),
    drawnBy(creature('Rezbit', 'It can fill your suit with a virus: hold both triggers and press the button shown to start it again. A charged dark shot and a Missile breaks it.'), LIT),
    shielded('Stone Toad', 'Nothing breaks it. A charged shot of light makes it move off for a while: go past then.'),
    creature('Heavy Pirate Turret', 'It turns slowly. Keep moving sideways, and a Missile or two breaks it.'),

    /* the Pirates and the Federation */
    creature('Space Pirate', 'A charged shot and a Missile after it brings one down quickly. Step back from the blades.'),
    creature('Grenadier Pirate', 'It has no gun, only grenades, and is poor up close. Run at it and keep shooting.'),
    creature('Flying Pirate', 'Once its pack is hit it dives at you: get out of its way. Stay under something while it fires Missiles.'),
    creature('Commando Pirate', 'It is fast, with a shield for a moment. Wait for that to go down, then charged shots and Missiles.'),
    creature('Puffer', 'It bursts into poison gas. Shoot it while it is still far off.'),
    shielded('Metroid', 'Dark shots freeze it: then break it with a Missile. If it holds on to you, roll up and lay a Bomb.'),
    creature('Baby Metroid', 'Harmless while it is small. Shoot it before it grows.'),
    creature('Pirate Turret', 'It can’t follow you if you keep moving. A Missile breaks it.'),
    drawnBy(creature('Manned Turret', 'A pirate sits behind it. Shoot the pirate, and it is still.'), { things: [GUN_STAND] }),
    creature('GF Turret', 'It can’t follow you if you keep moving. A Missile breaks it.'),

    /* the fights that end a part of the story */
    boss('Jump Guardian', 'It jumps high and lands with a wave: jump that. Its shield doesn’t last, so wait for it to go, then fire.'),
    boss('Bomb Guardian', 'Only the head and the tail are soft, and only while they are open. Keep away from the Bombs it lays behind it.'),
    bossOf('Amorbis', ['Amorbis 1', 'Amorbis 2'], 'They dive in and out of the sand. When one clings to the sphere, shoot the mouth until its armour breaks, then roll up, let it swallow you and lay Bombs. First one, then two, then all three.'),
    boss('Boost Guardian', 'There is no safe air here, so be quick. As a puddle it can’t be shot: roll up and lay a Bomb. Solid, it rushes about: fire after it has hit a wall.'),
    boss('Grapple Guardian', 'Let it fire its beam at a pillar: it is held, and its back is free. Shoot the eye first, and it gets angry and does just that.'),
    bossOf('Chykka', ['Chykka 1', 'Chykka 2', 'Chykka 4', 'Metaree Swarm'], 'As a larva, shoot the inside of the mouth when its tongue is out. Grown, stun it with charged shots and hit what opens on its back, from behind: you can swing over there. Dark, it is soft only in the sac under it.'),
    boss('Power Bomb Guardian', 'It sits over the room and drops Power Bombs. Stay rolled up, use the tracks, and lay a Bomb in each of the slots round it.'),
    keptBack(boss('Spider Guardian', 'Nothing but Bombs hurts it. It rolls along its tracks: lay one in its path where the wall is charged, and it is knocked off.'), { has: 'spider-ball' }),
    /* it is fought along the tracks: without the ball for them she may only have gone by */
    keptBack(drawnBy(boss('Contraption', 'It can’t see without the eye it puts out now and then. Shoot that, and it is helpless for a while.'), { things: CONTRAPTION, height: 24 }), { all: [beenIn('sanctuary-fortress', MAIN_RESEARCH), { has: 'spider-ball' }] }),
    bossOf('Quadraxis', ['Digital Guardian 1', 'Digital Guardian 2', 'Digital Guardian 3', 'Digital Guardian 4', 'Digital Guardian 5'], 'Fire at the knees until each leg breaks, and jump its waves. Then look with your other visors for what links the head to the body: shoot that, then the dishes on the head. Last, ride up a leg along its tracks, boost across to the head and lay a Bomb in its two weak spots.'),
    /* her page tells of no fight but the first. The last is in the room before the gate with the keys, which the story
       passes early on, and comes after another fight: only its scans say she has met it */
    { ...bossOf('Dark Samus', ['Dark Samus 1', 'Dark Samus 2'], 'Missiles and charged shots while she stands still; dash aside when she rushes. When she goes out of sight, try your visors.'), late: { 'Dark Samus 2': beenIn('sanctuary-fortress', AERIE) } },
    /* how the last fight is won is told in it, not before */
    { ...bossOf('Dark Samus, at the end', ['Dark Samus 3', 'Dark Samus 4'], 'Missiles and charged shots while you can see her. Once no shot of yours hurts her, hold a charge: it draws in the Phazon she throws, and you fire it back.'), late: { 'Dark Samus 3': 'scanned', 'Dark Samus 4': 'scanned' } },
    bossOf('Emperor Ing', ['Emperor Ing 1', 'Emperor Ing 1A', 'Emperor Ing 2', 'Emperor Ing 3', 'Emperor Ing 4'], 'Shoot its arms away, then the eye. In its shell, ride round along its tracks and lay a Bomb at each weak spot. At last it walks: its shield changes colour, so use the other beam until it drops, then fire at what it covered.'),
];
