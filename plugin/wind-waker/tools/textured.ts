import type { AssetOutput, MapLayer } from '@mabelguide/sdk';
import { buildMesh } from './mesh.js';
import { renderLayer, textureCache, type LayerFrame } from './render.js';
import type { Triangle } from './raster.js';
import type { Scenery } from './scenery.js';
import type { BuiltMap } from './maps.js';

/*
 * A map's textured views, layer by layer: the top-down render the app shows in place of the
 * vector floorplan, and the mesh it tilts, both framed by the layer itself (its affine, viewBox
 * and height band), so they line up with its pins and with Link. A layer with no scenery (the
 * sea chart) keeps its vector floorplan alone.
 */

const ENCODING = { format: 'webp', quality: 88 } as const;

export function layerFrame(layer: MapLayer, viewBox: readonly [number, number]): LayerFrame {
    return { affine: layer.affine, viewBox, ...(layer.yRange ? { band: layer.yRange } : {}) };
}

/** What a layer's textured views are drawn from: its scenery, and the collision it draws (the
 * ground the render is cut to). */
export interface LayerScenery {
    readonly scenery: Scenery;
    readonly ground: readonly Triangle[];
}

/** Each layer's render, mesh and atlas; nothing for a layer `sceneryOf` gives none. */
export function texturedOutputs(built: BuiltMap, sceneryOf: (layer: MapLayer) => LayerScenery | undefined): AssetOutput[] {
    const map = built.location.map;
    if (!map) throw new Error(`${built.location.name} has no map to texture`);
    return map.layers.flatMap(layer => {
        const of = sceneryOf(layer);
        if (!of) return [];
        const { scenery } = of;
        const frame = layerFrame(layer, map.viewBox);
        const texture = textureCache(scenery);
        const out: AssetOutput[] = [];
        /* the atlas comes before the render of the same id: the core's writer takes a mesh's atlas
         * as the first image with its id, and refuses a map image there */
        const mesh = buildMesh(scenery, frame, texture);
        if (mesh) {
            out.push(
                { kind: 'image', id: layer.id, purpose: 'atlas', encoding: ENCODING, ...mesh.atlas },
                { kind: 'mesh', id: layer.id, data: mesh.mesh, atlas: layer.id },
            );
        }
        const render = renderLayer(scenery, frame, texture, of.ground);
        if (render) out.push({ kind: 'image', id: layer.id, purpose: 'map', encoding: ENCODING, ...render });
        return out;
    });
}
