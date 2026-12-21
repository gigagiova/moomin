"""Play the full upright with a simulated MIDI keyboard and a second pianist."""

import os
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
url = os.getenv("GAME_URL") or (root / "index.html").as_uri()
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM"), args=["--enable-unsafe-swiftshader"]
    )
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route_web_socket("**/*", lambda ws: ws.send('{"type":"OPEN"}'))
    page.add_init_script("""
        window.requestAnimationFrame = f => { window.tick = f }
        window.requests = 0
        window.port = { id:"keyboard", type:"input", state:"connected" }
        window.access = { inputs:new Map([[port.id, port]]) }
        Object.defineProperty(navigator, "requestMIDIAccess", {value:async () => {
            requests++
            return access
        }})
        window.play = (...data) => port.onmidimessage({data, target:port})
        localStorage.setItem("moomin-space.effects", "off")
    """)
    page.goto(url, timeout=90000)
    run = page.evaluate
    run("""() => {
        renderer.render=()=>{}
        $("#pappa").checked=true
        $("#with-media").checked=false
        startWalk("Birch","",null)
        life.travel("lounge")
        life.use({id:"piano"})
        window.sent=[]
        broadcast=d=>{if(d.kind==="piano") sent.push(d)}
    }""")
    assert run('!requests && !effects.checked && !$("#piano-sound").hidden')
    run('$("#piano-sound").click()')
    assert run('effects.checked && localStorage.getItem("moomin-space.effects")==="on"')
    assert run("""() => {
        const all=new Set()
        const slider=$("#piano-slide")
        for (const i of [2,3,4,5,6,7,4]) {
            slider.value=i
            slider.oninput()
            for (const b of document.querySelectorAll("#piano-register button"))
                all.add(+b.dataset.note)
        }
        return all.size===88 && Math.min(...all)===21 && Math.max(...all)===108
    }""")

    # Notes released under the pedal should sound until the pedal comes up.
    page.keyboard.down("Space")
    page.keyboard.press("a")
    assert run('!piano.key(0) && sent.at(-1).held && !!$("#piano-keys .ringing")')
    run('$("#piano-higher").click(); $("#piano-lower").click()')
    assert run('sent.at(-1).held && !!$("#piano-keys .ringing")')
    page.keyboard.up("Space")
    assert run('!sent.at(-1).down && !sent.at(-1).held && !$("#piano-keys .ringing")')

    # A full-size MIDI device can play outside the visible keyboard.
    run('$("#piano-midi").click()')
    assert run("requests===1 && !!port.onmidimessage")
    run("play(0x90,21,24); play(0x90,108,127)")
    run('$("#piano-lower").click(); $("#piano-higher").click()')
    assert run("piano.key(-39)===1 && piano.key(48)===1")
    assert run("sent.at(-2).velocity < sent.at(-1).velocity && sent.at(-1).velocity===1")
    run("play(0xb0,64,127); play(0x80,21,0); play(0x90,108,0)")
    assert run("!piano.key(-39) && !piano.key(48) && sent.at(-1).held")
    run("play(0xb0,64,0)")
    assert run("sent.slice(-2).every(d=>!d.down && !d.held)")

    # Two people playing the same pitch can lift their keys independently.
    run("""() => {
        window.duet={id:"duet",state:{h:{room:"lounge"}}}
        play(0x90,60,92)
        piano.receive(duet, sent.at(-1))
    }""")
    assert run("piano.key(0)===3")
    run('port.state="disconnected"; access.onstatechange({port})')
    assert run("!port.onmidimessage && piano.key(0)===2")
    run("piano.receive(duet,sent.at(-1))")
    assert run("!piano.key(0) && !piano.receive(duet,{note:60,down:true,velocity:2})")
    for width, height in [(320, 550), (812, 375), (1080, 720)]:
        page.set_viewport_size({"width": width, "height": height})
        page.wait_for_function(
            """stacked => $("#piano-register").classList.contains("stacked")===stacked""",
            arg=height > width, polling=50, timeout=3000,
        )
        assert run("""() => {
            const p=$("#piano")
            return p.clientWidth>=p.scrollWidth && p.clientHeight>=p.scrollHeight
        }""")
    page.keyboard.down("a")
    run("life.stop()")
    assert run("!piano.playing && !access.onstatechange && !sent.at(-1).down")
    assert not errors, errors
    print("All 88 notes, pedal, MIDI permission, duet, sound preference and layouts passed.")
    browser.close()
