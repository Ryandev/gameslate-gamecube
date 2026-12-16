/*! Derived from zeldaret/tww (CC0-1.0): each ship kind's collision (d_a_obj_ikada.cpp's _createHeap dzb[], res/Object/IkadaH.h) and the exit a ship's deck leads by (d_stage.cpp's dStage_changeSceneExitId) */
import type { CollisionTri } from './dzb.js';

/*
 * Which of the sea's ships (daObj_Ikada_c, its kind mType in params bits 0..3) is a submarine:
 * the game takes Link aboard by the exit its own collision's deck carries, 0x3B into the
 * submarines' stage (Abship) and 0x3E into Beedle's shop. So a kind is a submarine when its
 * collision in IkadaH.arc on the player's disc carries exit 0x3B, read from the disc, not named
 * by hand.
 */

/** Each kind's collision in IkadaH.arc, by mType: _createHeap's dzb[] (kinds 1 and 3 share one). */
export const SHIP_COLLISION: readonly string[] = ['vikae.dzb', 'vtsp.dzb', 'vikah.dzb', 'vtsp.dzb', 'vsvsp.dzb'];
export const SHIP_ARCHIVE = 'IkadaH';
/** dStage_changeSceneExitId: a deck with this exit takes Link into the submarines (Abship). */
export const EXIT_SUBMARINE = 0x3b;

/** The kinds whose collision carries the submarines' exit. */
export function submarineTypes(collisionOf: (file: string) => readonly CollisionTri[]): Set<number> {
    const out = new Set<number>();
    SHIP_COLLISION.forEach((file, type) => {
        if (collisionOf(file).some(t => t.exitId === EXIT_SUBMARINE)) out.add(type);
    });
    return out;
}
