# Blindside

A one-screen strategy game with fog of war, for phone and computer. Send your units where the enemy isn't looking, and destroy their base.

Play: https://www.jchan.me/blindside/

- **One unit**: every unit is the same; it's all about where you send them.
- **Counters**: fire burns leaf, leaf drinks water, water puts out fire. Scout, then build the answer.
- **Eyes**: stand on one to take it and light up the area around it. When the clock runs out, whoever holds more eyes wears the other base down, so sitting at home loses.
- **Attack-move or move**: every order is an attack-move: units stop to fight what they meet on the way, and the path shows red. Hold the **MOVE** button in the bottom-left corner while you order (Alt or M on a keyboard) for a plain move: they walk there without fighting, shown white. Walking units show a faint line to where they are headed, in the same colours.
- **Controls**: four profiles to try, switched from the menu or the pause screen (or open the page with `?ctl=hold`, `?ctl=lasso` or `?ctl=tap`):
  - **Sweep** (the original): drag a unit to move it; units your finger slides over come along, except units already walking somewhere, and a fast flick moves just the one unit.
  - **Hold**: a quick drag moves only the unit under your finger (or all your picks, if it is one of them). Hold a unit until its blue ring fills, then drag, to move your picks or the units touching it.
  - **Lasso**: draw a loop round units, or swipe a line across them, to pick them. Dragging a picked unit moves all your picks; any other unit moves alone.
  - **Tap**: tap units to pick them, then tap where they go. After an order, the next unit you tap starts a new pick. Hold a unit to pick only it. Any drag is a box pick.
  - In every profile: tap the ground or an enemy to send your picks, double-tap a unit for its group, two-finger tap (or the ✕ on the picked button) to drop your picks, and hold one unit while a second finger taps others to add them. Outside Sweep, picks stay picked after an order.
- **Maps**: all on the Crossroads layout. **Crossroads** is plain; **High Ground** puts the eyes on raised ground that nobody below can see onto unless right next to it; **Portals** has two pairs of portals that take you across the map (routes use them when shorter); **Tall Grass** hides units in it from anyone not right next to them, until they shoot. In a friend match the inviter's map is used.
- Play against the computer (Easy, Normal, Hard) or a friend: tap **Friend**, send the link, and when they open it you can invite each other to a match. No accounts.

## How two-player works

Only orders travel between the two browsers, never the state of the battle. Both run the same orders on the same step, and the rules give the same result on every device (`sim.js`, `link.js`). Players connect directly, browser to browser, through [PeerJS](https://peerjs.com) and its free public servers (`net.js`). When the game runs as a Claude artifact, it uses the artifact's live room instead.

## Files

- `index.html`, `main.js`: the page, drawing and controls
- `sim.js`: the rules; `bot.js`: the computer player; `sound.js`: sound
- `link.js`: keeps two copies of a match in step; `net.js`, `lobby.js`: finding the other player
- `test.mjs`, `nettest.mjs`: balance and two-player tests, run with `node test.mjs` and `node nettest.mjs`

Plain JavaScript modules, no build step. To try it locally, serve the folder (for example `python3 -m http.server`) and open `index.html`. Two tabs of one browser can play each other there; add `?p2p` to the address to use the direct connection instead.
