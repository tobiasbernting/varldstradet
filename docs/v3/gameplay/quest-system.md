# Quest system | Author a question and its consequences

**Design proposal for Astra Director.** The [six examples are approved for planning](https://github.com/tobiasbernting/varldstradet/issues/177#issuecomment-7869712226) as paper designs drawn from World Vision §§07–11. No existing quest is edited. V2's kill and collection counters remain useful for optional hunts.

## Authoring contract

An adventure is a set of facts, rules and authored responses. The journal presents what the hero knows. Tracking a lead never activates the underlying world or erases another lead.

| Author supplies | Required meaning |
|---|---|
| Identity and question | Stable adventure and revision, local people, place, question, Swedish copy references and spoiler limits. |
| Leads | Each sign, conversation or discovery that can introduce the question, including facts learned before meeting the giver. |
| Conditions | All, any, or absence of named facts with explicit scope. Distinguish once learned from currently held, and shared access from personal completion. |
| Actions | Reference existing verbs such as inspect, speak, ring, move, latch, escort, protect, trade or travel. Specify targets, location, permitted actors, warnings and feedback. |
| Outcome | Named change, contributors, prerequisites for personal credit, exclusivity, consent, retry point, reward key and what the player can see or do afterward. |
| Return | Changed routine, dialogue or route, follow-up condition, alternative when an NPC is missing, summary and up to two leads. |

On load or discovery, evaluate relevant conditions against existing facts. After a validated action, evaluate only rules that read the changed facts. Apply mutually exclusive outcomes once, then evaluate newly enabled consequences until stable. Explicit player choices break ties. Reject circular self-awards and conflicting writes at review. Temporary actions may repeat, permanent knowledge survives a reset. Use a stable hero + adventure + outcome reward key across content revisions. A renamed clue needs an explicit compatibility mapping.

A designer combines existing verbs and conditions without a quest-specific engine handler. For example, a bell and a falling rock can both emit a sound at a place. A listener decides how to respond. A genuinely new physical behaviour such as buoyancy needs a separately reviewed reusable capability. Content cannot run arbitrary scripts or grant its own credit.

## Six worked adventures

### Rescue — Who is stranded below the bridge?

A waving boatman or a report at the quay exposes the same danger. Move the counterweight to hold the crossing **or** distract the patrol while guiding him along the bank. Combat can buy time. Success requires the boatman at shelter. If the route closes, he retreats to the last refuge and can retry. Record the rescue for eligible guides and protectors. He now staffs the landing and offers passage. If villagers resolve the flood first, offer a later safe crossing opportunity without false rescue credit.

### Investigation — Why are there wet tracks at a sealed tomb?

Any of tracks, Ylva's account or the bridge lantern opens the question. A previously inspected mailbag permanently records its seal. Compare it with the well cover, trace the bell using moving vanes, or ask the boatman. Any connection reveals an entrance. Multiple clues add context to the letter. Walking into the well unaided also records the entrance. A later conversation recognises it, even if the bag has left the inventory. No repeated pickup or prescribed interview order.

### Environmental puzzle — What can lift the grate?

Inspect the chute to see its flow. Position a skiff under it. A weighted skiff raises the grate, allowing access to a drain. Latch it to expose the dry route. A solo player can leave the controls. Both sides have a reset that returns the skiff and water together after occupants reach safe ground. A guest operating the reset cannot strand a partner. The dry channel gives a second refuge in the Hall. Knowing the mechanism survives a wipe.

### Escort — Can supper reach the ridge inn?

During the flood, meet the miller's daughter at the mill or along her diversion. Choose the woods or ridge at a fork. Scout a path, lure wolves away or defend the mule. At each refuge save the group's last safe leg for this event. A distant guide causes a wait, a blocked path offers regroup or detour. If the party leaves, the ordinary delivery schedule resumes. Arrival with supplies enables supper at the inn that evening. Record the remembered delivery independently of tonight's service.

### Discovery — Where does the aqueduct lead?

A visible broken arch suggests a detour without an offer. Reach the overlook by the woods or an exposed low-water trail and examine the matching mason's mark. Confirm the correct ledge, excluding travellers in the tunnel below. Record the sightline and a sketch pointing back to the mill. High water leaves the woods available. After the forge, the hammer signal reveals a path from this familiar point to the archive. Revisit changes access without paying first-discovery XP twice.

### Branching dungeon — Can the courier leave Draugkryptan?

| Place | Rule and choice | Consequence |
|---|---|---|
| Hill tomb or village well | Both enter one traversable space. Look down from the gallery or approach safe Bell Court. | Save at court. Ring safely and see ripples and brass vanes redirect a patrol even when muted. |
| Burial houses **or** lower sluice | Use lures and read crests for the watchman's call, or solve the skiff puzzle. | Either reaches the gatehouse. The call hastens a lure, the dry channel adds refuge. Both earn an optional letter. |
| Gatehouse | Draw Gravväktaren into the capstan or break its guard, then release the bridge. | Open a physical loop to court and commit the bridge checkpoint immediately. Leaving now preserves the shortcut. |
| Hrolf's Hall | A forecast blow can break a chain at a bell. When a bell is silenced, use the other or stagger and release by hand. | A solo lever latches. Friends can divide jobs. Brace the crank or defend the courier until the boat crosses. Victory follows safe passage. |
| Docks and home | Open lift, ladder and ferry on the walk out. | Return via ferry without repeating Hrolf. After the foundry, bring a bell to the archive. A remembered fight is optional. |

A wipe returns the party to the bridge, restores chains, props, hazards and boss together, retains knowledge and never removes gear. After two failed attempts offer an optional sketch showing bell and chain, then explicit help on request. Allow retreat on foot. Target 30–45 minutes for a first descent, subject to observation.

## Editorial and verification pass

- Walk each entrance with each route alone, then both. Check clue-first, out-of-order arrival, forgotten item, absent NPC, reset from either side, late join, disconnected helper and duplicate reward delivery. Every required outcome needs a solo path for every class.
- Flag unreachable outcomes, mandatory cycles, missing cue alternatives, missing safe exits and an exclusive choice without a fallback. Reject mandatory opening kill quotas. Across each three consecutive story goals vary both primary action and consequence, including across branches.
- In a blind hour ask what changed, who benefited and how to get back. If players recall only counts, revise the adventure before adding more. Give Sol the facts and cue requirements and Astra Director the route and consequence review.

## Content review for household play

Director chapter 08 requires three independent signs for each story question. For the crossing use the envelope, tracks or lantern. The stranded living boatman can return to work even while the dead courier still needs passage. Keep their outcomes separate. Preserve the letter through skipped conversations until delivery. Record who crosses first for the inn account.

**Proposed author worksheet.** For each solution name the participating roles, location and support, accepted evidence, shared result, individual grants and rollback boundary. A ringing bell records its operator when the patrol actually diverts. A sluice records its operator when the channel opens. Both qualify for the same crossing once when the boat passes. Neither grants the other route's discovered clues. A player who only saw the ping qualifies for neither contribution.

**Review test.** Swap bell for a rock with the same sound response and change the rescue witness without changing the completion rule. Trace both permutations from each entrance, including prior knowledge and a returning helper. Reject missing anchors, reused reward identities across unrelated outcomes, an unavailable witness with no fallback, mandatory simultaneous solo input or a rule tied to a particular hero class. Engine should identify any missing reusable verb or validation step before estimating a new adventure. Sol receives stable cue and Swedish text references. Director accepts narrative meaning.
