# Skybreak: Afterburn

[Play Skybreak](https://tylermurry.github.io/skybreak/) · [GitHub Actions](https://github.com/tylermurry/skybreak/actions/workflows/ci.yml)

Fly a fighter over Amber Bay in a five-opponent dogfight. Press Enter to launch on desktop. In Quest Browser, select **Enter VR** and press **A**.

## Development and deployment

Use Node 24.14.0 and run `npm ci`. Start the local server with `npm run dev` and open [Afterburn](http://localhost:5173/?dogfight). The local root opens the original Harbor Circuit. On Pages, use [Harbor Circuit](https://tylermurry.github.io/skybreak/?harbor) to access it.

Pull requests targeting `main` run `npm test` and `npm run build:pages`. Every push to `main`, including a merge, deploys the checked `dist/` artifact to GitHub Pages and verifies the published files. To preview this build locally, run `npm run build:pages`, then `npm run preview -- --base /skybreak/` and open [/skybreak/](http://localhost:4173/skybreak/).

The playtest notes below refer to local captures in `evidence/`, which are excluded from the repository.

## Controls

Run `npm run quest` and open the printed Network URL with `?dogfight` appended in Quest Browser. Select Enter VR, hold the controller comfortably and press A. The first tracked hand position and wrist angle after each fly-in become neutral. The certificate is self-signed. The optional `node scripts/quest-wifi.mjs --wait` starts the game once on a Quest already authorized via wireless ADB. Set QUEST_SERIAL to target one headset and WIFI_INTERFACE to override en0. The launch script does not pair or enable debugging.

| Action | Quest Touch | Desktop |
| --- | --- | --- |
| Launch, pause, resume, redeploy, start new game | A | Enter or Space |
| Move and steer | Hand position and wrist tilt | WASD and arrow keys |
| Vertical loop | Flick down | K |
| Sustained hard bank | Hold left or right, release to level out | Hold J / L |
| Rolling dash | Flick forward | I |
| Center controller | Hold stick click and flick down | — |
| Cannon | Hold front trigger | Hold F or left mouse |
| Guided missile | Tap B on green lock | Tap B on green lock |
| Straight missile | Press B without a lock | Press B without a lock |
| Boost up to 3× | Grip | Shift |
| Throttle | Click stick and push hand forward or pull back | E or Q |
| Return to title | Restart the session | R |

Return the stick to center between tricks. The loop and rolling dash keep the horizon level. The jet can hit buildings throughout each move.

Five AI pilots compete with you and one another. Score one point for each rival you shoot down. Collisions, leaving the arena and losing all hull integrity each cost one plane. The blurred loss screen (`evidence/relaunch/loss.jpg`) shows your total kills and remaining planes. Press A or Enter to replay the harbor fly-in without the logo. You return to the same starting point with full hull and three seconds of protection from gunfire. Your score carries through all three planes. After the third loss the final score (`evidence/relaunch/loss3.jpg`) stays visible until you launch a new game.

Rivals choose targets by visibility, angle, distance and how many pilots are already pursuing them. They fire in bursts, bank away from incoming hits and fly past close targets before turning back. They check curved flight paths for terrain and nearby aircraft. New rivals arrive at randomized positions throughout the round.

The diamond marks your selected target. Small chevrons mark other nearby aircraft. Red indicates a pilot targeting you. A gold arrow indicates an offscreen or obscured target. Press B without lock for a straight missile that deals half a fighter’s full hull on impact. Hold a visible fighter within 16 degrees and 155 metres for 0.35 seconds to lock. The green double diamond and two-tone sound signal a guided shot. A locked missile follows the target’s exhaust and destroys a fighter on contact. Buildings can intercept both types. Reload time is 1.65 seconds of simulation time.

A guided launch shifts to a slow-motion chase camera. Your jet holds position and is protected until control returns. The missile nose must contact the aircraft mesh. A guided kill triggers a second controller pulse as the airframe breaks apart. The explosion returns to full speed before the camera cuts back and settles behind your jet. Straight shots keep the usual flight view.

The cannon sight tracks the depth of the fighter ahead while following your aim. Without a target ahead it rests 100 metres downrange. Arcade assistance leads visible targets near the sight, tapering off between 3.5 and 9 degrees and between 110 and 155 metres. The firing controller receives overlapping full-strength pulses while the trigger is held.

On the first launch after page load, the skyline comes into focus as the jet clears the logo and the music opens up. Quest uses a lighter blur. Restarts (`evidence/launch/restart.jpg`) stay sharp. All five rivals deploy randomly at handoff. New spawns stay at least 30 degrees away from your nose. The player jet rises through the logo with a layered flyby roar and reaches 22 m/s before the controls take over. Buildings fade along the sight line from the camera to the jet and reappear as the camera clears them. Both eyes share a single visibility calculation. Compare the hotel view before (`evidence/visibility/hotelBefore.jpg`) and after (`evidence/visibility/hotelAfter.jpg`). Faded buildings still block flight, weapons and targeting. A collision destroys your jet in a burst of flame and debris. Press A or Enter to continue.

The local damage simulation uses swept projectiles and simplified building, bridge and ground colliders. Fracture effects, scorch marks and debris are bounded for performance. The hotel and tower windows share 16 glass damage zones. Each affected pane retains fractured edges and exposes the room behind it. Compare the same test wall before (`evidence/chase/glassBefore.jpg`) and after (`evidence/chase/glassAfter.jpg`) a simulated blast. There are up to 192 scorch marks on solid surfaces. New damage replaces older marks and reset clears them. Exterior destruction is visual. The underlying city and collision volumes stay intact.

The earlier crash recording captured a guided kill, cannon fire, a building strike and the player crash. Chrome reported 60 fps in sampled frames at 1440 × 900 during capture. Standalone headset performance and controller feedback are unverified.

## Street flights

[Waterfront boulevard](http://localhost:5173/?street) · [Financial district](http://localhost:5173/?street=financial) · [Residential cafés](http://localhost:5173/?street=residential) · Desktop video (`evidence/street/streets.mp4`)

Each start faces east at low altitude in the same free-flight world. Hold Q on desktop or hold the index trigger and pull back on Quest to slow down for a closer look. R or B/Y resets to the selected start. Use `npm run quest:usb -- --street` to launch at the waterfront, adding `--wait` for the next USB connection. Select Enter VR in Quest Browser.

Cars switch to detailed bodies and spinning wheel spokes within 34 m of the flight origin. Walkers use articulated meshes with more detail within 24 m. Vehicles and pedestrians follow looping paths and are decorative. Their contact shadows are approximate. Eight blocks along the east avenue now have apartments with outdoor café seating.

| Close camera | Before | After |
| --- | --- | --- |
| Crossing | Original (`evidence/street/before0.jpg`) | Updated (`evidence/street/after0.jpg`) |
| Promenade | Original (`evidence/street/before1.jpg`) | Updated (`evidence/street/after1.jpg`) |
| Arcade | Original (`evidence/street/before3.jpg`) | Updated (`evidence/street/after3.jpg`) |

Desktop Chrome reported 60 fps across 36 samples at 1280 × 800 during the three short flights. The peak sampled scenery count was 366,554 triangles. These results exclude startup. Quest performance and stereo visuals remain unverified.

## Meridian Heights

[Start above the harbor](http://localhost:5173/?downtown) for an elevated approach to the downtown towers. This uses the same free-flight controls as [the original harbor start](http://localhost:5173/?free). Restart returns to the selected location. Run `npm run quest:usb -- --downtown` for USB, adding `--wait` for a single launch upon connection. Use `?downtown` on the HTTPS server for Wi-Fi.

Desktop flyover (`evidence/skyline/downtown.mp4`) · Opening view (`evidence/skyline/meridian.jpg`)

| Scenic camera | Before | After |
| --- | --- | --- |
| [35 m](http://localhost:5173/?sunset&at=35) | Original (`evidence/skyline/before35.jpg`) | Meridian (`evidence/skyline/after35.jpg`) |
| [105 m](http://localhost:5173/?sunset&at=105) | Original (`evidence/skyline/before105.jpg`) | Meridian (`evidence/skyline/after105.jpg`) |
| [154 m](http://localhost:5173/?sunset&at=154) | Original (`evidence/skyline/before154.jpg`) | Meridian (`evidence/skyline/after154.jpg`) |
| [192 m](http://localhost:5173/?sunset&at=192) | Original (`evidence/skyline/before192.jpg`) | Meridian (`evidence/skyline/after192.jpg`) |
| [244 m](http://localhost:5173/?sunset&at=244) | Original (`evidence/skyline/before244.jpg`) | Meridian (`evidence/skyline/after244.jpg`) |
| [330 m](http://localhost:5173/?sunset&at=330) | Original (`evidence/skyline/before330.jpg`) | Meridian (`evidence/skyline/after330.jpg`) |
| [486 m](http://localhost:5173/?sunset&at=486) | Original (`evidence/skyline/before486.jpg`) | Meridian (`evidence/skyline/after486.jpg`) |

The skyline combines 23 selected landmark sites with six architectural styles. Glass uses a generated room atlas with view-dependent offsets, surface framing and approximate reflections drawn from the city height map. Distant ridges are a sky effect. Tower sections, round footprints and major roof structures have collision bounds. Minor architectural details and antennae remain passable.

The 1280 × 800 desktop flight recorded 23 samples at 60 fps, with up to 114 draw calls and 265,722 scenery triangles. The 1440 × 900 comparison images are paused views, not performance samples. Standalone headset performance and visual fidelity remain unverified.

## Free flight experiment

[Fly Amber Bay](http://localhost:5173/?free) or run `npm run quest:usb -- --free`. Select Enter VR. Flick the thumbstick down to center both hand position and wrist angle. Move your hand to dodge anywhere in the central 60% of the original flight window. Roll your wrist to turn, tip up to climb or down to dive. Tilt starts at 4° and reaches full response at 30°. Level your wrist to hold course while moving freely.

Hold the middle-finger grip to ease up to 3× speed in 280 ms (66 m/s at cruise, up to 138 m/s at full throttle). Releasing eases back to your throttle speed over 360 ms from full boost. Re-gripping reverses the ramp from its current position. Desktop boost capture (`evidence/boost.jpg`).

Hold the thumbstick click or index trigger and push forward to accelerate or pull back to brake. Reach is measured from the press position. Release to resume 22 m/s. A/X pauses and B/Y resets. Desktop uses WASD to move, arrow keys to tilt, Shift to boost, E to accelerate, Q to brake, Space to pause and R to retry.

This mode tests movement without enemies. Building and bridge collisions use simplified volumes. Decorative details such as cables are passable. Impact or leaving the map stops the flight until reset.

## Amber Bay harbor

The free-flight start faces the cable-stayed bridge and Hotel Seran. Watch the desktop approach (`evidence/harbor/approach.mp4`). The matching stills use the Amber Bay scenic camera with traffic frozen at time zero.

| Route position | Earlier scene | Updated scene |
| --- | --- | --- |
| [5 m](http://localhost:5173/?sunset&at=5) | Arrival (`evidence/harbor/before5.jpg`) | Arrival (`evidence/harbor/after5.jpg`) |
| [35 m](http://localhost:5173/?sunset&at=35) | Span (`evidence/harbor/before35.jpg`) | Span (`evidence/harbor/after35.jpg`) |
| [56 m](http://localhost:5173/?sunset&at=56) | Deck (`evidence/harbor/before56.jpg`) | Deck (`evidence/harbor/after56.jpg`) |

The bridge uses the hotel asphalt set. Four lots were cleared to fit the approach roads. Deck, ramp, pier and pylon collisions use simplified bounds. Cables, railings, traffic and boats are decorative. Water estimates reflections from the skyline height map and bridge dimensions. The motor launches share geometry and follow three loops with wakes sampled along their courses.

The production desktop flyover sampled 60 fps at 1280 × 800. At the 35 m comparison position, scenery increased from 109 to 114 draws and from 147,496 to 174,268 triangles. This pass has no immersive Quest measurements.

## Diorama experiment

[Open Diorama](http://localhost:5173/?diorama) or use `npm run quest:usb -- --diorama` and select Enter VR. Compare with [full-view free flight](http://localhost:5173/?free). Both use the free-flight controls above, the same starting state and the same flight simulation. The diorama anchors a roughly 1.4 m wide window and a stationary grid to the initial headset position and heading. Face forward when entering VR.

The jet and city are rendered for each eye inside the opening. Desktop launch (`evidence/diorama/diorama.jpg`) and banking view (`evidence/diorama/bank.jpg`) show the frame. Synthetic stereo tests cover projection and clipping during lean and yaw. Headset comfort and sustained performance are unverified.

## Seran Quay

[Inspect the hotel](http://localhost:5173/?block) with a slow approach that settles above the waterfront. Traffic, pedestrians and pool water keep moving. Press R or B/Y to replay the approach. T or a thumbstick flick up switches to full-speed combat. Tilt-shift starts off.

Run `npm run quest:usb -- --block` to open the review on Quest. Append `--wait` to wait for a USB connection. Select Enter VR in the browser. For Wi-Fi use `?block` on the HTTPS server.

Compare the desktop original (`evidence/block/before102.jpg`) and updated block (`evidence/block/after102.jpg`) at the same route position, or see the angled approach (`evidence/block/seran97.jpg`). The older Quest results below predate this block. Immersive performance remains unmeasured.

After changing the hotel geometry or baked sun direction, run `node scripts/visibility.mjs` with a C++17 compiler available to rebuild the ambient occlusion and sun visibility map.

## Amber Bay

**Amber Bay** is the separate visual test at [/?sunset](http://localhost:5173/?sunset). The base URL retains the approved Harbor Circuit combat prototype. Both share the same flight model, scale, route, input and zone targeting.

Run `npm run quest:usb -- --sunset` with the headset connected. For Wi-Fi, append `?sunset` to the URL from `npm run quest`. Select Enter VR. The default is a continuous scenic flight with tilt-shift off.

Hold the controller comfortably in front of you and squeeze the grip to set the center. Move your hand right and up to fly to the upper right. The aircraft directly follows displacement from center, up to 18 cm sideways and 12 cm vertically. Hold still to stay in place. Only banking and pitch ease into the new pose. Click the thumbstick to show the zone grid.

| Amber Bay control | Desktop | Quest |
| --- | --- | --- |
| Cycle Off, Subtle, Cinematic | F | Flick thumbstick left or right |
| Switch scenic flight and combat | T | Flick thumbstick up |
| Fire a missile during combat | M | Trigger |
| Grid and frame diagnostics | G | Click thumbstick |
| Restart | R | B or Y |
| Pause and resume | Space | A or X |

## Visual review

Use [the paused downtown view](http://localhost:5173/?sunset&at=170) for repeatable focus comparisons. Desktop captures at the same position are Off (`evidence/Off.jpg`), Subtle (`evidence/Subtle.jpg`) and Cinematic (`evidence/Cinematic.jpg`). Combat capture (`evidence/load.jpg`) shows the foreground layer. The earlier Quest Browser capture (`evidence/Quest-browser.jpg`) and timing samples (`evidence/quest-window.json`) are windowed and predate hand-position input and the new lighting pass. Ten snapshots from 55 to 177 m reported 72 fps at 1280 × 670. Maximum frame intervals within those windows ranged from 14.1 to 15.1 ms.

The USB headset launched the page. An immersive launch reported an existing session before USB disconnected. Stereo quality, actual sustained immersive refresh, comfort and headset combat costs remain unverified. The original concept images were unavailable for direct comparison. The scene still shows repeated building patterns and simplified vehicles. This is a visual prototype, with photographic fidelity pending.

1. Fly one lap and inspect the cables, water, street traffic, towers and the descending approach to the harbor. Check the skyline when turning your head.
2. Cycle focus at the same position. Check that the aircraft remains sharp and both eyes agree on the focus plane. Look for halos at silhouettes.
3. Repeat with combat enabled and inspect targeting rings and shots. Check timings in the busiest sections. Exit VR to store the most recent active samples under `amber-bay-last-session` in local storage on the same origin. These are animation frame intervals and draw statistics, without separate GPU timing.

## Visual implementation and sources

The aircraft, materials, procedural textures, architecture, traffic, bridge, vegetation and water are original project code. The waterfront uses [five CC0 texture sets](ASSETS.md). The custom airframe uses the geometry merge utility bundled with the existing Three.js distribution. The scene uses instanced city blocks, distance culling and a static directional shadow map. Traffic and vessels move independently. The ocean uses animated surface noise and reflected sunlight. Glass, wakes, traffic and shadows are approximations.

With tilt-shift off, the lens uses each eye’s full viewport and skips color mipmap generation. Subtle and Cinematic cap the scenery at 1152 pixels on the long edge in XR. It reconstructs rail-space coordinates from depth and samples color mip levels according to a shared tilted plane. The aircraft, threats, effects and interface render separately at the primary framebuffer resolution. The stereo math test uses synthetic eye cameras.

## Phase 2 · Harbor Circuit

Harbor Circuit is a repeatable flight sandbox. Each lap covers roughly 965 m in 44 seconds. The jet, waterfront and orange boundary markers are original procedural placeholders. Survive six formations and four barriers. The bottom-line result is a kill count and clear or defeat. Final artwork, audio, pickups, difficulty presets, arcade scoring and the fortress are later work.

## Run locally

Use Node 24 and npm. Run `npm ci` after checkout.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Desktop development at http://localhost:5173 |
| `npm run quest:usb` | Open Skybreak in Quest Browser over USB at http://127.0.0.1:5175/. Select Enter VR. |
| `npm run quest` | Local HTTPS on port 5174. Open the printed Network URL on Quest Browser over the same trusted Wi-Fi and select Enter VR. |
| `npm test` | Flight, route and input checks via Node's test runner |
| `npm run build` | Type-check and produce the static site in dist/ |
| `npm run preview` | Local preview of the production build |

For USB, connect one authorized headset with USB debugging enabled. Keep the server running and rerun `npm run quest:usb` after reconnecting. The launcher uses `ADB` if set, then checks local platform-tools, the Android SDK, the sibling Wildline tools and PATH. USB uses loopback only.

The Wi-Fi command `npm run quest` exposes the development server on the LAN and generates a self-signed certificate. A browser warning is expected. Check the address against the printed URL. If the headset requires a trusted certificate, serve dist/ over trusted HTTPS. No external deployment is configured.

## Fly

| Action | Desktop | Quest |
| --- | --- | --- |
| Move | WASD or arrows | Move the controller horizontally and vertically |
| Guided missile | F | Trigger |
| Set neutral | Release keys | Squeeze grip in a relaxed pose |
| Pause or resume | Space | A or X |
| Restart | R | B or Y |
| Toggle diagnostics | G | Press thumbstick |
| Leave VR | — | End the immersive session via Quest controls |

The first tracked controller sets neutral automatically, preferring right if both are present. Hand position controls the fighter directly. Keyboard movement has a short coast. Tracking loss pauses flight when no controller remains. Resume after reacquiring tracking. The pilot's starting position and heading anchor the scene for the session.

Diagnostics draw the nine zones, route and green targeting bounds. FPS and maximum frame interval are measured across half-second windows. Calls are renderer draw calls. The headset's reported refresh rate appears when available. These counters do not measure GPU time or establish native refresh performance.

## Harbor Circuit

The forward cannon fires automatically. Move toward the gold diamond until you share the enemy’s zone. A green sight on the drone confirms the cannon lock. Each round tracks the closest enemy in your zone when fired, even if you move apart. Barriers still stop shots. Without a lock, straight shots can still clip nearby targets. Move your hand to the desired lane and hold it there. When Locked appears, tap the trigger or F to send a missile toward the enemy closest to your line of fire. It takes 2.5 seconds to reload. Shots can intercept another drone along the way.

A pink ring on a drone warns of a shot. A shrinking ring marks where it will cross your flight plane. Move away from the ring. Follow yellow chevrons toward the open side of a barrier. Barriers give about 2.45 seconds of directional warning.

Six hull points, 1.4 seconds of protection after damage and a single volley per formation on the opening two waves give room to practice. The collision radius is 0.75 m around the fighter center, excluding wing tips. Enemy targets have a 1.35 m radius and the cannon adds 0.32 m of tolerance. Enemy rounds add 0.42 m to the player radius. Checks run at 120 fixed simulation steps per second. Retry with R or B/Y after either result.

## Project map

- src/flight.ts defines the closed test route, rail frame, input response and bounds. Local +X is right, +Y is up and −Z is forward. Keep tangents away from vertical for the upright frame.
- src/input.ts maps keyboard and WebXR grip position to shared control axes.
- src/main.ts owns the IWSDK system, session transitions, controls and diagnostics.
- src/encounters.ts holds distance triggers, formations and barrier shapes. src/combat.ts runs the simulation and src/combat-view.ts reuses meshes in the moving rail frame.
- src/scene.ts builds the Three.js scene. The inverse route transform moves the harbor around the play space while headset tracking stays native.

IWSDK core 1.3.0 and its matching Three.js distribution (super-three 0.185.0) are MIT licensed. Vite and basic-ssl are MIT licensed. TypeScript uses Apache-2.0. See package-lock.json for resolved dependencies. IWSDK can fetch controller visuals at runtime.

## Phase 2 playtest starting point

1. Enter facing forward. Set neutral, move diagonally to each corner and hold still. Check for drift.
2. Hold neutral for the first wave. Repeat and move after the pink ring appears. Check that shot depth and hit timing are predictable. Try one missile while Locked.
3. Move right at 354 m, climb at 529 m, move left at 700 m and dive at 829 m. Check visibility during the combined firefights, horizon stability and hand fatigue.
4. Toggle diagnostics, pause, restart and exit. Check the bindings and note any frame spikes or discomfort.

Desktop checks and simulated controller tests do not establish headset comfort, button mappings or performance.
