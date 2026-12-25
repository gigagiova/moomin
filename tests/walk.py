# Two real WebRTC endpoints using fake cameras and optional live signaling.
import json
import os
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"),
        args=[
            "--no-sandbox",
            "--enable-unsafe-swiftshader",
            "--use-fake-device-for-media-stream",
            "--use-fake-ui-for-media-stream",
        ],
    )
    peers = {}

    def route(ws):
        k = parse_qs(urlparse(ws.url).query)["id"][0]
        peers[k] = ws

        def relay(msg):
            data = json.loads(msg)
            if data.get("dst") in peers:
                data["src"] = k
                peers[data["dst"]].send(json.dumps(data))

        ws.on_message(relay)
        ws.send('{"type":"OPEN"}')

    pages = []
    errors = []
    url = (
        os.environ.get("GAME_URL")
        or (Path(__file__).resolve().parents[1] / "index.html").as_uri()
    )
    for i in range(2):
        # Each phone owns its profile, including when opening an invite.
        ctx = b.new_context(viewport={"width": 700, "height": 430})
        if not os.environ.get("LIVE_SIGNALING"):
            ctx.route_web_socket("**/*", route)
        ctx.add_init_script(
            "window.requestAnimationFrame=f=>setTimeout(()=>f(performance.now()),110);"
        )
        p = ctx.new_page()
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        p.goto(url, timeout=60000)
        p.evaluate("renderer.render=()=>{}")
        pages.append(p)
    a, c = pages
    a.keyboard.press("w")
    assert a.evaluate("!keys.size && !peer && !stream && !other")
    a.locator("#enter").click()
    assert a.is_visible("#issue")
    a.locator(".choice").first.click()
    a.fill("#username", "    ")
    a.locator("#enter").click()
    assert a.is_visible("#issue")
    a.fill("#username", "Giovanni")
    a.locator("#enter").click()
    a.wait_for_function("!copy.disabled", timeout=12000)
    assert a.evaluate("!!peer && peer.open"), "Room service unavailable"
    code = a.evaluate("code")
    assert a.evaluate("!stream && !other && !game.hidden")
    c.locator(".choice").first.click()
    c.fill("#username", "Rosie <3")
    c.fill("#code", "bad code")
    c.locator("#enter").click()
    assert c.is_visible("#issue")
    c.fill("#code", code)
    if url.startswith("https://"):
        a.bring_to_front()
        a.evaluate(
            "navigator.clipboard.writeText = async s=>{ window.invitationUrl=s }"
        )
        a.locator("#copy").click()
        invite = a.evaluate("window.invitationUrl")
        assert invite.endswith("#room=" + code)
        assert not urlparse(invite).query
        c.bring_to_front()
        c.goto("about:blank")
        c.goto(invite.replace("#room=", "?legacy=1#room="), timeout=60000)
        c.evaluate("renderer.render=()=>{}")
        c.wait_for_function(
            'document.querySelector("#mamma").checked && location.hash==="" && location.search===""'
        )
        assert c.input_value("#code") == code and c.evaluate("!peer && !stream")
        c.fill("#username", "Rosie <3")
        print("private invitation filled the code and suggested a character")
    else:
        c.locator(".choice").last.click()
    c.locator("#enter").click()
    assert a.evaluate("me===pappaModel")
    assert c.evaluate("me===mammaModel")
    for p in pages:
        p.wait_for_function("!!other && !badge.hidden", timeout=20000)
        assert p.evaluate("!copy.hidden && partner.root.visible")
        p.evaluate("""() => {
            const guest=[...guests.values()][0]
            for (const field of ["source","voice","outgoing"]) {
                Object.defineProperty(window,field,{get:()=>guest[field]})
            }
        }""")
        assert not p.is_visible("#stick") and p.is_visible("footer.key-hints")
    assert a.inner_text("#partner-name") == "Rosie <3"
    assert c.inner_text("#partner-name") == "Giovanni"
    print("room flow, username and character checks passed")
    for p in pages:
        p.wait_for_function(
            "theirs.videoWidth>0 && !locket.hidden && !!source", timeout=25000
        )
        assert p.evaluate("""() => document.querySelectorAll('video').length===1 &&
            theirs.muted && theirs.srcObject!==stream &&
            source.mediaStream===theirs.srcObject && voice.panningModel==='HRTF' &&
            context.state==='running' """)
        assert p.evaluate("""() => {
          const point = partner.crownAnchor.getWorldPosition(vec()).project(camera)
          const box = badge.getBoundingClientRect()
          return Math.abs(box.left + box.width/2 - (point.x+1)*innerWidth/2)<2 &&
            box.bottom <= (1-point.y)*innerHeight/2 && box.top>=0
        }""")
    print("remote-only video and spatial audio both ways")
    # Feed a known tone through a real WebRTC sender. Measure both stereo
    # channels downstream of the HRTF, then turn the camera around.
    a.evaluate("""async () => {
      const sender = outgoing.peerConnection.getSenders().find(s => s.track.kind==='audio')
      const osc = context.createOscillator(), input=context.createMediaStreamDestination()
      osc.frequency.value=1200
      osc.connect(input)
      osc.start()
      await sender.replaceTrack(input.stream.getAudioTracks()[0])
      window.stopTone=async()=>{
        await sender.replaceTrack(activeTrack("audio"))
        osc.stop()
      }
    }""")
    c.evaluate("""() => {
      const stereo=context.createChannelSplitter(2)
      voice.connect(stereo)
      const channels = [0,1].map(i=>{
        const meter=context.createAnalyser()
        stereo.connect(meter,i)
        return meter
      })
      const data=new Float32Array(2048)
      window.rms=ch=>{
        channels[ch].getFloatTimeDomainData(data)
        return Math.sqrt(data.reduce((s,n)=>s+n*n,0)/data.length)
      }
    }""")
    c.wait_for_function("rms(0)>.005 && rms(0)>1.3*rms(1)", timeout=10000)
    c.evaluate("yaw=Math.PI")
    c.wait_for_function("rms(1)>.005 && rms(1)>1.3*rms(0)", timeout=10000)
    a.evaluate("stopTone()")
    c.evaluate("yaw=0")
    print("stereo signal follows camera reversal")
    before = c.evaluate("badge.getBoundingClientRect().x")
    start_x = c.evaluate("other.x")
    a.evaluate('keys.add("KeyA");offset+=900')
    c.wait_for_function("x=>other.x < x-.75 && cycle()>.5", arg=start_x)
    a.evaluate("keys.clear()")
    c.wait_for_function(
        "Math.abs(voice.positionX.value-other.x)<.12 && Math.abs(context.listener.positionX.value-me.root.position.x)<.05"
    )
    assert c.evaluate("badge.getBoundingClientRect().x") < before - 12
    c.evaluate("yaw=.45")
    c.wait_for_function("Math.abs(context.listener.forwardX.value + Math.sin(.45))<.04")
    c.evaluate("yaw=Math.PI; place(other.x,other.z-10)")
    c.wait_for_function("!badge.hidden")
    c.evaluate("yaw=0")
    c.wait_for_function("badge.hidden")
    c.evaluate("regroup()")
    c.wait_for_function("!badge.hidden")
    print(
        "walking, time, head tracking, voice position, orientation and offscreen behavior passed"
    )
    a.evaluate("mic.click()")
    c.wait_for_function('!$("#quiet").hidden')
    assert c.is_visible("#quiet")
    assert a.evaluate('!activeTrack("audio").enabled && activeTrack("video").enabled')
    a.evaluate("mic.click();cam.click()")
    c.wait_for_function('locket.hidden && $("#quiet").hidden')
    assert c.evaluate("!!source && !badge.hidden")
    a.evaluate("cam.click()")
    c.wait_for_function("!locket.hidden")
    a.evaluate("window.saved=stream;stopSharing()")
    assert a.evaluate('saved.getTracks().every(t=>t.readyState==="ended")')
    c.wait_for_function("!source && locket.hidden")
    assert a.evaluate("!!source && !locket.hidden")
    a.evaluate("mic.click()")
    c.wait_for_function("!!source && locket.hidden")
    a.evaluate("cam.click()")
    c.wait_for_function("!!source && !locket.hidden")
    print("independent camera and microphone, one-way sharing and restart passed")
    # A straight walk from the village trail follows the slanted deck across.
    result = a.evaluate("""() => {
      const p=vec(-.85,0,13.8)
      let maxRise=0
      for(let i=0;i<380;i++){
        const next=advance(p,vec(0,0,-.06))
        maxRise=Math.max(maxRise,Math.abs(floor(p.x,p.z)-floor(next.x,next.z)))
        p.copy(next)
      }
      return [p.z,maxRise]
    }""")
    assert result[0] < -6 and result[1] < 0.14, result
    print("bridge crossing passed")
    # Float a video call through the crossing. The remote rig must receive
    # the arc, settle on the leaf and then start the same swimming stroke.
    for i, player in enumerate(pages):
        player.evaluate(
            """i=>{
            resetInput();place(3.35,13.8+i*.85)
            yaw=me.root.rotation.y=-PI/2
        }""",
            i,
        )
    c.wait_for_function("other.x>3 && other.z>13")
    assert c.evaluate("abs(me.root.position.z-other.z)>.8")
    a.evaluate('$("#hop").click()')
    c.wait_for_function("partner.water.air>.4", polling=35, timeout=5000)
    c.wait_for_function("partner.water.pad===pond.pads[0] && !badge.hidden")
    c.evaluate('$("#hop").click()')
    a.wait_for_function("partner.water.pad===pond.pads[0]")
    assert a.evaluate("me.root.position.distanceTo(partner.root.position)>.48")
    # Either rider can steer. The guest controls the shared leaf first,
    # then the host turns without losing the passenger or their video.
    c.evaluate('yaw=PI;keys.add("KeyW")')
    a.wait_for_function("pond.pads[0].z>15.45", timeout=6000)
    c.evaluate("keys.clear()")
    c.wait_for_function("pond.pads[0].z>15.4 && pond.pads[0].speed<.03")
    a.evaluate('yaw=-PI/2;keys.add("KeyW")')
    c.wait_for_function("pond.pads[0].x>7.5", timeout=6000)
    a.evaluate("keys.clear()")
    for p in pages:
        p.wait_for_function("pond.pads[0].speed<.02 && !other.s", timeout=8000)
        assert p.evaluate("""()=>{
          const pad=pond.pads[0],distance=me.root.position.distanceTo(partner.root.position)
          return me.water.pad===pad && partner.water.pad===pad &&
            distance>.48 && distance<.63 && theirs.videoWidth && !locket.hidden &&
            [me,partner].every(m=>abs(m.root.position.y-pad.level)<.01)
        }""")
    assert abs(a.evaluate("pond.pads[0].x") - c.evaluate("pond.pads[0].x")) < 0.02
    print("Both players steered the same moving lily during a two-way call")
    a.evaluate('yaw=PI;keys.add("KeyW");swimming.jump()')
    c.wait_for_function("partner.water.swim>.8 && partner.water.effort>.6")
    a.evaluate("keys.clear()")
    c.wait_for_function("other.s===0 && partner.water.swim>.95")
    assert c.evaluate("me.water.pad===pond.pads[0] && !me.water.swim")
    assert c.evaluate("theirs.videoWidth>0 && !locket.hidden && !!source")
    print(
        "Remote hop, independent dismount and tail swimming during two-way video passed"
    )
    # At the same map location one player can be on the deck while the
    # other is swimming. Also check regrouping on the lower level.
    c.evaluate("place(1.62,0)")
    a.evaluate('place(5,0);yaw=me.root.rotation.y=PI/2;keys.add("KeyW")')
    a.wait_for_function("me.root.position.x<2.1")
    a.evaluate("keys.clear()")
    c.wait_for_function("!other.s && other.x<2.1 && partner.water.swim>.95")
    assert c.evaluate("""me.root.position.y>2 && partner.root.position.y<.01 &&
                           abs(across(partner.root.position.x,partner.root.position.z))<1.1""")
    c.evaluate("regroup()")
    assert c.evaluate("me.water.swim===1 && me.root.position.y===0")
    print("Deck and river heights synchronized independently, including regrouping")
    # Exercise the slow and recovered frame rates without a real GPU or
    # waiting for a long performance sample. Keep the two peers connected.
    scales = a.evaluate("""() => {
      frameTime = frames = 0
      drawScale = 1
      for (let i=0; i<60; i++) adaptResolution(50)
      const slow = drawScale
      for (let i=0; i<190; i++) adaptResolution(16)
      return [slow, drawScale]
    }""")
    assert 0.65 <= scales[0] < 1 and scales[1] == 1, scales
    print("resolution adjustment passed")
    c.evaluate('window.saved=stream;$("#leave").click()')
    a.wait_for_function("!guests.size && peer && !other && !stream && !game.hidden")
    a.evaluate('$("#leave").click()')
    for p in pages:
        p.wait_for_function(
            "!stream && !source && !context && !theirs.srcObject && !other && !entrance.hidden"
        )
    assert c.evaluate('saved.getTracks().every(t=>t.readyState==="ended")')
    print("clean disconnect passed")
    # A guest can join without requesting either device. Simulate a
    # blocked permission prompt on the host as well.
    for p in pages:
        p.evaluate("""() => {
          window.requests = 0
          navigator.mediaDevices.getUserMedia = async () => {
            requests++
            throw new DOMException('Denied','NotAllowedError')
          }
        }""")
    c.bring_to_front()
    c.locator("#enter").click()
    c.wait_for_function("!copy.disabled")
    a.bring_to_front()
    a.fill("#code", c.evaluate("code").upper())
    a.locator("#with-media").uncheck()
    a.locator("#enter").click()
    for p in pages:
        p.wait_for_function("other && !badge.hidden && !requesting")
        assert p.evaluate('!stream && locket.hidden && context.state!=="closed"')
    assert a.evaluate("requests===0 && me===pappaModel")
    assert c.evaluate("requests===1 && me===mammaModel")
    print("female host, no permission and media opt-out passed")
    # Switch one player to touch mid-session and observe them on the other client.
    c.bring_to_front()
    mobile = c.context.new_cdp_session(c)
    mobile.send(
        "Emulation.setTouchEmulationEnabled", {"enabled": True, "maxTouchPoints": 5}
    )
    c.set_viewport_size({"width": 390, "height": 844})
    c.wait_for_function("camera.aspect < .5")

    def finger(event, x=0, y=0):
        mobile.send(
            "Input.dispatchTouchEvent",
            {
                "type": "touch" + event,
                "touchPoints": [] if event == "End" else [{"x": x, "y": y}],
            },
        )

    finger("Start", 170, 490)
    finger("End")
    c.locator("#stick").wait_for(state="visible")
    rect = c.locator("#stick").bounding_box()
    x = rect["x"] + rect["width"] / 2
    y = rect["y"] + rect["height"] / 2
    finger("Start", x, y)
    finger("Move", x, y - 70)
    a.wait_for_function("other.z<12 && other.s>runSpeed-.1", timeout=7000)
    finger("End")
    a.wait_for_function("other.s===0 && other.z<12", timeout=7000)
    print("touchscreen movement and release received by desktop partner")
    # Play a duet without media. Hold two touch points across a slide
    # while the other player adds the third note using a physical key.
    for p in pages:
        p.evaluate('life.travel("lounge");life.use({id:"piano"})')
    for p in pages:
        p.wait_for_function('other?.h?.pose==="piano"')
    rect = c.locator("#piano-keys").bounding_box()
    def chord(notes):
        mobile.send("Input.dispatchTouchEvent", {
            "type": "touchStart" if notes == [0, 2] else "touchMove",
            "touchPoints": [
                {"x": rect["x"] + (n + 0.5) * rect["width"] / 8,
                 "y": rect["y"] + rect["height"] * 0.8, "id": i + 1}
                for i, n in enumerate(notes)
            ],
        })
    chord([0, 2])
    a.wait_for_function('piano.key(0)===2 && piano.key(4)===2')
    chord([0, 3])
    a.wait_for_function('piano.key(0)===2 && !piano.key(4) && piano.key(5)===2')
    a.keyboard.down("g")
    c.wait_for_function('piano.key(7)===2')
    assert c.evaluate('!stream && piano.key(0)===1 && piano.key(5)===1')
    finger("End")
    a.keyboard.up("g")
    for p in pages:
        p.wait_for_function('!piano.key(0) && !piano.key(5) && !piano.key(7)')
    a.keyboard.down("w")
    c.wait_for_function('piano.key(1)===2')
    a.keyboard.press("Escape")
    a.keyboard.up("w")
    c.wait_for_function('!piano.key(1)')
    c.locator("#piano-close").click()
    assert all(p.evaluate('!life.pose && !keys.size && !piano.playing') for p in pages)
    print("Two-way touch and keyboard duet, slide and release without microphones passed")
    a.evaluate('$("#leave").click()')
    c.wait_for_function("!guests.size && !stream && !!peer")
    c.evaluate('$("#leave").click()')
    c.wait_for_function("!peer && !context")
    assert not errors, errors
    for p in pages:
        p.context.close()
    b.close()
