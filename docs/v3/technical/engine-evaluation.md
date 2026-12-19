# How to build the road above Draugkryptan

**Astra Engine · pre-production recommendation · pending review in [#176](https://github.com/tobiasbernting/varldstradet/issues/176)**

Choose **Godot 4 with typed GDScript, native clients and a headless Godot session server** for the first authorized proof. Retain a narrow TypeScript service for identity and durable records. Sharing the controller, collision imports and moving platforms between client and authority removes a major source of discrepancies. An integrated scene editor gives Sol and level authors a way to inspect clearance, rig sockets and sightlines together. This choice adds a second runtime and a port of gameplay rules. It depends on families being able to install the game.

**Decision rule.** If Tobias requires zero-install browser play, lead with Babylon.js and a shared TypeScript movement kernel using Rapier WASM on client and server. If native performance or content throughput fails after one bounded tuning pass, compare Unity URP on the identical route. Require the [same measurements](performance-budgets.md) before adoption. No candidate has passed a project benchmark. No migration or prototype is authorized.

## Confirmed inputs

The [vision, pp. 3, 8–9, 12–18](https://github.com/tobiasbernting/varldstradet/blob/138ea92705da4b8ce4e0c36a6614f6f33edd72dd/illustrated/v2/playtest/5b9ff15/Varldstradet-World-Vision.pdf) calls for looking back at home, a continuous three-height crypt, host chapter with persistent personal discoveries, visible gear and a physical tablet test. Its concept paintings establish direction. They provide no geometry or timing measurements.

| Inspected snapshot | Evidence and consequence |
|---|---|
| [main fbe4c05](https://github.com/tobiasbernting/varldstradet/tree/fbe4c050ee841fe21f6328ad3aa915e6cb40ddda) | README and packages/server/package.json describe the browser game, Node, ws, Drizzle, Postgres and Vitest. Use as reference and source of service tests. |
| [v2/wow-lite 75f5fc8](https://github.com/tobiasbernting/varldstradet/tree/75f5fc804a50a21dd3a6129847439250ac574566/packages) | shared/src/zones.ts uses tile doors and a 40-tile view. shared/src/protocol.ts sends x,y and facing to server/src/game.ts and applyMove in shared/src/sim.ts. server/src/db/schema.ts stores typed JSONB. A bridge and a path below it need separate support surfaces, visibility and hit tests. |
| [Illustrated proof ea89408](https://github.com/tobiasbernting/varldstradet/tree/ea894086b6bb8ebb6317985dbdbbea1a9b0e3631/illustrated) and v2 clientljs/src/illustrated/world.ts | Original client integration and Canvas2D sprite drawing. Audit portraits, Swedish text, sound and icons for rights and resolution. Painted layers cannot supply a rear-view rig. |
| [m5c-runs-client 23462ba](https://github.com/tobiasbernting/varldstradet/blob/23462bab9950d487e3d6f5c1075c57244455b029/packages/godot/scripts/actor.gd) | A Node3D actor uses directional billboards. Review API and tooling experience with Opus. A working skinned hero or authoritative 3D controller remains unverified. |

The designated planning branch was published from v2 at 75f5fc8 during review. These findings are independent of the requested Opus audit.

## Comparative assessment

Columns assume a small family party. “Extend” keeps the illustrated client and tile simulation as the main runtime. Selective reuse of services is possible with every option. Entries describe expected engineering work, subject to version and device validation.

| Requirement | Godot 4 | Three.js + TS | Babylon.js + TS | Unity 6 URP | Extend v2 |
|---|---|---|---|---|---|
| Camera and motor | CharacterBody3D, SpringArm3D plus custom framing | Build orbit, sweep and Rapier motor | Adapt follow camera with Rapier sweep | Cinemachine, CharacterController and custom motor | Replace view and movement |
| Connected distances | Packed scenes and distant proxies | Custom scene graph partitions and LOD | Asset containers, LOD and thin instances | Additive scenes, LOD groups | Reuse realm links, replace tile visibility |
| Terrain and streaming | Mesh tiles, threaded loads, custom residency | glTF chunks, worker decode, manual disposal | Mesh chunks, async loader, explicit eviction | Terrain plus Addressables, activation scheduling | Area loads need redesign |
| Stacked routes | Mesh caves, 3D sweeps | Rapier meshes and links | Rapier meshes and links | Mesh interiors under terrain holes | Planar collision fails overlap |
| Rig and gear | Skeleton3D, AnimationTree, bone attachments | AnimationMixer, custom sockets and fitting tools | Skeletons, animation groups, bone parenting | Animator, Avatar, socket prefabs | Redraws by direction cannot orbit |
| Authority | Same headless project, ENet, custom reconciliation | Node + shared TS/Rapier, custom replication | Same Node model, bypass render physics on server | Dedicated server build, Netcode plus prediction work | Existing ws sessions, replace position protocol |
| NPCs | NavigationServer3D, explicit links and authored states | Recast bindings and custom AI tools | Recast plugin plus authored AI | AI Navigation and authored states | Reuse schedules where separable, replace paths |
| Light, shadow, water, weather | Mobile renderer, baked light, bespoke water and fog | Assemble shadow pipeline, shaders and particles | Integrated shadows, materials, particles, tune water | URP lighting and shader tools, strip variants | Painted effects lack viewpoint depth |
| Desktop and tablet | Native profiling, test driver and heat limits | Browser memory and shader stalls, desktop flexible | Similar browser limits, tune engine features | Strong native tools, measure footprint and heat | Baseline 2D results do not predict 3D |
| Delivery | Signed native builds, WebGL2 Compatibility export requires transport changes | URL/PWA, optional wrapper | URL/PWA, optional wrapper | Signed native, validate web separately on tablets | Existing browser path |
| AI-assisted work | Review typed scripts and text scenes, validate imports in editor | Strong TS checks, need authoring and preview tools | TS checks and Inspector for generated manifests | C# checks, editor serialization needs review | Existing TS tests and art scripts, limited 3D validation |
| License and operations | MIT, native CI and headless RAM | MIT, CDN and Node plus tool upkeep | Apache-2.0, CDN and Node | Proprietary eligibility and seat review, build workers and hosting | Audit dependencies, high cost of parallel renderers |
| Automation and diagnostics | Headless scenes, profiler, custom input harness | Vitest, Playwright, browser GPU traces | Same plus Inspector | Test Framework, Profiler, device builds | Existing Vitest and browser flows cover old semantics |
| Reuse | API, data, test vectors | TS rules and services | TS rules and services | API, data, translated fixtures | Most source retained initially, spatial coupling remains |

Babylon leads the web alternative because integrated inspection, animation and scene facilities reduce editor work compared with Three.js. Three.js becomes attractive if the team already owns equivalent level and rig tooling. Unity offers the strongest integrated terrain and camera alternative, at the price of editor, licensing and C# transition review. Extending v2 through a second renderer still leaves two incompatible movement models. Preserve the playable branch as a reference.

Before locking versions, check [Godot server exports](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_dedicated_servers.html), [web limitations](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html), [Godot license](https://godotengine.org/license/), [Three.js](https://github.com/mrdoob/three.js), [Rapier](https://rapier.rs/docs/), [Babylon.js](https://github.com/BabylonJS/Babylon.js), [Unity plans](https://unity.com/products) and all add-on licenses. Record exact versions, notices, seat eligibility and dated quotes. No subscription price or store approval is assumed.
