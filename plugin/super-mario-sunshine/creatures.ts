/*! Derived from doldecomp/sms (CC0-1.0): which class each creature is and where its table of functions lies (config/GMSE01/symbols.txt), and where each boss keeps what is left of it (BossPakkun, BossGesso, BossTelesa, Cannon, BossHanachan, BiancoGateKeeper, TinKoopa, BossEel, EnemyMario) */

/*
 * The creatures the Map marks, each by the class the game makes it of: a creature begins with the
 * address of its class's table, and no two classes share one. The game's own number for a kind is
 * shared by several, so it is not asked.
 */

/** How a boss counts what is left of it; the rest go in one blow, or are not fought at all. */
export type Gauge =
    /** hit points of as many as its manager's settings say */
    | 'settings'
    /** hit points out of three, a number in the code */
    | 'three'
    /** the plates still on it, out of four */
    | 'plates'
    /** the teeth still dirty, out of eight */
    | 'teeth'
    /** the small ones of a split one count for nothing: a bar would say it is weaker than it is */
    | 'splits';

export interface Creature {
    /** what it is called, which is what its card goes by */
    readonly name: string;
    readonly tables: readonly number[];
    readonly gauge?: Gauge;
    readonly boss?: true;
}

const creature = (name: string, ...tables: number[]): Creature => ({ name, tables });
const boss = (name: string, table: number, gauge?: Gauge): Creature => ({ name, tables: [table], boss: true, ...(gauge ? { gauge } : {}) });

export const SHADOW_MARIO = 'Shadow Mario';
export const PETEY = 'Petey Piranha';

export const CREATURES: readonly Creature[] = [
    /* it has three hits too, but the story is full of them */
    { name: 'Piranha made of slime', tables: [0x803bb71c], gauge: 'three' },
    creature('Swoopin’ Stu', 0x803b1a20, 0x803b17b0),
    creature('Strollin’ Stu', 0x803b0a2c, 0x803b030c, 0x803b0144),
    creature('Soarin’ Stu', 0x803b0864, 0x803b04d4),
    creature('Swipin’ Stu', 0x803afdb4, 0x803b069c),
    creature('Smolderin’ Stu', 0x803aff7c),
    creature('Piranha Plant', 0x803b2128, 0x803b1e30),
    creature('Piranhabon', 0x803b68a0),
    creature('Pokey', 0x803ba07c),
    creature('Pokey head', 0x803b9e0c),
    creature('Seedy Pod', 0x803bd394),
    creature('Poink', 0x803ba558),
    creature('Wind Duppy', 0x803bce8c),
    creature('Blooper', 0x803af8ac, 0x803af53c),
    creature('Bloopad', 0x803b1544),
    creature('Klamber', 0x803bdbb4),
    creature('Pondskater', 0x803be6bc),
    creature('Plurp', 0x803be3a8),
    creature('Wire Trap', 0x803bc89c),
    creature('Cheep-Cheep', 0x803b4ef8, 0x803bf454),
    creature('Lava Cheep-Cheep', 0x803b4af8),
    creature('Bob-omb', 0x803b8638),
    creature('Bullet Bill', 0x803b98c0, 0x803bedd8, 0x803beb90),
    creature('Snooza Koopa', 0x803b770c),
    creature('Electro-Koopa', 0x803b3098, 0x803bb2d0),
    creature('Cataquack', 0x803b7378, 0x803b71c0, 0x803b7008),
    creature('Plungelo', 0x803b65fc),
    creature('Boo', 0x803b3c80, 0x803b3ac8, 0x803b3910, 0x803b3758),
    creature('Sleepy Boo', 0x803bf1d8),
    creature('Glorpedo', 0x803b6b48),
    creature('Chain Chomplet', 0x803b3f88),
    boss(PETEY, 0x803b45d4, 'settings'),
    boss('Gooper Blooper', 0x803b2afc, 'settings'),
    /* the one asleep an episode earlier is a class of its own: it has no count, and nobody is told of him yet */
    boss('Wiggler', 0x803bad6c, 'three'),
    boss('Mecha Bowser', 0x803b5aa8, 'plates'),
    boss('Monty Mole', 0x803b8924, 'settings'),
    boss('Phantamanta', 0x803bd19c, 'splits'),
    boss('King Boo', 0x803b7b1c, 'settings'),
    boss('Eely-Mouth', 0x803b8e1c, 'teeth'),
    boss('Chain Chomp', 0x803b6178),
    /* a Boo plays his part once, and the Map doesn't give it away */
    { name: SHADOW_MARIO, tables: [0x803b35a0], boss: true },
    boss('Bowser', 0x803bde5c),
    boss('Bowser Jr.', 0x803bd6e8),
];

/** Shadow Mario's class, and that of whoever races Mario: his own record tells them apart. */
export const RUNNER_TABLE = 0x803ae404;

export const CREATURE_OF: ReadonlyMap<number, Creature> = new Map(CREATURES.flatMap(c => c.tables.map(t => [t, c] as const)));
