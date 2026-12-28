# Sultan Chronicles
## A ruler’s handbook

Eight Sultanates share a map. You can build a trading power, defend a mountain frontier, establish island ports or fight for territory. Your people also have a history. Name your settlements, write about your rulers and heroes, and record why a border or alliance matters.

**The central decision is how much army to keep free.** Available troops defend your homeland, determine how far you can expand and count toward your final score. Sending your best army overseas can make a small attack at home surprisingly dangerous.

This guide describes the shared game's rules as checked on 28 December 2026. All times are real time. Distances are pixels on the 1,790 × 1,342 map and stay the same at every zoom level. The numbered sections explain play. The final reference gives exact calculations and known exceptions for players and AI assistants.

[Opening](#1-your-first-expedition) · [Building](#2-building-a-realm) · [Expansion](#3-expansion-and-time) · [Terrain](#4-terrain) · [Fleet](#5-ships-and-overseas-settlement) · [Diplomacy](#6-diplomacy) · [Combat](#7-opening-and-defending-a-front) · [Peace](#8-ending-a-war) · [Bots](#9-when-players-leave) · [Scoring](#10-ending-the-match) · [Reference](#11-calculation-reference)

## 1. Your first expedition

1. **Choose a Sultanate.** Guests can read the atlas. Sign in as your realm and enter its ruler key if requested. Select the realm name on the map to inspect its profile and strength.
2. **Find your homeland.** Start inside your color. If a new realm has no territory, use **War → Expand** to place its first claim. Publish the change.
3. **Build two cities** on owned inland sites through **Infrastructure**. Leave room for a road between them. Place a stronghold near the approach you most want to defend.
4. **Connect the cities, then connect the fort.** Three sites and two routes qualify for the network bonus. At Trade Level 1 those routes also open your third city slot.
5. **Expand toward a coast.** Use short strokes and publish them. If your expansion allowance runs out, improve your economy or let earlier claims age out. If your city slots run out, build routes or earn Trade XP.
6. **Build a port on your shoreline.** Connect it to the rest of your realm. With four sites you need three routes to keep the network bonus.
7. **Open War → Fleet.** Choose your port, select another port or tap a destination near an island, check the ETA and allocate a crew. Leave enough troops at home.
8. **On arrival, decide how much land you want.** Choose **Build port here** for a small foothold or **Occupy land** for a larger advance. If a foreign ruler owns the shore, you need to win it in war first.

**A worked opening.** With two cities and one road, no other modifiers and no troops deployed, you have 340 base army, +20% supply and +15% army. That gives 469 available troops and a 23-dab allowance. Add a fort and a second road and you reach 688 troops, 34 dabs and three city slots. Building another site without adding a link can temporarily cost you the network bonus.

### Your realm’s story

Use **Realms** for the ruler and culture, **Lore & heroes** for biographies and stories, and the **Chronicle** to read recent publications. Heroes and stories have no required map position. Buildings and regions can carry their own names and lore. The atlas also supports custom realms, up to 100 realm IDs including the original eight.

Use the dedicated War and Fleet controls for orders. The game reads orders and diplomatic records from their titles and text. Rewriting those records as ordinary stories can change how the game interprets them.

## 2. Building a realm

| Asset | Placement | Base army | Supply | Other value |
|---|---|---:|---:|---|
| City | Owned inland ground | +100 | — | More fort and port slots, final score |
| Stronghold | Owned inland ground | +80 | — | Strongest local defense |
| Port | Owned shoreline | +50 | — | Departure point for expeditions |
| Road | Land route | +40 | +10% | Network link, city slots |
| Shipping lane | Water route | +60 | +15% | Network link, city slots, trade and faster sailing |

Everyone starts with **100 base army**. Routes are drawn point by point. A straight line between two legal endpoints can still be invalid if it crosses water or cuts through land. Add turns around obstacles. Curved routes are checked along the curve. Shoreline endpoints are allowed.

### Construction limits

**Buildings have simultaneous ownership caps. There is no fixed number of cities you may build each season.** Expansion uses a separate time limit. Adding territory gives you building space. It does not directly raise the city cap.

| Building | Current cap | Absolute maximum |
|---|---|---:|
| Cities | 2 + floor(Trade Level ÷ 2) + floor(routes ÷ 2) | 20 |
| Strongholds | 1 + ceil(0.75 × cities) + active wars | 20 |
| Ports | 1 + floor(cities ÷ 2) + floor(Trade Level ÷ 3) | 15 |

Round each term separately. Floor means round down and ceil means round up. Both sides of an active war count it for fort slots. If your cap falls, existing buildings remain, but you need spare capacity to add another.

### Connections and isolation

Count cities, strongholds and ports as **sites**. Count roads and shipping lanes as **routes**.

| Condition | Army | Supply |
|---|---:|---:|
| At least 2 sites and at least as many routes as sites minus one | +15% | +10% |
| At least 3 sites and no routes | −10% | −15% |
| Anything else | — | — |

The game counts route records. It does not trace whether every site is physically connected. Build useful links anyway, especially lanes that your ships can use.

## 3. Expansion and time

| Clock | Real time |
|---|---:|
| Month | 1 minute 40 seconds |
| Season | 5 minutes |
| Year | 20 minutes |
| Full casualty recovery | 5 minutes from each loss |

The calendar starts in 1500 and cycles through spring, summer, autumn and winter. **Your expansion budget looks back five minutes.** If you publish four dabs at 12:03 and two at 12:04, the first four stop counting at 12:08 and the other two at 12:09. A new calendar season does not clear both together.

A **dab** is one circular brush mark. A dragged stroke can place several. An ordinary expansion dab has a 28 px radius. One stroke allows up to six dabs. The full rolling allowance is 6–140 dabs, based on available army and diplomatic bonuses.

- Stay within 52 px of existing territory or earlier marks in the same draft. The first claim is exempt. This is a proximity check. Use a ship to cross water or reach a separate island.
- **Expand** claims unowned ground. An overlapping brush edge does not transfer a neighbor’s land. Use a military front to take occupied territory.
- Every five recent counted dabs cost 1 percentage point of army, up to 30. Every ten cost 1 point of supply, up to 20. These penalties fade as claims age out.
- Automatic fronts recorded with a landing ID are exempt from this manual budget. A small port foothold is an ordinary claim and can count toward it.

## 4. Terrain

Paint terrain inside your realm. A terrain layer changes realm supply, while its position changes the protection of nearby defenders. Adding physical land is a separate administrator tool. Save new land before placing buildings on it.

| Terrain | Local armor | Realm supply |
|---|---:|---:|
| Mountains | +30% | −8% |
| Hills | +15% | −2% |
| Rainforest or jungle | +14% | +3% |
| Swamp or marsh | +12% | −5% |
| Snow or tundra | +10% | −5% |
| Pine, oak or autumn woods | +10% each | +3% each |
| Desert | +8% | −5% |
| Grassland or meadow | 0% | +6% |

Supply counts each saved terrain layer once, regardless of painted size. Combined terrain supply is limited to −20% through +25%. For armor, each distinct terrain type counts once if a dab center is within its radius plus 24 px of the battle point. Painting more mountains on the same pass does not multiply its mountain armor.

**Practical choice.** A mountain fort is hard to assault, but the mountain reduces supply for the entire realm. Grassland behind the frontier can offset part of that cost.

## 5. Ships and overseas settlement

A port is a building, a shipping lane is a persistent route, and a ship is a voyage with its own crew. A lane is optional for exploration.

### Sailing and trade

- Launch only from a port belonging to your realm. A destination can be another realm’s port or a custom map point. Arrival alone grants no territory.
- Open water runs at **80 px/min**. A qualifying lane runs at **160 px/min**. A 400 px trip takes about five minutes in open water or two and a half minutes entirely on a lane. Minimum voyage time is one minute.
- The planner considers lanes with an endpoint within 95 px of departure, in either direction. It can leave the lane early. It looks for at least 20 px of lane travel and accepts a route within 15% of the straight-line travel time. Use the displayed ETA for mixed trips.
- You may send zero troops to explore. Occupation needs at least one. Embarked troops remain committed after arrival until released. Each ship still at sea during a war costs 5% supply, capped at 20% total.
- Each shipping lane produces automatic merchant traffic and roughly **1 Trade XP per minute**. Each arrived voyage adds **25 XP**. Each successful cargo raid adds **15 XP** to the trade display. Trade Level starts at 1 and increases every 100 XP.
- XP is calculated from current records. Editing a lane resets its age and removing a voyage can remove its contribution. Building caps use lane age and arrivals only, so raid XP can make the displayed level higher than the building calculation.

### What to do when the ship arrives

| Situation | Action | Result |
|---|---|---|
| You want a harbor only | **Build port here** | On an unclaimed shore, saves one 24 px foothold and opens the port editor. You still need a port slot and valid shoreline. Canceling the editor can leave the foothold. |
| You want an island or inland territory | **Occupy land** | Finds nearby reachable land and spreads automatically. You cannot choose the final outline. |
| A foreign ruler owns the shore | Declare war, then **Occupy land** | Fight the local defense. Build a port once you own the coast. |
| Your landing needs more troops | **Reinforce** | Send available troops directly from home. |
| You want the crew back | **Recall** | Removes the voyage and releases surviving troops. Finish an active landing first. |

The planner searches for a landing point within 220 px. It spreads in 20 px steps over connected land, avoiding unrelated foreign territory. A settled expedition can make follow-up attacks against active enemies. It cannot repeatedly collect neutral territory from the same landing.

### Naval combat

During active war, use **Battle** against an enemy ship within 160 px. The larger crew wins. The smaller ship sinks and its troops enter recovery. Equal crews draw and both ships remain. Naval victory gives no territory. To take a coast, land troops.

Enemy merchant traffic within the same range can be raided for cargo. Your entire realm shares a **10-minute cooldown per enemy lane**. Sending another ship does not reset it.

## 6. Diplomacy

In **War → Offer treaty**, choose a partner, type, duration and terms. The recipient accepts or rejects. The proposer can withdraw a pending offer. Pending offers grant no bonuses. The default term is four seasons, and players can choose 1–12 seasons (5–60 minutes).

| Accepted treaty | Benefit to each side | Cost to each side |
|---|---|---|
| Trade treaty | +25% supply | −10% army |
| Peace pact | +15% supply | −15% army |
| Military alliance | +20% army and calls to arms | −15% supply |
| Tribute / border pact | +8 expansion dabs | −10% supply |

Active treaties stack. A normal declaration of war is blocked while an accepted, unexpired treaty with that target remains active. Expiry ends its modifiers. The proposer can revoke an accepted treaty early, so the selected duration is not an irrevocable guarantee.

**Custom exchanges.** The army slider moves up to 300 troops in steps of 10. Supply moves up to 50 percentage points in steps of 5. Positive army sends troops to the partner. Positive supply brings supply to the proposer. A nonzero slider replaces the preset army and supply percentages with the negotiated exchange. The treaty type’s expansion adjustment still applies.

**Calls to arms.** An ally can join against a common enemy. Joining creates a separate allied war with its own score and peace process. Check your obligations before joining. The allied entry path does not perform every treaty check used by a direct declaration.

## 7. Opening and defending a front

### Launch an attack

1. In **War**, declare against a different realm. A current war or pending ceasefire with that opponent blocks a duplicate declaration. Each active war gives both sides +10% army and −20% supply, capped at +30% and −40% respectively.
2. Choose **Land front** on the war card. Either side may attack. The realms must share a border. If they are separated by sea, send a fleet.
3. Tap **enemy land within 45 px of your own land**. The approach must cross land. Keep your own active fronts at least 50 px apart. The game checks for a shared border separately, with about 20 px of tolerance.
4. Read the local defender count, nearby forts and armor. Try another approach before committing if the first one is too costly.
5. Allocate troops and launch. The initial suggestion is about a quarter of your available army. The game checks the latest available force before accepting the order.
6. Watch the front. Use **Reinforce** on an outgoing attack or **Reinforce defense** on an incoming one. Each draws from available reserves. Reinforce early.

### How many troops defend a point?

The game draws a fraction of the defender’s **currently available** army. It starts at 20%. Count the defender’s buildings within 120 px of the battle point.

| Nearby building | Additional share drawn | Armor added |
|---|---:|---:|
| Stronghold | 8 percentage points | +20% |
| City | 4 percentage points | +5% |
| Port | 2 percentage points | +5% |

The initial draw caps at 45% and rounds up. Terrain adds armor separately. Multiplying defenders by the armor factor gives their effective strength. **The attacker must exceed that strength after losses. A tie holds the border.**

### Example — attacking a fortified hill

A defender has 500 available troops. One stronghold and one city cover a hill.

- The draw is 20% + 8% + 4% = 32%, so **160 troops** defend.
- Armor is 20% + 5% + 15% = 40%, so the opening defense is equivalent to **224 troops**.
- With 260 attackers and no reinforcements, the first exchange costs 18 attackers and 14 defenders. At ten seconds, cumulative losses reach 35 and 27. The remaining 225 attackers beat 133 × 1.40 = 186.2 effective defenders and begin advancing.
- That is an intermediate result. Further attrition can occur during the advance. A second approach outside the fort’s range would face fewer troops and less armor.

### What happens next?

A hostile front has a ten-second opening combat period. Exchanges occur every five seconds, up to six while the order is unresolved. A winning advance reveals one more mark every 0.9 seconds. Neutral occupation skips combat. Orders are checked again before publication. A changed border, an ended war or a duplicate landing can cancel the claim.

Captured cities, ports and forts transfer when their map points fall inside the conquered area. Terrain layers use their label anchor or middle brush point. Roads and shipping lanes are not on the automatic capture list. Land survivors return when the order closes. Ship survivors remain with their expedition.

Battle casualties recover gradually over **five minutes per loss event**, even while offline. After two and a half minutes, half of an isolated loss remains. Troops still on ships or defending another front are committed, so waiting for recovery alone will not release them.

## 8. Ending a war

Every successful territorial battle starts with **5 war points (WP)**. Add the following for each captured building.

| Capture | Extra WP |
|---|---:|
| Port | 20 |
| City | 30 |
| Stronghold | 40 |

A push taking one city and one fort earns 75 WP. A later port capture earns 25 more. At **100 WP**, use **Claim victory** to impose terms. The campaign timer shown on a war card is one season from its latest update. Its expiry does not end the war.

**Surrender** can enable victory earlier. One side must lose at least half its estimated starting cities and take at least 30% of its estimated starting army in casualties, with minimums of one city and 50 troops. The game estimates starting cities from current cities plus recorded losses, and starting army from current capacity plus cumulative casualties, with a minimum starting estimate of 100. The winner still chooses terms.

**Negotiated peace** is available before victory. Propose white peace, either side’s victory or a truce/border agreement. A proposal immediately suspends fighting. Acceptance closes the war. Rejection resumes it. Written promises do not automatically apply the victory modifiers below.

### Imposed settlements

These modifiers last one game year, **20 real minutes**. Captured property stays with its new owner unless later transferred or retaken.

| Settlement | Winner | Loser |
|---|---|---|
| Unconditional annexation | +60 dabs and access | −10% army and supply |
| Tribute and free access | +25% army and supply, access | −25% army and supply |
| War reparations | +20% supply | −20% supply |
| Vassal tribute | +10 dabs | −15% army |
| Demilitarization | +15% army | −25% army |
| Trade monopoly | +25% supply | −15% supply |
| Magnanimous peace | +10% supply | No penalty |

Access relaxes a territory-painting check. It does not automatically redraw borders, hand over every remaining city or grant a port on foreign ground.

## 9. When players leave

Bots run in open game clients. The first eight realms become eligible after **three minutes without a human record update** and **one minute since their last bot action**. A client checks roughly every 45 seconds, skips its own signed-in realm and pauses while busy or editing. It performs at most one successful bot action per check.

Bots prioritize incoming treaties, peace decisions, roads, shipping lanes, cities, strongholds, ports, expansion and finally diplomacy. They accept incoming treaty offers, can accept a ceasefire below 75% available capacity and seek peace below 35%. They favor alliances during war, trade below +20% supply and border pacts after spending 70% of their allowance.

Activity is inferred from saved changes. Simply watching the map may look like inactivity to another client. If everyone closes the game, bot decisions stop. Time-based travel, recovery and treaty expiry are recalculated when play resumes.

## 10. Ending the match

Open **War → Match control**. Four distinct realm votes conclude the match. The Sultan of Hildegar can end it directly. The top three appear on the podium.

**Score = round(10 × claimed-land percentage + available army ÷ 40 + 25 × cities + 60 × wars won).**

Land is your share of all claimed pixels, rounded to one decimal place. Unclaimed territory is outside the denominator. A recorded winning settlement counts as a war win. Ports and forts contribute through military strength and control. They have no separate scoring term.

For example, 25% of claimed land, 800 available troops, four cities and two recorded wins give **490 points**. A player with less land can win through cities and campaigns.

The results screen computes standings from current records. **Restart match** clears the conclusion and votes and resumes the existing world. It does not reset territory or buildings. The V1 replay shows 294 archived entries in time order. It cannot reconstruct deleted records or every intermediate edit.

## 11. Calculation reference

Use this section to check a plan or give an AI the inputs it needs. Treat missing information as unknown. An army label alone is insufficient to predict a battle.

### Army and expansion

1. Add the base army contributions in Section 2 to 100.
2. Sum supply from routes, network, terrain, treaties, wars, expansion strain, settlements and ships. Limit the total to −50% through +120%.
3. Sum army modifiers from network, treaties, wars, expansion strain and settlements. The minimum is −55%. Treaty contributions are bounded separately at −40% to +80% supply and −40% to +60% army. Settlement totals are bounded at −40% to +50% supply and −40% to +40% army.
4. Capacity = max(50, round(base × (1 + supply/100) × (1 + army modifier/100)) + flat exchange troops).
5. Subtract crews, land deployments and guards. Never go below zero. Then subtract recovering losses, limited to the smaller of remaining troops and 95% of capacity rounded down.
6. Allowance = round(available troops ÷ 20) + treaty dabs + settlement dabs, limited to 6–140. Subtract counted dabs from the last five minutes to find what remains.

### Front calculations

For each exchange, use surviving attackers A, defending troops D and armor factor M = 1 + armor/100. Compute both sides from the same pre-exchange counts. Skip the exchange if either side is empty. Cap losses at the troops present.

- Attacker loss = ceil(min(0.13 × A, 0.07 × D × M) + 0.008 × A).
- Defender loss = ceil(min(0.13 × D, 0.07 × A ÷ M)).
- Timestamped reinforcements count only in exchanges they have reached. The front uses its recorded defenders and armor once launched.

For automatic expansion, let B = max(0, committed troops − 20). These are planning ceilings. Terrain and ownership can reduce the actual result.

| Order | Reach in px, maximum 420 | Maximum marks |
|---|---|---|
| Land | 220 + round(B ÷ 5) | min(180, 18 + round(B ÷ 6)) |
| Ship | 220 + round(B ÷ 4) | min(200, 48 + round(B ÷ 5)) |

The land preview initially uses the base plan. The final check uses the force on the order. Each automatic mark has a 20 px radius. The 45 px rule governs where you can **start** a land attack, not the depth of the advance.

### Current implementation limits

- Local defense calculates up to 75% armor, but the saved-order reader rejects values above 50%. A heavily fortified front can fail to resolve. Do not assume the game silently lowers that value to 50%.
- The handbook inside the game still shows some older timers and ship speeds. The calculations above follow the game logic. Recovery uses five minutes even if an estimated rate looks slower.
- Match conclusion records a result without freezing every game action. Agree to stop issuing orders when the vote passes. The standalone Node server can reject the first match vote as an unknown record.
- For an exact battle estimate, supply the two realms, active war, target, defender’s available troops, nearby sites, terrain, committed attackers and reinforcement times. For a building plan, supply site and route counts, current trade sources, active wars and recent claims.
