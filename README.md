# Blindside

A one-screen strategy game with fog of war, for phone and computer. Send your units where the enemy isn't looking, and destroy their base.

Play: https://www.jchan.me/blindside/

- **One unit**: every unit is the same; it's all about where you send them.
- **Counters**: fire burns leaf, leaf drinks water, water puts out fire. Your base makes one colour at a time and gets faster the longer it stays on it, up to 80%, so an even mix is the slow choice. Theirs does the same: the buttons count what you have seen of their army, so scout, then build what beats it.
- **Openings**: your base does one thing at a time, and the other side can't see which: **Army** (units now), **Economy** (workers, so everything is built faster later) or an upgrade (**Long guns**, **Armour**, **Swift**). Rushing tends to beat economy, economy tends to beat upgrades, and upgrades tend to beat rushing. Get a unit in sight of their base to see what they are doing. Losing a heart costs two workers but brings free units, as in every mode.
- **Secrets**: three times a match both sides secretly pick one of the same three cards, such as Ghosts, Boom or Base guns. You learn what they took by meeting it.
- **Eyes**: stand on one to take it and light up the area around it. When the clock runs out, whoever holds more eyes wears the other base down, so sitting at home loses.
- **Fight or retreat**: every order is an attack-move: units stop to fight what they meet on the way (yellow path). The one exception is worked out for you: drag units that have an enemy close by away from it, and it is a retreat (white path, marked RETREAT before you let go). They run without stopping, and go back to fighting as usual once nobody is close.
- **Controls**: four profiles to try, switched from the menu or the pause screen (or open the page with `?ctl=hold`, `?ctl=lasso` or `?ctl=tap`):
  - **Sweep** (the original): drag a unit to move it; units your finger slides over come along, except units already walking somewhere, or when it is a retreat, and a fast flick moves just the one unit.
  - **Hold**: a quick drag moves only the unit under your finger (or all your picks, if it is one of them). Hold a unit until its blue ring fills, then drag, to move your picks or the units touching it.
  - **Lasso**: draw a loop round units, or swipe a line across them, to pick them. Dragging a picked unit moves all your picks; any other unit moves alone.
  - **Tap**: tap units to pick them, then tap where they go. After an order, the next unit you tap starts a new pick. Hold a unit to pick only it. Any drag is a box pick.
  - In every profile: each finger has its own drag, so two thumbs can move two groups at once. Tap the ground or an enemy to send your picks, double-tap a unit for its group, two-finger tap (or the ✕ on the picked button) to drop your picks, and hold one unit while a second finger taps others to add them. Outside Sweep, picks stay picked after an order.
- **Maps** come in four sizes, drawn as text in `maps.js`. In a friend match the inviter's map is used.
  - 6 units: **Crossroads**; **Three Eyes** (three to hold, six units); **Outposts** (an eye by each home, two at the edges); **Twin Peaks** (a hill with an eye at each edge); **Hot Springs** (healing gaps by the middle wall); **Side Doors** (portals from flank to flank).
  - 12 units: **Gold Rush** (mines that speed up building); **Crossfire** (gun towers that shoot for whoever holds them); **Overlook** (a wide cliff at each edge). 30 units: **The Bog** (a slow swamp or the dry way round). 100 units: **Open War**.
  - They all follow what makes Crossroads work: a wall in the middle so you must pick a side, ways that join up again, prizes at opposite edges so one group can't hold them all, and room to fight side by side. `node mapstat.mjs 0` measures the shape, and `node mapsplit.mjs 200 0` checks that an army split over the map beats one kept together. Open War does not pass that yet.
  - **High ground** shoots a third further, sees further, is hidden from below, takes 40% less from below, and is only reached by slow ramps; units holding it never chase down. **Portals**: drop units on one to send them through.
  - In the 30 and 100 unit battles a drag takes the bunch round your finger, not one unit.
- Play against the computer (Easy, Normal, Hard) or a friend: tap **Friend**, send the link, and when they open it you can invite each other to a match. No accounts.

## Guardians: the PC game

Play: https://www.jchan.me/blindside/pc/

A separate real-time strategy game for mouse and keyboard, in 3D with bold ink lines, dusk light and glowing magic. Gather crystal and essence with Tenders, raise buildings, keep under your supply, study upgrades and destroy the other side's base. Fire beats leaf, leaf beats water, water beats fire. Portals, eyes that see far around them, and high ground that nobody below can see up onto.

- **Controls**: click or drag to pick, Shift to add, double-click for all of a kind, Ctrl (or Alt) + number to set a control group, right-click to order, Shift to queue orders, A to attack-move, S stop, H hold, P patrol, Tab for the next kind, F1 idle Tender, F2 or ` whole army, Space for the last alert. Building and training keys follow StarCraft 2's Terran ones: S for a Tender, B S for a Runestone, B B for a Shrine, B R for a Well, Y for the gathering point. A Tender stays and hammers until its building is done; if it is stopped or killed, right-click the building with another. The full list is on the menu.
- Against the computer (Easy, Normal, Hard), which plays by the same rules and sees only what its side can see, or against a friend by link.
- `pc/data.js` holds every unit and cost, `map.js` the battlefield, `nav.js` pathfinding, `sim.js` the rules, `ai.js` the computer; `shade.js`, `models.js`, `world.js` and `view.js` draw it, `ui.js` handles input. `three.js` is the [three.js](https://threejs.org) library (MIT). `node pc/test.mjs 5 2 1` plays Hard against Normal five times; `node pc/nettest.mjs` checks that two copies stay in step; `node pc/buildtest.mjs` checks raising buildings.

## The lab: five other takes

Play: https://www.jchan.me/blindside/lab/

Blindside asks a thumb to steer six separate units, so it keeps growing controls (four schemes, double-taps, two-finger taps). Each prototype in `lab/` starts from one thing a thumb does well, and tests one question. The original game is not touched by any of them; its last version before the lab is tagged `classic-v1`.

| Prototype | The one gesture | The question it tests |
|---|---|---|
| **Feint** | Drag from post to post | Is bluffing more fun than fighting? Army sizes show as "?" until they meet, and a march can be turned back. Both sides train the same number of soldiers, shared over the posts they hold, so losing ground makes you denser, not weaker. |
| **Jinx** | Drag a path, tap Go | Can rock paper scissors be a whole game? Both sides plan in secret, everyone moves at once. No health bars: the right colour always wins. |
| **Floodgate** | Bend a line | What if you never touch a unit? You shape, colour and dam two streams of them. |
| **Warband** | Thumbstick, tap, double-tap | Can micro feel good on a phone? One captain, a band that follows, slow shots you can dodge. Tap a spot to send three to hold it, double-tap to charge. Only the side holding more camps fires, and each hit moves a stone from their fort to yours, so a lead can always be won back. |
| **Linebreak** | Draw a march | What if position decided everything? A squad held from the front can't turn; hits from behind break it. Broken squads run home and come back. |

Each has a trailer that plays itself in the real game (**Watch**), and the same scenes for you to play one move at a time while the match waits for you (**Learn by doing**). Both come from `lessons.js`, run by `reel.js`.

All five play against the computer (Easy, Normal, Hard) or a friend, on the same orders-only connection as Blindside. Each game is a rules file (`x.sim.js`, with its computer player) and a screen file (`x.js`); `main.js`, `stage.js` and `friend.js` are shared. `node lab/test.mjs feint 200 2 1` plays Hard against Normal 200 times; `node lab/nettest.mjs` checks that two copies stay in step.

## How two-player works

Only orders travel between the two browsers, never the state of the battle. Both run the same orders on the same step, and the rules give the same result on every device (`sim.js`, `link.js`). Players connect directly, browser to browser, through [PeerJS](https://peerjs.com) and its free public servers (`net.js`). When the game runs as a Claude artifact, it uses the artifact's live room instead.

## Files

- `index.html`, `main.js`: the page, drawing and controls
- `sim.js`: the rules; `maps.js`: the maps; `bot.js`: the computer player; `sound.js`: sound
- `link.js`: keeps two copies of a match in step; `net.js`, `lobby.js`: finding the other player
- `test.mjs`, `nettest.mjs`: balance and two-player tests; `mapstat.mjs`, `mapsplit.mjs`, `mixtest.mjs`, `opentest.mjs`: maps, production and openings. Run them with `node`

Plain JavaScript modules, no build step. To try it locally, serve the folder (for example `python3 -m http.server`) and open `index.html`. Two tabs of one browser can play each other there; add `?p2p` to the address to use the direct connection instead.
