# Proposed 3D asset contract

Status: Sol draft for Astra Engine review. This is a proposed interchange contract. Runtime scene layout, importer, renderer, animation timing, devices and hard budgets remain open. Astra Director approves appearance. Tobias approves platform and scope.

## Interchange and identity

| Topic | Proposed rule |
| --- | --- |
| Source and delivery | Keep editable `.blend` scenes, source textures, licences and reproducible export presets. Start with glTF 2.0 binary `.glb` delivery and a versioned JSON sidecar. Engine-specific scenes, shaders and collision bindings are derived artifacts. Test source-to-export parity before adopting any optional glTF extension. |
| Coordinates | Author in meters with Blender Z up. Export standard glTF right-handed +Y up, +Z asset forward for actors, with Blender exporter mapping checked on import. For Engine’s proposed −Z motor, apply the +Z to −Z basis conversion once at the visual root. Verify using a labelled forward marker, neutral pose and a walking clip. Inspect that sockets, proxy geometry and hand grip move with the same transform, including near stairs and after reload. No import fixture has been run. Bake uniform positive scale and rotation at the intended rest pose, avoid applying pose transforms to a bound armature, and remove negative scales. |
| Identity | Stable lowercase ASCII asset IDs such as `midgard/crypt/bell_stand_a`. Example concept is illustrative. Manifest fields include schemaVersion, assetId, sourceRevision, type, renderFiles, bounds, materials, lods, collision, sockets, skeletonId, clips, variants, budgetTier and provenance. Optional fields apply by asset type. Keep localized labels in UI data. Files and identifiers stay stable across visual revisions. |
| Placement | Character origin at ground center. Modular pivots use the agreed snap anchor, starting with a 0.5 m grid and 2 m wall bays for evaluation. Document openings, structural joins, offsets, playable surface and bounds. Record collision and camera collision proxy roles separately. Gameplay owns navigation and interaction state. |
| Rig and equipment | One versioned humanoid deform rig per compatible family. Bind equivalent skinned apparel to the same rest skeleton. Start with up to four normalized bone influences per vertex. Propose sockets `hand_r`, `hand_l`, `back`, `head` and per-item grip transforms. Record equipment slot, body coverage mask, allowed rig versions, variant IDs and fallback appearance. Pair socket checks with an animated hand/gear inspection. |
| Animation | Named, baked clips with stable IDs, nominal duration, loop flags and root policy. Review sample 30 Hz export against fast actions before choosing rates. Propose a separate event table keyed by clip and marker, with visual cues such as footstep and prop release. Combat hits, interaction outcomes and replication follow Gameplay/Engine authority. |
| Materials | Start with glTF metallic/roughness. Base colour and emissive use sRGB. Normals and packed occlusion/roughness/metallic use linear data (R/G/B). Prefer opaque then masked, with blended transparency reserved for approved effects. Keep signed-off wind and water parameters in the sidecar or named engine presets. Test any KTX2 or platform transcoding fallback with importer and alpha edges. |

The following targets are first-slice profiling hypotheses. They are per asset unless noted, and require Astra Engine review. Count handhelds separately from hero body/outfit. Count triangles post-export and count material slots as potential draw calls before shadows or batching.

| Asset | Tablet starting point | Computer starting point |
| --- | --- | --- |
| Hero body and active outfit, excluding weapons | 25k triangles, up to 3 material slots, 1K material sets where possible | 45k triangles, up to 4 slots, 2K for hero focal pieces |
| Handheld item | 2k triangles, 1 slot, share 512–1K texture set | 4k triangles, 1 slot, share 1K set |
| Repeated wall / prop module | 2k triangles, 1 shared slot, 1K kit atlas | 4k triangles, 1–2 shared slots, 1–2K atlas |
| Repeated foliage | 1k triangles near, 250 mid, far simplified or culled, 512–1K shared atlas | 2k near, 500 mid, far simplified or culled, 1–2K shared atlas |
| Landmark | Budget case by case. Begin with 15k, 2 slots and 1K–2K shared sheets | Begin with 30k, 3 slots and 2K shared sheets |

Start supporting objects at roughly 100/50/20% triangle count across LODs and measure transitions. LOD1 should retain silhouette and attachment positions. Maintain collision continuity independent of render LOD. Confirm instancing and material overrides preserve batching. Use runtime GPU formats the engine supports (for example ASTC/ETC2 on applicable tablets, BC formats on capable computers), keep source masters lossless and confirm native residency. An RGBA8 2K texture with mips is about 21.3 MiB uncompressed. At 8 bits per pixel block compression it is about 5.3 MiB. Track per-visible-cell resident bytes including mips, peak transition residency, duplicates and texture uploads. Measure the combined hero, party, foliage, lights and water workload before agreeing global caps.

## Acceptance and Engine handoff

- Import checks verify stable IDs, units, orientation, bounds, geometry integrity, UVs, texture channels, valid paths, collision roles, LODs, socket transforms, bone limits and required clips. Review textured and neutral renders after reimport. Compare exported and imported scale, winding, normals, root movement and grip motion.
- Use the camera proof after approval to walk an upper and lower bridge route with two heroes. Exercise joins, tunnel camera collision, clipped sleeves, gear swaps and synchronized visible actions. Profile loading, CPU/GPU frame time, peak resident memory, visible instances, draw calls, overdraw and shader variant cost. Include 30 fps tablet and 60 fps computer as vision targets to test on the agreed hardware, with thermal and frame-time evidence.
- Engine 0843a6f adopted Sol’s proof baseline on paper. Astra Engine to confirm renderer, glTF importer and coordinate fixture, collision metadata mapping, rig/root and animation binding with Astra Gameplay, LOD/instancing path, compressed texture formats and device-tier budget ownership. DevOps to confirm tool pinning, binary storage and stable import/visual CI. Record accepted schema revision and open exceptions in GitHub before downstream packs are commissioned.

See [visual cross-check and physical gates](ui-delivery-estimate.md#engine-cross-check-and-recommendation) and the [Engineering architecture](https://github.com/tobiasbernting/varldstradet/blob/0843a6f2ab255bc3a2fdf36ec45400581838d2d6/docs/v3/technical/architecture.md#content-contract-with-sol).
