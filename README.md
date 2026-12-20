# Moomin space

[**Play Moomin space online**](https://moomin-space.orange-sole-6240.chatgpt.site/)

A shared 3D walk with friends. Pick Moominpappa in his top hat or Moominmamma in her pink princess dress. Walk west from the starting point to find two more bridges. Follow the outer trail through cherry groves and golden woods, or head north past the cottage for a view of the lighthouse. A day lasts 30 minutes. At dusk, the fireflies and lanterns come out.

![Choose a character and enter a room in Moomin space](views/entry.png)

## Add the game to your home screen

Open the [game link](https://moomin-space.orange-sole-6240.chatgpt.site/) on each phone. In Safari on iPhone, tap **Share → Add to Home Screen → Add**. In Chrome on Android, tap **Add to Home Screen** in the lobby and follow the prompt or the instructions. Launch the new icon and enter a room once. Some phones keep app and browser data separate.

The lobby remembers your username, character and camera/mic switch locally when you enter. You can edit them next time or select **Forget profile**. Usernames are visible to your room and can be shared by multiple players. They are not verified accounts. The game never saves your room code or starts a call on launch. Internet access is required for the hosted game.

## Enter a room

1. [Open the game](https://moomin-space.orange-sole-6240.chatgpt.site/) on a phone, tablet or computer in a browser with WebGL 2 enabled.
2. Choose **Male** for Moominpappa or **Female** for Moominmamma. Enter your **Username**, leave **Room code** blank and select **Enter room**.
3. Use **Copy invite link** in the top right and send the same link privately to everyone you want in your room. Keep your host tab open.
4. Each friend opens the invite, chooses either character, enters their username and selects **Enter room**. The invitation fills in the room code. Multiple players can choose the same character.

The public game link opens the lobby. Anyone with the invite or code can enter your room and invite more friends. Guests can leave independently. Leaving as the host closes the room for everyone.

**Share camera & mic with room** starts sharing with the group when another player connects and the browser has permission. New arrivals can also receive your live streams. Switch it off before entering to start with both devices off. You can still see and hear friends who share. Use headphones for the clearest sense of direction.

While you walk, each friend’s username and video follow their character. Turn to face them and their voice moves toward the center. Walk farther away and it gets quieter. Zooming has no effect on volume. You never see your own video or hear your own microphone in the game.

![The partner's video frame over Moominpappa, with a test card in place of a face](views/day.png)

*The “Hi!” card is a simulated camera feed for this screenshot. In your room, the frame shows that player’s live video. When their camera is off, only their username and mic status remain.*

[Meet the walkers](views/front.png) · [See Moominmamma’s dress in motion](views/dress.webp) · [Rest by the river](views/river.png) · [Cross the bridge](views/bridge.png) · [Visit the cottage](views/cottage.png) · [Walk after dark](views/night.png) · [Follow the moonlit coast](views/coast.png)

[Catch the sunlight in the flowers](views/sunshine.png) · [Watch the lanterns come on](views/dusk.png) · [Cross the western bridge](views/west.png) · [Visit the windmill at night](views/windmill.png)

## Meet the animals

- **Butterflies** visit the daisies by the path during the day. Stand still and one can land on your hat or crown. Stand together and watch them circle you both.
- **Squirrels** hold berries near the trees. Approach the birch on your left as you start walking and [watch one hop onto its branch](views/squirrel.png). Look out for a falling pine cone.
- **Ducklings** follow a slow walker near the bridge. Run ahead and they head back to the river.
- **Frogs** hop and sing when you visit their pads. Stand at opposite ends of the same bridge with a friend for a duet.
- **Cloud sheep** gather above the flowers just to the right of the starting path. Stay still for four seconds to see [a shower and a rainbow](views/rainbow.png).

## Controls

The camera eases behind you as you walk. Hold a direction to keep going straight even as the view turns. Release and start again to walk relative to the new view. If you look around while walking, the camera gives you a moment before following again. Stop walking and it stays where you left it.

**On a phone or tablet**, drag the [flower in the lower right](views/mobile.png) in the direction you want to go. Push it toward the rim to run. Lift your thumb to stop. Swipe the scenery with your other thumb to turn the camera, or pinch with two fingers on the scenery to zoom. Tap **…** to see the controls again.

**On a computer**, use WASD to walk, hold left Shift to run, drag to look around and scroll to zoom. The up and down arrow keys walk forward and back, and the left and right arrows turn the camera. Press H to toggle the hints.

| Action | Control |
|---|---|
| Jump ahead 15 minutes | Sun or moon button (host) |
| Toggle your camera or microphone | Camera or mic button |
| Regroup | … → Find my friends |
| Stop sending media | … → Stop sharing camera & mic |
| Leave | … → Leave room or close the tab |

## Connection and privacy

No account, save file or package installation is required. The world runs locally. To play without the hosted site, [download the ZIP](https://github.com/gigagiova/moomin/archive/refs/heads/main.zip) on each computer, extract it and open **index.html**. Use **Copy room code** and paste the code into each guest’s entrance form. If your browser restricts local files, run `python3 play.py` or, on Windows, `py play.py` inside the extracted folder. It opens a local address on your own computer. Close the terminal to stop it.

Multiplayer requires internet access. PeerJS Cloud introduces the browsers, and WebRTC carries the usernames, movement, clock updates and optional media. The host relays player positions and room events. Cameras and microphones stream directly between participants. Only share the invite with people you trust. Peer connections may expose network addresses to other players. The game does not record calls.

There is no fixed player limit in the game. With every camera on, each browser uploads one video stream per other player. Network bandwidth, device speed and browser resources limit the practical size of a group. If calls start to stutter, try turning cameras off and keeping voice on.

If you lose the connection, create a fresh room. Some firewalls, VPNs and restricted networks block WebRTC. This project has no dedicated TURN relay or guaranteed signaling service. Try a different network if direct connections fail.

## Development

- `home.js` loads and saves the device profile and handles installation. `manifest.webmanifest` launches the lobby. `service-worker.js` offers a retry page when the network is down.
- `start.js` checks WebGL 2 availability before loading the game. `world.js` creates the renderer, shared textures and lights. If the frame rate stays low, the game reduces the drawing resolution and restores it when there is enough headroom.
- `terrain.js` shapes the hills, paths and riverbanks. `stones.js` places the rocks and lighthouse island. `weather.js` draws the sky, drifting pollen and reflections on the water.
- `village.js` builds the cottage, three bridges, windmills and lighthouse.
- `meadow.js` and `woods.js` grow the plants. `garden.js` batches repeated shapes and switches fine details out in the distance. `bees.js` flies bees between pairs of daisy heads.
- `critters.js` draws the nearby animals with shared instanced meshes. `wildlife.js` animates them locally using the room clock and walker positions. Encounters add no network traffic and their timing can vary slightly across devices.
- `puppets.js` sculpts and animates the walkers. Moominmamma’s skirt has two rings of spring-driven folds. The scallops respond first, then the heavier satin and lace follow.
- `lens.js` softens distant scenery, shades small creases and adds a glow around bright lights. It samples the sun’s shadow map to draw shafts of light through the trees and matching patches of light on the path.
- `input.js` handles keyboard, mouse and multi-touch gestures. `walk.js` moves the walkers, frames the pair and advances the shared sky.
- `together.js` manages the room roster, joins and departures, and movement through the host.
- `presence.js` anchors each remote video above the matching character and positions their voice using Web Audio.
- `art/` contains the entrance artwork rendered from the game models and the daisy.
- `vendor/` includes Three.js 0.180.0, PeerJS 1.5.5 and the Caprasimo and Nunito fonts with their licenses.

The optional tests use Python Playwright and Chromium. Install the Playwright Python package and its Chromium browser first. Set `CHROMIUM` to override the browser path. To test the live invite flow, set `GAME_URL` to the published HTTPS address and `LIVE_SIGNALING=1` to use PeerJS Cloud.

- `python tests/home.py` checks profile validation, storage, media preferences and relaunch. On HTTPS it also checks the install manifest, icons, service worker and invite handling.
- `python tests/wildlife.py` checks butterfly landings, the sheep's rainbow, the squirrel's perch, frog audio and instance limits.
- `python tests/walk.py` checks room entry, walking between touch and desktop players, time sync, bridge traversal, spatial stereo output, permissions and two-way calls using fake media devices and local signaling. It skips drawing the frames.
- `python tests/touch.py` checks portrait and landscape controls with emulated touch input. Set `TOUCH_VIEWS` to an output folder to save screenshots.
- `python tests/camera.py` checks automatic turns at several frame rates, straight travel, reversing direction, manual control and following the bridge railing.
- `python tests/group.py` checks simultaneous arrivals, shared characters, individual departures, voice and video. Set `PLAYERS` to choose a group size of three or more.
- `python tests/valley.py` measures connected walkable terrain from the starting point and traverses all three bridges.
- `python tests/scale.py` checks the walkers’ height and framing, sightlines over the rails, foot placement, collar height and skirt motion.
- `python tests/views.py` renders the entrance and thirteen scenes in `views/`. Set `VIEWS="day squirrel rainbow"` to render only the entrance and those three scenes. It checks for WebGL errors and verifies the change from drifting pollen to fireflies at dusk.

An unofficial personal fan project. The procedural characters are adapted from a supplied reference. Moomin characters belong to their respective rights holders.
