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

## projectPiki/pikmin

https://github.com/projectPiki/pikmin (CC0 1.0 Universal), the decompilation of Pikmin. Followed for addresses, struct
offsets, ids and file layouts:

- `plugin/pikmin/addresses.ts`: the globals from `config/GPIE01_01/symbols.txt` and the fields of its classes.
- `plugin/pikmin/source.ts`: what each field means.
- `plugin/pikmin/store.ts`: how an area he has left is kept (`Generator::write`, `ramSaveParameters`, each `doSave`).
- `plugin/pikmin/areas-left.ts`: where those areas are kept (`GeneratorCache`).
- `plugin/pikmin/lying-parts.ts`: the parts the radar shows and who holds one (`RadarInfo`, `BTeki`, `BossMgr`).
- `plugin/pikmin/met.ts`: which creatures his log has a page for (`ResultFlags`).
- `plugin/pikmin/best.ts`: the records the memory card keeps and what an empty one holds (`GameHiscores`), in the order the game's own screen shows them (`DrawHiScore`).
- `plugin/pikmin/creatures.ts`: the numbers of the kinds, the lists they are in, and what fills a life gauge (`BTeki`, `BossMgr`).
- `plugin/pikmin/tools/ways.test.ts`: the paths Pikmin carry along (`RouteMgr`) and the creatures' numbers.
- `plugin/pikmin/stages.ts`: the areas' numbers (`StageID`) and the files each loads.
- `plugin/pikmin/parts.ts`: the ship parts' ids (`UfoPartIndex`) and which the ship does without (`getUfoParts`).
- `plugin/pikmin/tools/mod.ts`: the model file (`BaseShape::read` and what it calls) and the ground's codes (`MapCode`).
- `plugin/pikmin/tools/mod-material.ts`: a material's file form (`Material::read`, `PVW.h`) and what its flags draw.
- `plugin/pikmin/tools/gen.ts`: the files of what an area places (`Generator::read` and each `GenObject`'s).
- `plugin/pikmin/tools/tables.ts`: what can be carried (`PelletConfig::read`), each file's days (`StageInfo`) and the
  paths (`RouteMgr`).
- `plugin/pikmin/tools/pictures.ts`: which model each creature is drawn from (`TekiTypes`, the bosses' shape objects) and that a surface's second light is its shine (`DGXGraphics::setMaterial`).
- `plugin/pikmin/tools/pins.ts`: which files a day loads, and when an Onion stands where (`GenObjectItem::birth`).
- `plugin/pikmin/tools/maps.ts`: what a surface is made of (`MapCode`).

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

## projectPiki/pikmin2

https://github.com/projectPiki/pikmin2 (CC0 1.0 Universal), the decompilation of Pikmin 2. Followed for addresses, struct
offsets, ids and file layouts:

- `plugin/pikmin-2/addresses.ts`: the globals from `config/GPVE01/symbols.txt` and the fields of its classes.
- `plugin/pikmin-2/best.ts`: where the best results hang (`PlayCommonData`, `Highscore`), what each counts and the order the High Scores screen lists them in (`THiScore`).
- `plugin/pikmin-2/cave-treasures.ts`: what the last creature carries (`BigTreasure::Mgr`), and how a list says what a creature holds (`TekiInfo::read`).
- `plugin/pikmin-2/challenge.ts`: where the levels of Challenge Mode hang and what each one's marks mean (`PlayChallengeGameData`).
- `plugin/pikmin-2/creatures.ts`, `plugin/pikmin-2/kind-names.ts`: the numbers and names of the kinds of creature.
- `plugin/pikmin-2/foes.ts`: where each kind keeps the creatures that live (`EnemyMgrBase`) and the gauges over them (`LifeGaugeMgr`).
- `plugin/pikmin-2/kept.ts`: how the game keeps an area between two visits (`GeneratorCache` and each thing's own).
- `plugin/pikmin-2/kit.ts`: the order of the ship's kit (`OlimarData`, `EquipItemList`) and what each piece changes.
- `plugin/pikmin-2/read.ts`: what each field means.
- `plugin/pikmin-2/stages.ts`: the areas' numbers and folders (`Stages`, `CourseInfo`), the caves' ids and the colours' order.
- `plugin/pikmin-2/works.ts`: where the areas kept, and the placers of the one he is in, hang (`GeneratorCache`, `Generator`).
- `plugin/pikmin-2/tools/collision.ts`: an area's ground (`GridDivider::read`) and its water (`SeaMgr::read`).
- `plugin/pikmin-2/tools/pictures.ts`: which archives hold the small pictures (`EnemyTexMgr`, `ResultTexMgr`), and what the fixed larva and groink are drawn from (`FixKabutoMgr`, `MiniHoudaiMgr`).
- `plugin/pikmin-2/tools/places.ts`: the lists of what an area places (`GeneratorMgr::read` and each item's own).
- `plugin/pikmin-2/tools/pins.ts`: when an Onion stands where, and what each gate, bridge and weight is.
- `plugin/pikmin-2/tools/creature-data.ts`: which file holds a kind's own numbers (`EnemyParmsBase`) and what its body is worth to carry.
- `plugin/pikmin-2/tools/screen.ts`: which layouts make the screen above ground and in what order (`ObjGround::doCreate`), and how a number's digits lie.
- `plugin/gamecube/blo.ts`: the layout of a screen's file (`J2DScreen::makeHierarchyPanes`) and its materials (`J2DMaterialBlock`).
- `plugin/gamecube/pane-draw.ts`: how a pane turns and grows round where it is held, and its children with it (`J2DPane::makeMatrix`).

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
- `plugin/metroid-prime/items.ts`: the item ids (`CPlayerState::EItemType`).
- `plugin/metroid/pak.ts`: the PAK format (`CPakFile.cpp`).
- `plugin/metroid/room-map.ts`: the map-area format (`CMapArea.cpp`, `CMappableObject.hpp`).
- `plugin/metroid/hints.ts`: what a hint's states mean (`CHintOptions`).
- `plugin/metroid/reader.ts`: how the rstl containers lie in memory, as the probe printed them.
- `plugin/metroid-prime/tools/pak.ts`: the MLVL and string-table formats (`CWorld.cpp`,
  `CStringTable.cpp`).
- `plugin/metroid-prime/tools/mapa.ts`: the map's object kinds (`CMappableObject.hpp`).
- `plugin/metroid-prime/tools/script.ts`: a room's script layers and the pickups, actors and platforms in
  them (`CGameArea.cpp`, `ScriptLoader.cpp`).
- `plugin/metroid-prime/tools/log.ts` and `plugin/metroid/log/read-log.ts`: what a world's save file lists of its scans
  (`CWorldSaveGameInfo.cpp`), and a health among an object's properties (`ScriptLoader.cpp`).
- `plugin/metroid-prime/tools/room-file.ts`: a room's sections (`CGameArea.cpp`) and its collision's bits.
- `plugin/metroid/rooms/collision.ts`: how the first game's collision differs (`CAreaOctTree.cpp`,
  `COBBTree.cpp`, `CCollidableOBBTreeGroup.cpp`).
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

## adonis-singh/re4

https://github.com/adonis-singh/re4 at commit `9b76ff0` (CC0 1.0 Universal for its `tools/`, `config/` and
`docs/`; its `src/` and `include/` carry no licence, so nothing is copied from them). Followed for file
formats and what fields mean:

- `plugin/resident-evil-4/source.ts`: what each field means (`docs/`, `config/`).
- `tools/wasm/room-pictures.as` (built into `room-pictures.wasm`), `plugin/resident-evil-4/tools/yz2.ts` and
  `plugin/resident-evil-4/fixtures/pack-yz2.ts`: the packing (`tools/motion/yz2.py`), rewritten in
  AssemblyScript and TypeScript.
- `plugin/resident-evil-4/tools/archive.ts`: the archives (`tools/drs.py`, `tools/motion/archive.py`).
- `plugin/resident-evil-4/tools/model.ts`: the model file (`tools/motion/meshbin.py`).
- `plugin/resident-evil-4/foes.ts`: the numbers of the modules each kind of enemy is in (`config/`).
- `plugin/resident-evil-4/tools/enemy-pictures.ts`: which of an enemy archive's files are its models and their
  textures (`tools/arc_names.py`, `config/`).

## st4rwhx/Resident-Evil-4-Native-Port

https://github.com/st4rwhx/Resident-Evil-4-Native-Port at commit `5b9e40f` (CC0 1.0 Universal). Followed for
RAM addresses:

- `plugin/resident-evil-4/addresses.ts`: the retail program's globals (`game_addr_table.inc`).

## maxutka3006/Godot-RE4GC-Importer

https://github.com/maxutka3006/Godot-RE4GC-Importer at commit `b2324c7` (CC0 1.0 Universal). Followed for
file formats:

- `plugin/resident-evil-4/tools/scene.ts`: how a room places its models (`re4/StageLoader.gd`,
  `docs/formats.md`).
- `plugin/resident-evil-4/tools/collision.ts`: the collision file (`re4/Re4Stage.gd`).
- `plugin/resident-evil-4/tools/names.ts`: the message file (`docs/formats.md`).

The licence of all three is the CC0 1.0 Universal text above.

## AssemblyScript: its standard library

https://github.com/AssemblyScript/assemblyscript, version 0.28.21 (Apache License 2.0). `tools/wasm/room-pictures.as`
is our own source; compiling it adds the standard library's `memory.compare` (`std/assembly/util/memory.ts`, whose
memory functions follow musl's) to the built `room-pictures.wasm`, as the compiler wrote it. Nothing else of
AssemblyScript ships. Its NOTICE, its licence, and musl's:

```text
The following authors have all licensed their contributions to AssemblyScript
under the licensing terms detailed in LICENSE:

* Daniel Wirtz <dcode@dcode.io>
* Max Graey <maxgraey@gmail.com>
* Igor Sbitnev <PinkaminaDianePie@gmail.com>
* Norton Wang <me@nortonwang.com>
* Alan Pierce <alangpierce@gmail.com>
* Palmer <pengliao@live.cn>
* Linus Unnebäck <linus@folkdatorn.se>
* Joshua Tenner <tenner.joshua@gmail.com>
* Nidin Vinayakan <01@01alchemist.com>
* Aaron Turner <aaron@aaronthedev.com>
* Willem Wyndham <willem@cs.umd.edu>
* Bowen Wang <bowen@nearprotocol.com>
* Emil Laine <laine.emil@gmail.com>
* Stephen Paul Weber <stephen.weber@shopify.com>
* Jay Phelps <hello@jayphelps.com>
* jhwgh1968 <jhwgh1968@protonmail.com>
* Jeffrey Charles <jeffreycharles@gmail.com>
* Vladimir Tikhonov <reg@tikhonov.by>
* Duncan Uszkay <duncan.uszkay@shopify.com>
* Surma <surma@surma.dev>
* Julien Letellier <letellier.julien@gmail.com>
* Guido Zuidhof <me@guido.io>
* ncave <777696+ncave@users.noreply.github.com>
* Andrew Davis <pulpdrew@gmail.com>
* Maël Nison <nison.mael@gmail.com>
* Valeria Viana Gusmao <valeria.viana.gusmao@gmail.com>
* Gabor Greif <ggreif@gmail.com>
* Martin Fredriksson <martin.fredriksson@vikinganalytics.se>
* forcepusher <bionitsoup@gmail.com>
* Piotr Oleś <piotrek.oles@gmail.com>
* Saúl Cabrera <saulecabrera@gmail.com>
* Chance Snow <git@chancesnow.me>
* Peter Salomonsen <petersalomonsen@runbox.com>
* ookangzheng <git-ed@runbox.no>
* yjhmelody <yjh465402634@gmail.com>
* bnbarak <bn.barak@gmail.com>
* Colin Eberhardt <colin.eberhardt@gmail.com>
* Ryan Pivovar <ryanpivovar@gmail.com>
* Roman F. <70765447+romdotdog@users.noreply.github.com>
* Joe Pea <trusktr@gmail.com>
* Felipe Gasper <FGasper@users.noreply.github.com>
* Congcong Cai <congcongcai0907@163.com>
* mooooooi <emwings@outlook.com>
* Yasushi Ando <andyjpn@gmail.com>
* Syed Jafri <syed@metalpay.co>
* Peter Hayman <peteyhayman@gmail.com>
* ApsarasX <apsarax@outlook.com>
* Adrien Zinger <zinger.ad@gmail.com>
* Ruixiang Chen <xiang19890319@gmail.com>
* Daniel Salvadori <danaugrs@gmail.com>
* Jairus Tanaka <me@jairus.dev>
* CountBleck <Mr.YouKnowWhoIAm@protonmail.com>
* Abdul Rauf <abdulraufmujahid@gmail.com>
* Bach Le <bach@bullno1.com>
* Xinquan Xu <xinquan0203@163.com>
* Matt Johnson-Pint <mattjohnsonpint@gmail.com>
* Fabián Heredia Montiel <fabianhjr@users.noreply.github.com>
* Jonas Minnberg <sasq64@gmail.com>
* Kam Chehresa <kaz.che@gmail.com>
* Mopsgamer <79159094+Mopsgamer@users.noreply.github.com>
* EDM115 <github@edm115.dev>
* Weixie Cui <cuiweixie@gmail.com>

Portions of this software are derived from third-party works licensed under
the following terms:

* TypeScript: https://github.com/Microsoft/TypeScript

  Copyright (c) Microsoft Corporation
  Apache License, Version 2.0 (https://opensource.org/licenses/Apache-2.0)

* Binaryen: https://github.com/WebAssembly/binaryen

  Copyright (c) WebAssembly Community Group participants
  Apache License, Version 2.0 (https://opensource.org/licenses/Apache-2.0)

* musl libc: http://www.musl-libc.org

  Copyright (c) Rich Felker, et al.
  The MIT License (https://opensource.org/licenses/MIT)

* V8: https://developers.google.com/v8/

  Copyright (c) the V8 project authors
  The 3-Clause BSD License (https://opensource.org/licenses/BSD-3-Clause)

* Arm Optimized Routines: https://github.com/ARM-software/optimized-routines

  Copyright (c) Arm Limited
  The MIT License (https://opensource.org/licenses/MIT)
```

```text
                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "{}"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.

   Copyright {yyyy} {name of copyright owner}

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
```

musl libc, http://www.musl-libc.org:

```text
Copyright © 2005-2020 Rich Felker, et al.

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## doldecomp/sms

https://github.com/doldecomp/sms (CC0 1.0 Universal), the decompilation of Super Mario Sunshine.
Followed for RAM addresses, fields, file layouts, and stage and flag numbers:

- `plugin/super-mario-sunshine/addresses.ts`: the symbols (`config/GMSE01/symbols.txt`) and the classes' fields
  (`Application.hpp`, `MarDirector.hpp`, `FlagManager.hpp`, `Mario.hpp`, `WaterGun.hpp`, `NozzleBase.hpp`).
- `plugin/super-mario-sunshine/source.ts`: what each field means.
- `plugin/super-mario-sunshine/stages.ts`: the stages' numbers, files and areas (`StageUtil.cpp`), and how a way names
  where it leads (`TMarDirector::setNextStage`).
- `plugin/super-mario-sunshine/flags.ts`: the save's flag numbers (`FlagManager.hpp`, `getBlueCoinFlag`,
  `getNozzleRight`).
- `plugin/super-mario-sunshine/shines.ts`: which Shine Sprite each number is (`FlagManagerFlags.hpp`).
- `plugin/super-mario-sunshine/guide/conditions.ts`: what the plaza's flags stand for (`FlagManagerFlags.hpp`) and
  which of them opens what (`MarDirectorSetupObjects.cpp`, `MarDirectorDirect.cpp`).
- `plugin/super-mario-sunshine/tools/scene.ts`: the scene file's nodes (`TNameRef`, `TActor`, `TLightMap`,
  `TLiveActor`, `TIdxGroupObj`).
- `plugin/super-mario-sunshine/tools/col.ts` and `plugin/super-mario-sunshine/tools/maps.ts`: the collision file and its kinds of ground
  (`TMapCollisionBase`, `MapData.hpp`), and the hotel's storeys (`TMapWarp`).
- `plugin/super-mario-sunshine/tools/object-models.ts`: the layouts of the program's tables of objects (`TMapObjData`,
  `TMapStaticObj`).
- `plugin/super-mario-sunshine/tools/scenery.ts`: which models a stage draws and where an object stands (`TMapObjBase`,
  `TMapModelManager`).
- `plugin/super-mario-sunshine/tools/pins.ts`: what each kind of thing's data says it holds.
- `plugin/super-mario-sunshine/creatures.ts` and `plugin/super-mario-sunshine/foes.ts`: each creature's class and the address
  of its table (`config/GMSE01/symbols.txt`), the lists a stage keeps them in (`TConductor`, `TObjManager`), what its marks say
  (`TLiveActor`), and how a boss and Shadow Mario count what is left of them (`TBossPakkun`, `TBossGesso`, `TBossTelesa`,
  `TBossHanachan`, `TBiancoGateKeeper`, `TTinKoopa`, `TBossEel`, `TCannon`, `TEMario`, `TEnemyMario`).
- `plugin/super-mario-sunshine/tools/creature-models.ts`: which model each creature is made of, and the colours the program gives
  some (`namekuri.cpp`, `wireTrap.cpp`, `hamukuri.cpp`, `elecNokonoko.cpp`).
- `plugin/super-mario-sunshine/fixtures/where.ts`: which scene of the plaza and of an inside the game opens
  (`MarDirectorDirect.cpp`).
- `plugin/super-mario-sunshine/results.ts`: what each record in the save is, what stands there before there is one (`TFlagManager::correctFlag`) and how the
  game writes a time (`TTalk2D2`).
- `plugin/super-mario-sunshine/tools/people-pictures.ts`: which model each person is made of (the NPC managers' `createModelData`, `TMario::initModel`)
  and which joint holds each part (`TNpcModelData`, `TMarioCap`).
- `plugin/super-mario-sunshine/tools/screen.ts`: the layout the game's own screen is drawn from and which of its panes show (`TGCConsole2`).
- `plugin/super-mario-sunshine/tools/things.ts`: the class and the name each kind of thing is placed under (`MarNameRefGen_MapObj.cpp`, `MapObjInit.cpp`).
- `plugin/super-mario-sunshine/tools/ways.ts`: what takes Mario to another stage where the scene says no number of it.
- `plugin/gamecube/blo1.ts`: the layout of a screen's file of the first kind (`J2DPane`, `J2DPicture`), how a pane is held and
  its stages of colour.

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
## LLCOOLT/ttyd

https://github.com/LLCOOLT/ttyd (MIT), the decompilation of Paper Mario: The Thousand-Year Door. Followed
for addresses, struct fields, and how the game reads its own files and scripts:

- `plugin/paper-mario-ttyd/addresses.ts`: the retail US symbols (`config/G8ME01/symbols.txt`) and the
  fields' places (`mario.h`, `mario_pouch.h`, `mariost.h`).
- `plugin/paper-mario-ttyd/source.ts`: what each field means.
- `plugin/paper-mario-ttyd/live.ts`: the fields of a room's characters (`npcdrv.h`) and of those who fight (`battle.h`, `battle_unit.h`).
- `plugin/paper-mario-ttyd/guide/people.ts`: who each row of the table of characters is (`npc_data.c`) and who has which name
  in a room's scripts.
- `plugin/paper-mario-ttyd/items.ts`: the partners' and badges' numbers (`party_member.h`, `mario_pouch.h`).
- `plugin/paper-mario-ttyd/flags.ts`: how a script names a saved flag (`evt_cmd.h`) and where it is kept
  (`swSet`, `evtmgr.c`).
- `plugin/paper-mario-ttyd/tools/map-file.ts`: a map file's structs (`mapdrv.h`) and how the game walks them
  (`mapdrv.c`, `hitdrv.c`).
- `plugin/paper-mario-ttyd/tools/scripts.ts`: how a script's words are laid out (`evtmgr.h`, `evt_cmd.h`).
- `plugin/paper-mario-ttyd/tools/names.ts`: the item table (`item_data.h`) and how a message is looked up
  (`msgdrv.c`).
- `plugin/paper-mario-ttyd/tools/pins.ts`: what each function a room's script calls takes (`evt_mobj.c`,
  `evt_item.c`, `evt_shop.c`) and an exit's record (`evt_bero.h`).
- `plugin/paper-mario-ttyd/tools/icons.ts`: the icon list's layout (`icondrv.h`) and the partners' pictures
  (`icon_ids.h`).
- `plugin/paper-mario-ttyd/tools/screen.ts`: where the parts of the points display lie (`statuswindow.c`), a number's digits (`icondrv.c`) and
  their pictures' numbers (`icon_ids.h`).
- `plugin/paper-mario-ttyd/tools/foe-notes.ts`: the Tattle Log's table (`battle_monosiri.h`).
- `plugin/paper-mario-ttyd/tools/foe-battle.ts`: a fighter's record (`battle_unit.h`) and how an area lists its fights (`npcdrv.h`).
- `plugin/paper-mario-ttyd/tools/foe-drops.ts`: how a fight draws what is left behind (`battle_information.c`) and where its odds lie (`npcdrv.h`).
- `plugin/paper-mario-ttyd/tools/service-pins.ts`: an inn's record (`data_tables.h`) and what the rooms' scripts call the traders (`rels/`).
- `plugin/paper-mario-ttyd/guide/thing-places.ts`: what each counter sells (`evt_badgeshop.c`, `rels/`) and the flag of each thing that lies in a
  room.
- `plugin/paper-mario-ttyd/tools/foe-pictures.ts`: how the Tattle Log takes a foe's picture, and what Smorg hangs on (`win_log.c`).
- `plugin/paper-mario-ttyd/tools/paper-model.ts`: a character's file (`animdrv.h`) and how the game poses and draws it (`animdrv.c`).
- `plugin/paper-mario-ttyd/tools/boss-pins.ts`: how a script stands somebody in a room and starts a fight (`evt_npc.c`, `evt_npc.h`).
- `plugin/paper-mario-ttyd/tools/cast.ts`: what a script's commands do (`evtmgr.h`, `evtmgr_cmd.c`) and how somebody is set up in a room (`evt_npc.h`).
- `plugin/paper-mario-ttyd/tools/step-pins.ts`: the order of the words each function takes (`mobj_lock.c`, `evt_item.c`, `evt_mobj.c`).
- `plugin/paper-mario-ttyd/tools/lock-pins.ts`: the order of the words a padlock is set up with (`mobj_lock.c`).
- `plugin/paper-mario-ttyd/tools/room-things.ts`: the order of the words each function takes (`evt_mobj.c`) and what a shape that
  stops him is marked with (`hitdrv.h`).
- `plugin/paper-mario-ttyd/tools/world-map.ts`: the table of the journal's map and where its marks lie (`win_log.c`).
- `plugin/paper-mario-ttyd/guide/step-spots.ts`: what the rooms' scripts call those they set up (`rels/`).
- `plugin/paper-mario-ttyd/guide/foe-advice.ts`: which blows a spike, a shell or a floating foe lets through (`battle_mario.c`,
  `battle_item_data.c`, `battle_damage.c`).
- `plugin/paper-mario-ttyd/guide/troubles.ts`: the troubles' numbers and flags (`evt_cmd.h`).
- `plugin/paper-mario-ttyd/guide/story-steps.ts`: the story counter's steps (`evt_story.h`) and which script sets each.

```
MIT License

Copyright (c) 2019-2025 NWPlayer123
Copyright (c) 2026 LLCOOLT and contributors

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

## PrimeDecomp/echoes

The decompilation of Metroid Prime 2: Echoes (CC0 1.0 Universal, the same text as above), as read in
the public fork FrozenCactus/echoes at commit `d385ffc3b75768fb09d787281bd14677e544e4a5`:
https://github.com/FrozenCactus/echoes/tree/d385ffc3b75768fb09d787281bd14677e544e4a5
The original's own page, PrimeDecomp/echoes, answered 404 on 2026-12-30. Followed for RAM addresses,
struct offsets and sizes, item ids and file formats. Its `src/LZO` is miniLZO (GPL) and was not used.

- `plugin/metroid/hints.ts`: what a hint's states mean, the same as in the first game (`CHintOptions`).
- `plugin/metroid-prime-2/addresses.ts`: the globals from `config/G2ME01/symbols.txt`, the offsets
  and sizes the probe printed.
- `plugin/metroid-prime-2/source.ts`: what each field means (`CStateManager.hpp`, `CGameState.hpp`,
  `CWorldState.hpp`, `CMapWorldInfo.hpp`, `CScriptMailbox.hpp`, `CPlayerState.hpp`).
- `plugin/metroid-prime-2/items.ts`: the item ids (`CPlayerState::EItemType`).
- `plugin/metroid-prime-2/pickups.ts`: what a memory relay does (`CScriptMailbox.hpp`,
  `CWorldState.hpp`); the table is of ids, made from the player's disc.
- `plugin/metroid-prime-2/tools/world-files.ts`: the MLVL, MAPA, SAVW and string-table formats
  (`CWorld.cpp`, `CMapArea.cpp`, `CWorldSaveGameInfo.cpp`, `CStringTable.cpp`), which layers of a
  room's script start on (`CWorld.cpp`), and the map's object kinds (`CMappableObject.hpp`).
- `plugin/metroid-prime-2/tools/script.ts`: a room's blocks and script layers (`CGameArea.cpp`,
  `ScriptLoader.cpp`).
- `plugin/metroid-prime-2/tools/log.ts`: the tree of the log book, as `CHudDecoInterfaceScan` reads it.
- `plugin/metroid-prime-2/tools/room-file.ts`: a room's sections (`CGameArea.cpp`).
- `plugin/metroid/rooms/room-model.ts`: its shapes and materials (`CCubeModel.cpp`,
  `CCubeSurface.cpp`, `CCubeMaterial.cpp`).
- `plugin/metroid/rooms/collision.ts`: what stops her, in a room and at a thing in it
  (`CAreaOctTree.cpp`, `CCollisionPrimitive.cpp`, `COBBTree.cpp`, `CCollidableOBBTreeGroup.cpp`).
- `plugin/metroid/rooms/lamps.ts`: its lights, how each fades and which reach a thing
  (`CGameArea.cpp`, `CWorldLight.cpp`, `CActorLights.cpp`).
- `plugin/metroid/rooms/textures.ts`: the textures' format (`CTexture.cpp`).
- `tools/probes/prime2-probe.cpp`: names the decomp's structs and fields to probe; it includes the
  decomp's headers from a checkout and copies none of them.

## madler/zlib: puff.c

zlib's reference inflate, `contrib/puff/puff.c`, <https://github.com/madler/zlib>. Derived from
it, and altered (rewritten in AssemblyScript, over the module's memory, answering with a number on
bad input):

- `tools/wasm/metroid-rooms.as`, and `metroid-rooms.wasm` built from it: the raw DEFLATE decoder for
  Metroid Prime's packed resources, after puff's `construct()`, `decode()`, `stored()`, `codes()`,
  `fixed()` and `dynamic()`.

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
