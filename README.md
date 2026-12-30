# Gully Rush · Night Shift

[Play in your phone browser](https://gully-rush.glossyflare1025.chatgpt.site/night-shift). Choose **Host game**, enter a nickname and pick a city and mode. Colleagues can scan your QR, open the invite or type the code in **Join game**. No accounts or installations. Landscape gives the widest view.

## Night Shift

Tap Night Shift for solo play or host it for 2–8 riders. The six story chapters remain available. Each job draws from 18 scripts, seeded street layouts and changing weather. After the first stop, a radio call offers an alternate second objective for 45 XP. Reach the finish for streak bonuses or file early in the pause menu to keep stop credit.

With three or more riders one hidden traitor has two sabotage charges. Jam a stop for 18 seconds or cut the GPS for 14 seconds once per job. Two different crew members can restore navigation early. Compare private traces and jam locations, call out suspects and vote. Two votes and a unique lead expose the insider. A correct vote earns 40 XP. A traitor who uses sabotage and escapes earns 65 XP. Smaller groups solve radio mysteries instead.

Vote between two fresh jobs. Ties are random. Timers keep the room moving even after a failed job. Late arrivals watch until the next briefing. Solo XP and the next briefing stay on the device. Room scores last for the session.

The shared state machine lives in `public/shift.js`. Only public map seeds travel to every browser. The server filters ballots, traces and role information separately for each rider. Night Shift uses 108–130 city blocks, longer legs and a fixed 2048-pixel terrain texture to limit memory use. Quick race keeps the original 64 blocks. The generated districts are fictional and reuse scenery to keep downloads small.

## A good first session

- Try **Quick race** in Jaipur against three computer riders. You have 110 seconds to collect the case, cross the relay and deliver it.
- With colleagues, start **Team relay**. Tap the minimap to call a stop, split up and light all six beacons in 125 seconds. Everyone wins together.
- **Street race** ranks 2–8 players by delivery time, then stops cleared, distance to the next stop and join order. **Sabotage** needs 4–8. A hidden rider has three 18-second jams. Jump on entry to dodge. After a jam, votes from 60% of the other players stop further jams. The saboteur must finish while fewer than half of the others finish.
- **Office Cup** accepts up to 100 entrants. Heats of eight or fewer run simultaneously. The top half in each heat, rounded up, move to another city after a ten-second break. One final decides the winner. Finishers and eliminated players can spectate.
- **Story missions** follows an office cricket broadcast across Delhi, Gurgaon Cyber City, Jaipur, Bengaluru, Chandigarh and Mohali. Play any chapter. **Free ride** has no clock. The places are real, the street plans are fictional.

## Controls

Push the left stick up to move and sideways to steer. Hold Gas or Brake, drift through corners, jump barriers and use boost on straight roads. Drag to look. Tap the camera for helmet, high or chase views. Switch to Foot for walking and strafing, swipe to turn, or sprint using Boost. To scan, brake inside the ring and tap Scan. The pause menu includes Unstick and Performance graphics. Multiplayer clocks keep running.

Keyboard controls are WASD or arrows, Space to jump, Shift for boost, X to drift, F to switch, Q/R to strafe, E to scan, C for camera, M for map and P to pause.

## Run and explain it

Use Node 22.13+ or 24. Run `npm ci`, then `npm start`. Open http://localhost:3000 or use your computer’s LAN address on every phone on the same Wi-Fi. Host from the LAN address for a working QR. The Node server uses WebSockets and in-memory rooms.

- `public/rules.js` defines districts, objectives and movement in 50 ms steps. The phone predicts motion immediately. The server replays bounded input frames and ignores duplicate ticks. `engine.js` handles rankings, team progress and private roles.
- `public/streets.js` projects textured walls and roads into Canvas. `public/bike.js` renders articulated meshes. This hybrid approach works without WebGL. Automatic detail adjusts the pixel workload independently of gameplay.
- The live Worker uses HTTP polling and a D1 binding called DB. Each rider has a separate progress row in ordinary races. Secret games share room state with revision checks. Network delay can affect remote riders. Nicknames and room state are temporary. Personal bests and settings stay in the browser.

Run `npm test` for gameplay and `npm run build && node verify.js` for the packaged Worker with local SQLite. The 100-player Cup is a simulation. Physical device speeds and full-office network capacity remain unverified.

Art uses original generated scenery and textures, custom models and synthesised effects. Inter and Barlow Condensed licences are included.
