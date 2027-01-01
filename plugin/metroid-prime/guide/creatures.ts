import { boss, creature, drawnBy, keptBack, shielded, withBoss, type CreatureWords } from '../../metroid/log/creature-pages.js';
import { beenTo, has } from './story.js';

/* made of light, with at most a few solid spots: both are drawn */
const LIT = { lit: true } as const;
/* what is scanned stands by itself in the air: the mecha is the top of the totem, which comes down and turns to her */
const TOTEM = 0x240013;

/*
 * How each creature is beaten, in our own words, by its title in the game's log book. What it can't be hurt
 * by is the log book's own telling; where it lives and what it takes, the player's disc says.
 * A page is drawn whole once she has met its creature, so none names an upgrade she may not have by then.
 */
export const CREATURES: readonly CreatureWords[] = [
    creature('Parasite', 'Harmless one at a time. Any shot kills it, and a Bomb clears a whole swarm.'),
    creature('Auto Turret', 'A Missile breaks it at once. It turns slowly, so keep moving sideways.'),
    boss('Parasite Queen', 'Lock on to the mouth. A shield turns round her with gaps in it: fire as a gap passes the head.'),
    creature('Beetle', 'It digs itself out and runs straight at you. Step aside, then shoot it as it turns.'),
    creature('War Wasp', 'Shoot it as it hangs still before it dives. More come until the hive is gone.'),
    creature('Hive', 'One Missile breaks it, and no more wasps come.'),
    creature('Plated Beetle', 'Its front turns every shot. Dash sideways as it charges, and fire at the soft tail as it goes by.'),
    creature('Scarab', 'It buries itself in your way and blows up when shot. Clear it from a distance.'),
    drawnBy(creature('Plazmite', 'It glows, so it lights up dark rooms: leave it alive where you need to see.'), {}),
    drawnBy(creature('Chozo Ghost', 'Only your first beam and Missiles hurt it. It fades from sight and comes back to strike: keep moving until it shows.'), LIT),
    shielded('Eyon', 'Its beam comes from the open eye. Shoot the eye, or slip by once it shuts.'),
    creature('Shriekbat', 'It drops from the ceiling as you pass below. Shoot it up there first.'),
    creature('Reaper Vine', 'It can’t see far. Shoot the eye from out of its reach, and go past while it is drawn in.'),
    creature('Venom Weed', 'Don’t stand in it: it hurts. One shot makes it draw back into the ground for a while.'),
    creature('Tangle Weed', 'It only slows you down. Shoot it and it draws back into the ground.'),
    creature('Plated Puffer', 'Beams don’t burst it: use a Missile or a Bomb, and stay out of the gas.'),
    creature('Puffer', 'It bursts into poison gas. Shoot it while it is still far off.'),
    shielded('Oculus', 'Shut in its shell, nothing hurts it. Wait for its current to stop, then roll by.'),
    creature('Blastcap', 'The cap goes off at a touch. Set it off with a shot from a distance.'),
    drawnBy(creature('Pulse Bombu', 'Most shots go through it. Keep out from under it, for it drops charges as it flies.'), LIT),
    drawnBy(creature('Scatter Bombu', 'Most shots go through it. You can also roll past, between its turning arms.'), LIT),
    drawnBy(boss('Hive Mecha', 'It sends out wasps and can do nothing itself. Shoot them all down, and fire at its ports when they open.'), { things: [TOTEM] }),
    withBoss('Ram War Wasp', 'They circle before they strike. Lock on to one at a time and shoot it on its way round.'),
    { of: ['Flaahgra', 'Flaahgra Tentacle'], title: 'Flaahgra', isBoss: true, how: 'It lives on the sun. Fire at its head until it is dazed, shoot a mirror down, then roll into the tunnel beside it and lay a Bomb at the root. Once for each mirror.' },
    shielded('Stone Toad', 'Its skin turns everything. Roll up in front of it, let it swallow you, and lay a Bomb inside.'),
    withBoss('Barbed War Wasp', 'It shoots its sting from afar. Keep moving sideways, and break its hive with a Missile.'),
    { ...boss('Incinerator Drone', 'Its two flames turn with it: walk round ahead of them. Fire at the core whenever it rises out of the top.'), noHealth: true },
    creature('Plated Parasite', 'Beams slide off. Roll up and lay a Bomb as it comes past.'),
    shielded('Baby Sheegoth', 'Only its back is soft, under a shell of ice. Get round it as it breathes out, break the ice with a Missile and go on firing.'),
    creature('Flickerbat', 'You can hardly see it. It flies the same round again and again: watch for that, and pass between.'),
    creature('Crystallite', 'Its shell sends beams back. Crack it with a Missile or a charged shot first.'),
    creature('Sheegoth', 'Its back drinks beam shots and fires them at you. Wait until it is out of breath, then put Missiles in the mouth; a Bomb under the belly works too.'),
    creature('Ice Burrower', 'It only comes up to strike. Stand still, and shoot it as it leaves the ground.'),
    creature('Sentry Drone', 'Purple shots are best, and a charged one holds it still. Near it your visor fills with noise.'),
    creature('Ice Parasite', 'Its ice turns weak shots. A Missile or a Bomb gets through.'),
    creature('Ice Shriekbat', 'As the Shriekbat: shoot it on the ceiling, before you are below it.'),
    creature('Flying Pirate', 'Once its pack is hit it dives at you: get out of its way. Stay under something while it fires Missiles.'),
    creature('Shadow Pirate', 'It hides from your eyes, but not its heat. It has no gun, so fire while it runs at you.'),
    creature('Space Pirate', 'A charged shot and a Missile after it brings one down quickly. Step back from the blades.'),
    creature('Elite Pirate', 'Its hand drinks beam shots. Use Missiles, charged ones best, and jump the waves it beats out of the floor.'),
    { ...boss('Thardus', 'You can’t lock on by plain sight. Look for the rock that is hot: shoot that, change back as it bursts, and hit the glowing stone. Then look for the next.'), noHealth: true },
    shielded('Metroid', 'It can’t stand cold: freeze it if you can, and break it with a Missile. If it holds on to you, roll up and lay a Bomb.'),
    shielded('Hunter Metroid', 'As the Metroid, but it drains you from afar. Freeze it, then a Missile.'),
    shielded('Fission Metroid', 'It splits in two, and then each can only be hurt by the beam of its own colour. Your largest bomb hurts them all.'),
    creature('Jelzap', 'It snaps shut on you. Shoot between the jaws while they are open.'),
    creature('Ice Beetle', 'As the Beetle, in ice: step aside from its run. Missiles get through, and so does great heat.'),
    shielded('Glider', 'It does you no harm, and shots do next to nothing to it. Leave it be: you may want it later.'),
    creature('Aqua Reaper', 'As the Reaper Vine, under water. Shoot it from out of its reach and go past.'),
    creature('Zoomer', 'It walks along floors and walls. Don’t touch the spikes; any shot does.'),
    creature('Geemer', 'It pulls in and puts out its spikes as you come close. Keep your distance and go round.'),
    creature('Sap Sac', 'It blows up when hit. Shoot it from afar, best when something else stands beside it.'),
    creature('Aqua Sac', 'It bursts when shot. Do it from a distance.'),
    creature('Seedling', 'It throws its spines when you are near. Shoot it from further away.'),
    creature('Bloodflower', 'Shoot its spores just as they leave the flower: their burst hurts it most. Stay out of the fumes round the stalk.'),
    /* his fight is in a room she walks through early on, and ends in the crater */
    keptBack(boss('Meta Ridley', 'The chest is the weak spot. While he flies, step aside from bombs and Missiles and answer with your strongest. On the ground, dash clear of his charge and fire at the chest as he rears up.'), beenTo('impact-crater')),
    creature('Tallon Crab', 'Harmless one at a time. Shoot into the swarm, or walk on.'),
    creature('Aqua Pirate', 'Its pack is warm, and shows as heat in the murk. It is slow to turn under water: stay above or behind it.'),
    creature('Aqua Drone', 'Purple shots are best, as with the Sentry Drone. Near it your visor fills with noise.'),
    creature('Mega Turret', 'Wait behind something until it stops firing, then Missiles one after another.'),
    creature('Power Trooper', 'It is only weak to what it carries itself: your first beam, charged, and Missiles fired with it.'),
    creature('Wave Trooper', 'It is only weak to what it carries itself: the purple beam. Charge it.'),
    creature('Ice Trooper', 'It is only weak to what it carries itself: the white beam. Charge it.'),
    creature('Plasma Trooper', 'It is only weak to what it carries itself: the red beam. Keep away from it, for its shots burn.'),
    /* let out of its tank long after she first goes by; it leaves the artifact */
    keptBack(boss('Phazon Elite', 'It has no cannon, but strikes waves out of the floor: jump them. Answer with your strongest from a distance.'), has('artifact-of-warrior')),
    boss('Omega Pirate', 'Break the glowing growths on its shoulders and knees. Then it goes out of sight to heal: change visors until one shows it, find it at once and fire all you have before it reaches the Phazon.'),
    creature('Burrower', 'It comes up under your feet. Keep moving, and shoot it as it shows.'),
    creature('Grizby', 'Only a Missile or a Bomb opens its shell.'),
    creature('Magmoor', 'Cold hurts it most. Shoot the head while it is up; the fire comes straight at where you stand.'),
    creature('Triclops', 'It picks you up when you are rolled up. Lay a Bomb as it comes at you, and it swallows that.'),
    creature('Puddle Spore', 'Shoot inside while it is open and it turns over: then its shell is a step across the lava.'),
    creature('Lumigek', 'They come in swarms and burn with Phazon. Shoot into them, and don’t let them round your feet.'),
    { of: ['Metroid Prime'], isBoss: true, how: 'In its shell, only the beam of the colour it shows hurts it, and only in the face: change beams as it changes. Out of its shell, stand in the blue Phazon it leaves and fire that back. When it vanishes, try the next visor.' },
];
