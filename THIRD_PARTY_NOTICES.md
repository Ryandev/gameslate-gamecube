# Third-party notices

Parts of this repository are derived from other projects. Their licences require the notices
below to go with that work, including in the built plugin: the build copies this file into it.

Code ported from an MIT, BSD or CC0 project gets a section here (the project, its URL, each
derived file by its path and what it follows, then the licence text in a fenced block), and each
derived file starts with `/*! Derived from <repo> (<licence>, <copyright>) */`.
`plugin/notices.test.ts` fails on a file with that header that isn't named here. GPL code, or code
with no licence, is never ported (`.claude/rules/data-licensing.md`).

## zeldaret/tww

https://github.com/zeldaret/tww (CC0 1.0 Universal), the decompilation of The Legend of Zelda:
The Wind Waker. Followed for RAM addresses, struct offsets and sizes, item, slot and stage ids,
texture file names, and object archive and model file names:

- `plugin/wind-waker/addresses.ts`: the globals from `config/GZLE01/symbols.txt`, the offsets
  and sizes the probe printed.
- `plugin/wind-waker/source.ts`: what each field means (`d_save.h`, `d_com_inf_game.h`).
- `plugin/wind-waker/items.ts`: the item ids (`d_item_data.h`), inventory slots, and the menu's equipment choice (`d_menu_collect.cpp`).
- `plugin/wind-waker/stages.ts`: the Great Sea's room numbering (`dIslandRoomNo_e`, `d_save.h`).
- `plugin/wind-waker/heart-pieces.ts`: the save tables' numbers (the `STAGE_*` enum of `dSv_save_c`,
  `d_save.h`), the room a ship leads into (`IkadaGetRoomNoArg0`, `d_stage.h`), the letters'
  registers (`d_save_event_flag.inc`) and the event each reward sets (`d_a_npc_ji1.cpp`,
  `d_a_npc_mk.cpp`, `d_a_auction.cpp`, `d_a_npc_bs1.cpp`, `d_a_npc_people.cpp`,
  `d_a_npc_roten.cpp`). The numbers of five givers it hasn't matched are ids read from the pinned
  disc's own modules.
- `plugin/wind-waker/chart-bits.ts`: the charts' held and salvaged bits (`d_save.cpp`'s `isGetMap` and
  `isCompleteMap`), as `charts.ts` reads them.
- `plugin/wind-waker/guide/step-spots.ts`: the object and stage names of where each step of the story
  happens (`d_stage.cpp`'s `l_objectName` and the stages' own names).
- `plugin/wind-waker/guide/way-on.ts` and `guide/manual-text.ts`'s moves: what each obstacle answers to (each actor's hit
  types, `d_cc_d.h`) and which button does each of Link's moves (`d_a_player_main.cpp`).
- `plugin/wind-waker/guide/side-spots.ts`: who hands over each side quest's prize and when, and the objects that mark
  where they stand.
- `plugin/wind-waker/guide/foes.ts`: what hurts, stuns or stops each enemy (its own actor's hit check, named in
  `foes.test.ts`).
- `plugin/wind-waker/events.ts`: the event bits and registers (`dSv_event_c`'s `onEventBit`,
  `isEventBit` and `getEventReg` in `d_save.cpp`), a letter's states (`d_letter.cpp`) and the deliveries received (`isReserve`, `item_func_mo_letter`).
- `plugin/gamecube/bti.ts`: the BTI header layout (`ResTIMG`, `JUTTexture.h`).
- `plugin/wind-waker/icons.ts`: the icon texture file names in `res/Msg/itemicon.arc`
  (`item_texture_tbl` and `item_resource` in `d_item_data.cpp`; `triTex`, `symTex` and `wepTex`
  in `d_menu_collect.cpp`).
- `plugin/wind-waker/tools/logo.ts`: the title screen's archive, layout, pane, texture and
  subtitle model names, and the subtitle's offset (`ARCNAME`, `proc_init2D`, `proc_init3D`,
  `set_mtx` and `L_attr` in `d_a_title.cpp`).
- `plugin/gamecube/bmg.ts`: the BMG message file layout (`mesg_header`, `mesg_info` and
  `mesg_data` in `f_op_msg_mng.cpp`; `JMSMesgEntry_c`).
- `plugin/wind-waker/bags.ts`: the bags' slots and counts (`dSv_player_bag_item_c` and
  `dSv_player_bag_item_record_c` in `d_save.h`; `setBeastItem`, `setBaitItem` and `setReserveItem`
  in `d_save.cpp`; `equipBeastItem` in `d_menu_item.cpp`; `dBeastIdx`), item ids
  (`d_item_data.h`) and their pictures (`item_resource` in `d_item_data.cpp`).
- `plugin/wind-waker/charts.ts`: the charts' save bits (`dSv_player_map_c`; `isGetMap`,
  `isCompleteMap` and `isTriforce` in `d_save.cpp`; `onCompleteCollectMap` in `d_a_salvage.cpp`)
  and the chart table's layout (`aramCmapDatPnt_t`).
- `plugin/wind-waker/great-fairies.ts`: which event bits are the Great Fairies'
  (`d_a_npc_photo.cpp`'s check of all seven); which is whose is read from the pinned disc's own
  `d_a_bigelf` module, which the decomp hasn't matched.
- `plugin/wind-waker/tingle-statues.ts`: where the Tingle Statues are saved
  (`dComIfGs_isStageTbox` in `d_a_npc_tc.cpp`; the `STAGE_*` numbers in `d_save.h`).
- `plugin/wind-waker/figurines.ts`: the figurines' event registers, count and halls
  (`l_figure_comp`, `TOTAL_FIGURE_COUNT` and `isFigureGet` in `d_a_obj_figure.cpp`; `l_CharaData`'s
  figRoom in `d_snap.cpp`; `l_figure_room_name` in `d_a_npc_mt.cpp`).
- `plugin/wind-waker/figurine-models.ts`: the archive and model each figurine stands as
  (`l_arcname_tbl`, `l_figure_dat_tbl` and `getFigureBmd` in `d_a_obj_figure.cpp`; the resource
  ids in `assets/GZLE01/res/Object/Figure*.h`).
- `plugin/wind-waker/ref-pictures.ts`: the model of a figurine that Link's picture is drawn from
  (`assets/GZLE01/res/Object/Figure2b.h`); the views and cuts are ours.
- `plugin/gamecube/rarc.ts`: the RARC archive layout (`JKRArchive.h`: `SArcHeader`,
  `SArcDataInfo`, `SDIDirEntry`, `SDIFileEntry`).
- `plugin/wind-waker/tools/dzb.ts`: a room's collision (`cBgD_t` in `c_bg_w.h`), the ground test
  (`cBgW_CheckBGround`), and the poly-info bits for exits, surfaces, falls and what Link passes
  through (`dBgS::GetExitId`, `GetAttributeCodeDirect`, `GetGroundCode` in `d_bg_s.cpp`,
  `dBgW::GetPolyLinkThrough`, `daPy_lk_c::checkFallCode`), the plane normal (`cM3d_CalcPla`), the
  special exits (`dStage_changeSceneExitId`) and the collision's world-space load (`d_a_bg.cpp`).
- `plugin/wind-waker/tools/dzx.ts`: the stage and room chunk files (`dStage_fileHeader`,
  `dStage_nodeHeader`) and their exit lists (`stage_scls_info_class`, `d_stage.h`), indexed by an
  exit id as `dStage_changeScene` does; the floor lists (`dStage_FloorInfo_dt_c`) and
  `d_map.cpp`'s floor numbers (B5F to 5F); the stage type (`stage_stag_info_class`,
  `dStage_stagInfo_GetSTType`, `StageType`); where rooms' models stand (`dStage_Mult_info`) and
  the rooms' light palettes (`stage_palet_info_class`, `stage_pselect_info_class`,
  `stage_envr_info_class`, chosen as `dScnKy_env_light_c::setLight_palno_get` chooses them),
  with an actor's colours from them (`mActor_C0`, `mActor_K0`, as `settingTevStruct` sets them).
- `plugin/gamecube/j3d.ts`, `plugin/gamecube/j3d-material.ts`: the J3D model blocks
  (`J3DGraphLoader`: `J3DModelLoader.h`, `J3DShapeFactory.h`, `J3DJointFactory.h`,
  `J3DMaterialFactory.h`; `J3DStruct.h`), the joint matrix (`J3DGetTranslateRotateMtx`) and the shape matrices
  (`J3DShapeMtx`, `J3DShapeMtxMulti`).
- `plugin/gamecube/j3d-texture.ts`: ResTIMG's wrap fields and `GXTexWrapMode`.
- `plugin/gamecube/gx-display-list.ts`: GX's primitive, attribute and component numbers
  (`GXEnum.h`).
- `plugin/gamecube/tev.ts`: the TEV's arguments, operations and constant selections
  (`GXEnum.h`) and J3D's register order (`J3DMatBlock.cpp`).
- `plugin/wind-waker/tools/scenery.ts`: a room's background models and where they stand
  (`daBg_c::createHeap`, `daBg_c::create`), lit as `setLightTevColorType` lights them.
- `plugin/wind-waker/tools/maps.ts`: the Great Sea's 7 × 7 sectors of 100000 units
  (`dComIfGd_getMeshSceneList`) and the sea's surface (`daSea_packet_c::BASE_HEIGHT`); a
  dungeon's floor by height (`dMap_GetFloorNo`, `dMap_GetFloorInfoDtP`).
- `plugin/wind-waker/actors.ts`: the process names (`f_pc_name.h`), the object names that
  spawn them (`l_objectName`, `d_stage.cpp`) and which actors are enemies and characters (each
  actor file's heading); the labels are ours.
- `plugin/wind-waker/tools/token.ts`: how the game lights an actor's materials (`settingTevStruct`'s
  actor colours; `setLightTevColorType_sub`'s point-light stage, the last (`setToonTex`,
  `d_resorce.cpp`), cut for an actor no point light reaches).
- `plugin/wind-waker/tools/token-models.ts`: the object archive and body model each actor
  loads (each `d_a_*.cpp`'s `createHeap`); which to draw is ours.
- `plugin/wind-waker/enemy-health.ts`: an actor's `health` and `max_health` (`fopAc_ac_c`), and when
  the game draws its own enemy and boss meters (`d_meter.cpp`'s `dMeter_enemyMove`).
- `plugin/wind-waker/live-actors.ts`: the actor queue (`g_fopAcTg_Queue`, `f_op_actor_tag.cpp`;
  `node_list_class`, `create_tag_class`) and the actor's fields (`fopAc_ac_c`).
- `plugin/wind-waker/save-flags.ts`: the save's stage memories (`dSv_memBit_c`, `dSv_ocean_c`,
  `dSv_info_c`), where the stage Link is in keeps its own (`dStage_stagInfoInit`, `getSave`,
  `putSave`) and how a bit is read (`isTbox`, `isItem`, `isOceanSvBit`).
- `plugin/wind-waker/treasure.ts`: the item numbers a chest or a salvage spot holds
  (`d_item_data.h`); item names, which are fine to commit.
- `plugin/wind-waker/wind.ts`: the wind's direction and power (`GB_WIND_INFLUENCE`,
  `dKyw_wind_set` in `d_kankyo_wether.cpp`).
- `plugin/wind-waker/tools/actors.ts`: the actor chunks and their layers (`ACTR`, `TRES`, `SCOB`,
  `ACT0` to `ACTb`), their entries (`stage_actor_data_class`, `stage_tgsc_data_class`) and a
  stage chest's room (`daTbox_c`).
- `plugin/wind-waker/tools/pins.ts`: a chest's parameters and save table (`d_a_tbox.cpp`), a field
  item's (`daItem_prm`), a pig's dig (`daTagKbItem_prm`) and a salvage spot's (`daSalvage_prm`, `dSalvage_control_c::entry`).
- `plugin/wind-waker/tools/ships.ts`: each ship kind's collision (`d_a_obj_ikada.cpp`'s
  `_createHeap`, `res/Object/IkadaH.h`) and the exit into the submarines
  (`dStage_changeSceneExitId`).
- `tools/probes/tww-probe.cpp`: names the decomp's structs and fields to probe; it includes the
  decomp's headers from a checkout and copies none of them.

```
Creative Commons Legal Code

CC0 1.0 Universal

    CREATIVE COMMONS CORPORATION IS NOT A LAW FIRM AND DOES NOT PROVIDE
    LEGAL SERVICES. DISTRIBUTION OF THIS DOCUMENT DOES NOT CREATE AN
    ATTORNEY-CLIENT RELATIONSHIP. CREATIVE COMMONS PROVIDES THIS
    INFORMATION ON AN "AS-IS" BASIS. CREATIVE COMMONS MAKES NO WARRANTIES
    REGARDING THE USE OF THIS DOCUMENT OR THE INFORMATION OR WORKS
    PROVIDED HEREUNDER, AND DISCLAIMS LIABILITY FOR DAMAGES RESULTING FROM
    THE USE OF THIS DOCUMENT OR THE INFORMATION OR WORKS PROVIDED
    HEREUNDER.

Statement of Purpose

The laws of most jurisdictions throughout the world automatically confer
exclusive Copyright and Related Rights (defined below) upon the creator
and subsequent owner(s) (each and all, an "owner") of an original work of
authorship and/or a database (each, a "Work").

Certain owners wish to permanently relinquish those rights to a Work for
the purpose of contributing to a commons of creative, cultural and
scientific works ("Commons") that the public can reliably and without fear
of later claims of infringement build upon, modify, incorporate in other
works, reuse and redistribute as freely as possible in any form whatsoever
and for any purposes, including without limitation commercial purposes.
These owners may contribute to the Commons to promote the ideal of a free
culture and the further production of creative, cultural and scientific
works, or to gain reputation or greater distribution for their Work in
part through the use and efforts of others.

For these and/or other purposes and motivations, and without any
expectation of additional consideration or compensation, the person
associating CC0 with a Work (the "Affirmer"), to the extent that he or she
is an owner of Copyright and Related Rights in the Work, voluntarily
elects to apply CC0 to the Work and publicly distribute the Work under its
terms, with knowledge of his or her Copyright and Related Rights in the
Work and the meaning and intended legal effect of CC0 on those rights.

1. Copyright and Related Rights. A Work made available under CC0 may be
protected by copyright and related or neighboring rights ("Copyright and
Related Rights"). Copyright and Related Rights include, but are not
limited to, the following:

  i. the right to reproduce, adapt, distribute, perform, display,
     communicate, and translate a Work;
 ii. moral rights retained by the original author(s) and/or performer(s);
iii. publicity and privacy rights pertaining to a person's image or
     likeness depicted in a Work;
 iv. rights protecting against unfair competition in regards to a Work,
     subject to the limitations in paragraph 4(a), below;
  v. rights protecting the extraction, dissemination, use and reuse of data
     in a Work;
 vi. database rights (such as those arising under Directive 96/9/EC of the
     European Parliament and of the Council of 11 March 1996 on the legal
     protection of databases, and under any national implementation
     thereof, including any amended or successor version of such
     directive); and
vii. other similar, equivalent or corresponding rights throughout the
     world based on applicable law or treaty, and any national
     implementations thereof.

2. Waiver. To the greatest extent permitted by, but not in contravention
of, applicable law, Affirmer hereby overtly, fully, permanently,
irrevocably and unconditionally waives, abandons, and surrenders all of
Affirmer's Copyright and Related Rights and associated claims and causes
of action, whether now known or unknown (including existing as well as
future claims and causes of action), in the Work (i) in all territories
worldwide, (ii) for the maximum duration provided by applicable law or
treaty (including future time extensions), (iii) in any current or future
medium and for any number of copies, and (iv) for any purpose whatsoever,
including without limitation commercial, advertising or promotional
purposes (the "Waiver"). Affirmer makes the Waiver for the benefit of each
member of the public at large and to the detriment of Affirmer's heirs and
successors, fully intending that such Waiver shall not be subject to
revocation, rescission, cancellation, termination, or any other legal or
equitable action to disrupt the quiet enjoyment of the Work by the public
as contemplated by Affirmer's express Statement of Purpose.

3. Public License Fallback. Should any part of the Waiver for any reason
be judged legally invalid or ineffective under applicable law, then the
Waiver shall be preserved to the maximum extent permitted taking into
account Affirmer's express Statement of Purpose. In addition, to the
extent the Waiver is so judged Affirmer hereby grants to each affected
person a royalty-free, non transferable, non sublicensable, non exclusive,
irrevocable and unconditional license to exercise Affirmer's Copyright and
Related Rights in the Work (i) in all territories worldwide, (ii) for the
maximum duration provided by applicable law or treaty (including future
time extensions), (iii) in any current or future medium and for any number
of copies, and (iv) for any purpose whatsoever, including without
limitation commercial, advertising or promotional purposes (the
"License"). The License shall be deemed effective as of the date CC0 was
applied by Affirmer to the Work. Should any part of the License for any
reason be judged legally invalid or ineffective under applicable law, such
partial invalidity or ineffectiveness shall not invalidate the remainder
of the License, and in such case Affirmer hereby affirms that he or she
will not (i) exercise any of his or her remaining Copyright and Related
Rights in the Work or (ii) assert any associated claims and causes of
action with respect to the Work, in either case contrary to Affirmer's
express Statement of Purpose.

4. Limitations and Disclaimers.

 a. No trademark or patent rights held by Affirmer are waived, abandoned,
    surrendered, licensed or otherwise affected by this document.
 b. Affirmer offers the Work as-is and makes no representations or
    warranties of any kind concerning the Work, express, implied,
    statutory or otherwise, including without limitation warranties of
    title, merchantability, fitness for a particular purpose, non
    infringement, or the absence of latent or other defects, accuracy, or
    the present or absence of errors, whether or not discoverable, all to
    the greatest extent permissible under applicable law.
 c. Affirmer disclaims responsibility for clearing rights of other persons
    that may apply to the Work or any use thereof, including without
    limitation any person's Copyright and Related Rights in the Work.
    Further, Affirmer disclaims responsibility for obtaining any necessary
    consents, permissions or other rights required for any use of the
    Work.
 d. Affirmer understands and acknowledges that Creative Commons is not a
    party to this document and has no duty or obligation with respect to
    this CC0 or use of the Work.
```

## LagoLunatic/wwrando

https://github.com/LagoLunatic/wwrando (MIT), the Wind Waker Randomizer. Its
`data/stage_names.txt` and `data/island_names.txt` give the place names:

- `plugin/wind-waker/stages.ts`: the stage and Great Sea sector names.
- `plugin/registry/games/wind-waker/manifest.json`: the same names, as the registry's locations.

```
The MIT License (MIT)

Copyright (c) 2018 LagoLunatic

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## PrimeDecomp/prime

The decompilation of Metroid Prime (CC0 1.0 Universal), as read in the public fork rzkowskii/prime at
commit `65e6a7b669ba86e1c62ab8a36e37738f6945cd3e`, whose LICENSE is CC0 1.0:
https://github.com/rzkowskii/prime/tree/65e6a7b669ba86e1c62ab8a36e37738f6945cd3e
The original's own page, PrimeDecomp/prime, answered 404 on 2026-12-29. Followed for RAM addresses,
struct offsets and sizes, item and world ids, and file formats:

- `plugin/metroid-prime/addresses.ts`: the globals from `config/GM8E01_00/symbols.txt`, the offsets
  and sizes the probe printed.
- `plugin/metroid-prime/source.ts`: what each field means (`CStateManager.hpp`, `CGameState.hpp`,
  `CWorldState.hpp`, `CMapWorldInfo.hpp`, `CPlayer.hpp`).
- `plugin/metroid-prime/guide/story.ts`: what a hint's states mean (`CHintOptions`).
- `plugin/metroid-prime/items.ts`: the item ids (`CPlayerState::EItemType`).
- `plugin/metroid-prime/tools/pak.ts`: the PAK and MLVL formats (`CPakFile.cpp`, `CWorld.cpp`).
- `plugin/metroid-prime/tools/mapa.ts`: the map-area format (`CMapArea.cpp`, `CMappableObject.hpp`).
- `plugin/metroid-prime/tools/script.ts`: a room's script layers and the pickup object in them
  (`CGameArea.cpp`, `ScriptLoader.cpp`).
- `plugin/metroid-prime/pickups.ts`: what a memory relay and its messages do (`CWorldState.hpp`,
  `ScriptObjectSupport.hpp`); the table is of ids, made from the player's disc.
- `tools/probes/prime-probe.cpp`: names the decomp's structs and fields to probe; it includes the
  decomp's headers from a checkout and copies none of them.

```
Creative Commons Legal Code

CC0 1.0 Universal

    CREATIVE COMMONS CORPORATION IS NOT A LAW FIRM AND DOES NOT PROVIDE
    LEGAL SERVICES. DISTRIBUTION OF THIS DOCUMENT DOES NOT CREATE AN
    ATTORNEY-CLIENT RELATIONSHIP. CREATIVE COMMONS PROVIDES THIS
    INFORMATION ON AN "AS-IS" BASIS. CREATIVE COMMONS MAKES NO WARRANTIES
    REGARDING THE USE OF THIS DOCUMENT OR THE INFORMATION OR WORKS
    PROVIDED HEREUNDER, AND DISCLAIMS LIABILITY FOR DAMAGES RESULTING FROM
    THE USE OF THIS DOCUMENT OR THE INFORMATION OR WORKS PROVIDED
    HEREUNDER.

Statement of Purpose

The laws of most jurisdictions throughout the world automatically confer
exclusive Copyright and Related Rights (defined below) upon the creator
and subsequent owner(s) (each and all, an "owner") of an original work of
authorship and/or a database (each, a "Work").

Certain owners wish to permanently relinquish those rights to a Work for
the purpose of contributing to a commons of creative, cultural and
scientific works ("Commons") that the public can reliably and without fear
of later claims of infringement build upon, modify, incorporate in other
works, reuse and redistribute as freely as possible in any form whatsoever
and for any purposes, including without limitation commercial purposes.
These owners may contribute to the Commons to promote the ideal of a free
culture and the further production of creative, cultural and scientific
works, or to gain reputation or greater distribution for their Work in
part through the use and efforts of others.

For these and/or other purposes and motivations, and without any
expectation of additional consideration or compensation, the person
associating CC0 with a Work (the "Affirmer"), to the extent that he or she
is an owner of Copyright and Related Rights in the Work, voluntarily
elects to apply CC0 to the Work and publicly distribute the Work under its
terms, with knowledge of his or her Copyright and Related Rights in the
Work and the meaning and intended legal effect of CC0 on those rights.

1. Copyright and Related Rights. A Work made available under CC0 may be
protected by copyright and related or neighboring rights ("Copyright and
Related Rights"). Copyright and Related Rights include, but are not
limited to, the following:

  i. the right to reproduce, adapt, distribute, perform, display,
     communicate, and translate a Work;
 ii. moral rights retained by the original author(s) and/or performer(s);
iii. publicity and privacy rights pertaining to a person's image or
     likeness depicted in a Work;
 iv. rights protecting against unfair competition in regards to a Work,
     subject to the limitations in paragraph 4(a), below;
  v. rights protecting the extraction, dissemination, use and reuse of data
     in a Work;
 vi. database rights (such as those arising under Directive 96/9/EC of the
     European Parliament and of the Council of 11 March 1996 on the legal
     protection of databases, and under any national implementation
     thereof, including any amended or successor version of such
     directive); and
vii. other similar, equivalent or corresponding rights throughout the
     world based on applicable law or treaty, and any national
     implementations thereof.

2. Waiver. To the greatest extent permitted by, but not in contravention
of, applicable law, Affirmer hereby overtly, fully, permanently,
irrevocably and unconditionally waives, abandons, and surrenders all of
Affirmer's Copyright and Related Rights and associated claims and causes
of action, whether now known or unknown (including existing as well as
future claims and causes of action), in the Work (i) in all territories
worldwide, (ii) for the maximum duration provided by applicable law or
treaty (including future time extensions), (iii) in any current or future
medium and for any number of copies, and (iv) for any purpose whatsoever,
including without limitation commercial, advertising or promotional
purposes (the "Waiver"). Affirmer makes the Waiver for the benefit of each
member of the public at large and to the detriment of Affirmer's heirs and
successors, fully intending that such Waiver shall not be subject to
revocation, rescission, cancellation, termination, or any other legal or
equitable action to disrupt the quiet enjoyment of the Work by the public
as contemplated by Affirmer's express Statement of Purpose.

3. Public License Fallback. Should any part of the Waiver for any reason
be judged legally invalid or ineffective under applicable law, then the
Waiver shall be preserved to the maximum extent permitted taking into
account Affirmer's express Statement of Purpose. In addition, to the
extent the Waiver is so judged Affirmer hereby grants to each affected
person a royalty-free, non transferable, non sublicensable, non exclusive,
irrevocable and unconditional license to exercise Affirmer's Copyright and
Related Rights in the Work (i) in all territories worldwide, (ii) for the
maximum duration provided by applicable law or treaty (including future
time extensions), (iii) in any current or future medium and for any number
of copies, and (iv) for any purpose whatsoever, including without
limitation commercial, advertising or promotional purposes (the
"License"). The License shall be deemed effective as of the date CC0 was
applied by Affirmer to the Work. Should any part of the License for any
reason be judged legally invalid or ineffective under applicable law, such
partial invalidity or ineffectiveness shall not invalidate the remainder
of the License, and in such case Affirmer hereby affirms that he or she
will not (i) exercise any of his or her remaining Copyright and Related
Rights in the Work or (ii) assert any associated claims and causes of
action with respect to the Work, in either case contrary to Affirmer's
express Statement of Purpose.

4. Limitations and Disclaimers.

 a. No trademark or patent rights held by Affirmer are waived, abandoned,
    surrendered, licensed or otherwise affected by this document.
 b. Affirmer offers the Work as-is and makes no representations or
    warranties of any kind concerning the Work, express, implied,
    statutory or otherwise, including without limitation warranties of
    title, merchantability, fitness for a particular purpose, non
    infringement, or the absence of latent or other defects, accuracy, or
    the present or absence of errors, whether or not discoverable, all to
    the greatest extent permissible under applicable law.
 c. Affirmer disclaims responsibility for clearing rights of other persons
    that may apply to the Work or any use thereof, including without
    limitation any person's Copyright and Related Rights in the Work.
    Further, Affirmer disclaims responsibility for obtaining any necessary
    consents, permissions or other rights required for any use of the
    Work.
 d. Affirmer understands and acknowledges that Creative Commons is not a
    party to this document and has no duty or obligation with respect to
    this CC0 or use of the Work.
```

## madler/zlib: puff.c

zlib's reference inflate, `contrib/puff/puff.c`, <https://github.com/madler/zlib>. Derived from
it, and altered (rewritten in TypeScript, reading the sandbox's byte arrays, throwing on bad
input):

- `plugin/inflate.ts`: the raw DEFLATE decoder for Metroid Prime's PAK entries (the same file as mabelguide-n64's), after puff's `construct()`, `decode()`,
  `stored()`, `codes()`, `fixed()` and `dynamic()`.

```text
Copyright (C) 2002-2013 Mark Adler, all rights reserved
version 2.3, 21 Jan 2013

This software is provided 'as-is', without any express or implied
warranty.  In no event will the author be held liable for any damages
arising from the use of this software.

Permission is granted to anyone to use this software for any purpose,
including commercial applications, and to alter it and redistribute it
freely, subject to the following restrictions:

1. The origin of this software must not be misrepresented; you must not
   claim that you wrote the original software. If you use this software
   in a product, an acknowledgment in the product documentation would be
   appreciated but is not required.
2. Altered source versions must be plainly marked as such, and must not be
   misrepresented as being the original software.
3. This notice may not be removed or altered from any source distribution.

Mark Adler    madler@alumni.caltech.edu
```
