"""Simultaneous guests including repeated characters and direct media."""

import json
import os
from collections import Counter
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import sync_playwright

url = (
    os.getenv("GAME_URL")
    or (Path(__file__).resolve().parents[1] / "index.html").as_uri()
)
count = max(3, int(os.getenv("PLAYERS", "4")))
with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"),
        args=[
            "--enable-unsafe-swiftshader",
            "--use-fake-device-for-media-stream",
            "--use-fake-ui-for-media-stream",
        ],
    )
    ctx = b.new_context(viewport={"width": 850, "height": 510})
    peers = {}
    signaling = Counter()

    def route(ws):
        k = parse_qs(urlparse(ws.url).query)["id"][0]
        peers[k] = ws

        def relay(msg):
            data = json.loads(msg)
            signaling[data["type"]] += 1
            if data.get("dst") in peers:
                data["src"] = k
                peers[data["dst"]].send(json.dumps(data))

        ws.on_message(relay)
        ws.send('{"type":"OPEN"}')

    if not os.getenv("LIVE_SIGNALING"):
        ctx.route_web_socket("**/*", route)
    ctx.add_init_script(
        "window.requestAnimationFrame=f=>setTimeout(()=>f(performance.now()),110)"
    )
    pages = [ctx.new_page() for i in range(count)]
    errors = []

    def issue(e):
        print("Error", e)
        errors.append(str(e))

    for p in pages:
        p.on("pageerror", issue)
        p.goto(url, wait_until="commit")
    a, c, d = pages[:3]
    for i, p in enumerate(pages):
        p.wait_for_function('typeof openRoom==="function"', timeout=60000)
        p.evaluate("renderer.render=()=>{}")
        p.evaluate(
            """i=>{$("#username").value="Walker "+i;$(i===2?"#mamma":"#pappa").checked=true}""",
            i,
        )
        if p.locator("html[data-valleys]").count():
            p.evaluate('$("#with-media").checked = true')
            p.evaluate('$("#enter").click()')
            p.evaluate('$("#v-room").click()')
    a.evaluate('$("#enter").click()')
    a.wait_for_function("!copy.disabled", timeout=20000)
    code = a.evaluate("code")
    assert a.evaluate("!!peer && !!peer.open")
    # Park a leaf elsewhere before the room has any guests. The landing
    # positions must be part of the welcome even with no current rider.
    a.evaluate('place(5.52,13.7);yaw=PI;keys.add("KeyW")')
    a.wait_for_function("pond.pads[0].z>15", timeout=6000)
    a.evaluate("keys.clear(); place(-.85,13.8)")
    a.wait_for_function("!pond.pads[0].speed")
    parked = a.evaluate("pond.pads[0].z")
    for p in pages[1:]:
        p.evaluate('code=>{$("#code").value=code;$("#enter").click()}', code)
    for p in pages:
        try:
            p.wait_for_function(
                "n=>guests.size===n && [...guests.values()].every(g=>g.state && g.model.root.visible)",
                arg=count - 1,
                timeout=30000,
            )
        except Exception:
            print("Signaling events", dict(signaling))
            for other in pages:
                print(other.evaluate("""[nickname, !!peer?.open, guests.size,
                  issue.textContent, $('#v-message').textContent, $('aside').textContent,
                  [...connections.values()].map(({peerConnection:c})=>
                    [c?.connectionState, c?.iceGatheringState, c?.signalingState])]"""))
            raise
        assert p.evaluate(
            'n=>!copy.hidden && document.querySelectorAll("video").length===n && new Set([...guests.values()].map(g=>g.model)).size===n',
            count - 1,
        )
    print(count, "simultaneous players and repeated characters passed")
    for p in pages:
        assert abs(p.evaluate("pond.pads[0].z") - parked) < 0.01
    print("Unoccupied leaf position shared with all arrivals")
    c.evaluate('life.travel("lounge");arranger.open();$("#turn-piece").click()')
    for p in pages:
        p.wait_for_function(
            'arranger.snapshot().lounge.sofa.join() === "3,0,1"'
        )
    c.evaluate('$("#undo-piece").click()')
    for p in pages:
        p.wait_for_function(
            'arranger.snapshot().lounge.sofa.join() === "2,1,0"'
        )
    c.evaluate('arranger.close();life.travel("",-.85,13.8)')
    print("Guest furniture move and undo reached all players")
    # Guests may be playing together while the relay host is still outdoors.
    for p in (c,d):
        p.evaluate('life.travel("lounge")')
    a.wait_for_function('[...guests.values()].filter(g=>g.state?.h?.room==="lounge").length>=2')
    d.wait_for_function('[...guests.values()].some(g=>g.state?.h?.room==="lounge")')
    c.evaluate('life.use({id:"piano"})')
    c.keyboard.down("s")
    d.wait_for_function("piano.key(2)===2", timeout=6000)
    assert a.evaluate("!piano.playing")
    c.keyboard.up("s")
    d.wait_for_function("!piano.key(2)")
    for p in (c,d):
        p.evaluate('life.travel("",-.85,13.8)')
    print("Only listeners in the living room heard the guest piano")
    d.evaluate("place(-62,73)")
    for p in [a, c]:
        p.wait_for_function(
            "[...guests.values()].some(g=>g.state.x===-62 && g.state.z===73)"
        )
    print("movement in the far hills passed")
    for p in pages:
        try:
            p.wait_for_function(
                '[...guests.values()].every(g=>g.source && g.theirs.videoWidth && !g.locket.hidden && g.voice.panningModel==="HRTF")',
                timeout=25000,
            )
        except Exception:
            print(
                p.evaluate(
                    "[nickname,...[...guests.values()].map(g=>[g.name,!!g.source,g.theirs.videoWidth,!!g.outgoing]) ]"
                )
            )
            raise
    print(count * (count - 1), "video and spatial audio paths passed")
    for p in pages:
        assert p.locator(".locket.featured").count() == 1
        assert p.is_visible("#next-caller")
        previous = p.inner_text(".featured bdi")
        p.locator("#next-caller").click()
        assert p.inner_text(".featured bdi") != previous
        p.locator(".featured").click()
        assert p.evaluate("document.body.classList.contains('talking')")
    print("Each player can switch callers and enter Talk independently")
    # Confirm that stopping one camera leaves all other media connections intact.
    c.evaluate("stopSharing()")
    for p in (a, d):
        p.wait_for_function("""[...guests.values()].every(g=>g.name==="Walker 1" ?
          !g.source && g.locket.hidden : g.source && !g.locket.hidden)""")
        assert p.inner_text(".featured bdi") != "Walker 1"
        assert p.is_visible("#next-caller") == (count > 3)
    c.evaluate('$("#leave").click()')
    for p in [a, d]:
        p.wait_for_function(
            "n=>guests.size===n && !!other && !!peer && [...guests.values()][0].source",
            arg=count - 2,
        )
    a.evaluate('$("#leave").click()')
    for p in pages[2:]:
        p.wait_for_function("!peer && !stream && !guests.size")
    assert not errors, errors
    print("guest leaves independently and host closes room")
    b.close()
