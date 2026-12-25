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
    a.evaluate('worldEdit.commit({tool:"paint",paint:4,cells:[[-1,11]]})')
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
    # Two Pappas can wear the same pattern, but each jacket must follow
    # its own wearer's arms on the third player's screen.
    for p in (a, c):
        p.evaluate('life.putOn("outfit",1); life.putOn("accessory",1)')
    d.wait_for_function("""() => {
        const jackets = [...guests.values()].map(g=>g.model.root.getObjectByName("mint"))
          .filter(m=>m?.visible);
        return jackets.length === 2 && jackets[0].geometry === jackets[1].geometry &&
          jackets[0].skeleton !== jackets[1].skeleton &&
          jackets.every(m=>m.skeleton === m.parent.skeleton);
    }""", timeout=6000)
    a.evaluate('life.putOn("outfit",0); life.putOn("accessory",0)')
    d.wait_for_function("""[...guests.values()].filter(g=>g.model.root.getObjectByName("mint")?.visible).length === 1""", timeout=6000)
    print("Matching jackets follow independent walkers and can be removed separately")
    for p in pages:
        assert abs(p.evaluate("pond.pads[0].z") - parked) < 0.01
    print("Unoccupied leaf position shared with all arrivals")
    for p in pages:
        assert p.evaluate('valleyPlots.state().cells["-1,11"].join()') == "0,4"
    c.evaluate('worldEdit.commit({kind:"bench",x:-76,z:-58,turn:0})')
    for p in pages:
        p.wait_for_function('valleyPlots.extras[0]?.p.kind==="bench"')
    d.evaluate('worldEdit.commit({...valleyPlots.extras[0].p,id:valleyPlots.extras[0].id,turn:1})')
    for p in pages:
        p.wait_for_function('valleyPlots.extras[0].p.turn===1')
    conflict = c.evaluate('worldEdit.undo().then(()=>false,e=>e.message)')
    assert conflict and "friend" in conflict, conflict
    d.evaluate("worldEdit.undo()")
    for p in pages:
        p.wait_for_function('valleyPlots.extras[0].p.turn===0')
    a.evaluate("worldEdit.undo()")
    for p in pages:
        p.wait_for_function('!valleyPlots.state().cells["-1,11"] && valleyPlots.state().revision===5')
        assert p.evaluate('valleyPlots.extras.length') == 1
    print("Quick room landscaping, guest edits and safe undo passed")
    d.evaluate('worldEdit.commit({tool:"block",paint:3,layer:5,cells:[[63,32],[64,32]]})')
    for p in pages:
        p.wait_for_function('voxels.count===2 && floor(64,32)===3 && floor(63,32,true,0)===0')
    d.evaluate("worldEdit.undo()")
    for p in pages:
        p.wait_for_function('!voxels.count && !floor(64,32)')
    print("A guest built and removed a suspended walkway for the whole room")
    for seat, p in enumerate((c, d)):
        p.evaluate("place(-76,-56.8); life.use(life.nearest())")
        assert p.evaluate("life.pose === 'sit' ? life.packet().seat : -1") == seat
        a.wait_for_function(
            "i=>[...guests.values()].filter(g=>g.state?.h?.pose==='sit').length===i",
            arg=seat + 1,
        )
        if seat == 0:
            d.wait_for_function("[...guests.values()].some(g=>g.state?.h?.pose==='sit')")
    for p in (c,d):
        assert p.evaluate("me.root.position.y-ground(-75.5,-58)>.48")
        p.evaluate('life.stop();place(-.85,13.8)')
    print("Two players sat together on the new garden bench")
    # Offer berries from one guest to a specific other guest, via the host.
    c.evaluate("place(-1.38,13.8)")
    d.evaluate("place(-.18,13.8)")
    c.wait_for_function("""[...guests.values()].every(g=>g.state &&
        !g.state.h.pose && g.model.root.position.distanceTo(me.root.position)<3.6)""",
        timeout=6000)
    def actions(p):
        assert p.locator("#daypack button:visible").count() == 1
        p.locator("#actions-toggle").click()

    c.evaluate('worldEdit.trade({action:"gather",item:"berries"})')
    d.wait_for_function("diary.decor.world?.bag?.items.berries===1")
    actions(c)
    c.locator("#rucksack").click()
    c.locator("#book-body button", has_text="Berries").first.click()
    c.locator("#book-body button", has_text="Give to @Walker 2").click()
    d.wait_for_function("diary.decor.world?.bag?.gifts.length===1")
    c.locator("#book-close").click()
    assert a.locator("#rucksack").text_content() == "Backpack"
    assert d.locator("#rucksack").text_content() == "Backpack · Gift"
    actions(d)
    d.locator("#rucksack").click()
    d.locator("#book-body button", has_text="Open gift from @Walker 1").click()
    for p in pages:
        p.wait_for_function("!diary.decor.world?.bag?.gifts.length && diary.decor.world?.bag?.items.berries===1")
    d.locator("#book-close").click()
    print("A guest wrapped a present, only the recipient got a prompt, and the shared stock balanced")
    # Player 1 has two possible partners. Only the chosen guest gets a request.
    actions(c)
    c.locator("#choose-friend").select_option(label="@Walker 2")
    assert c.locator("#friend-name").inner_text() == "@Walker 2"
    c.locator("#kiss").click()
    d.wait_for_function("life.nearest()?.label==='Accept kiss'", timeout=6000)
    assert not a.evaluate("!!life.invitation")
    actions(d)
    assert d.locator("#invite-from").inner_text() == "From @Walker 1"
    d.locator("#accept-invite").click()
    for p in (c,d):
        p.wait_for_function("life.pose==='kiss'", timeout=6000)
        p.wait_for_function('!!scene.getObjectByName("kiss-heart")', timeout=3000)
    for p in (c,d):
        p.wait_for_function("!life.pose", timeout=6000)
    print("Both players shared a standing kiss, the third player received no invitation")

    actions(c)
    c.locator("#open-book").click()
    c.locator("#book-body").get_by_role("button", name="Together", exact=True).click()
    c.get_by_role("button", name="@Walker 2", exact=True).click()
    c.get_by_role("button", name="Give blueberries", exact=True).click()
    d.wait_for_function("life.nearest()?.label==='Take blueberries'", timeout=6000)
    assert a.evaluate("life.nearest()?.label!=='Take blueberries'")
    assert d.evaluate("life.blueberries===0")
    actions(d)
    d.get_by_role("button", name="Take blueberries", exact=True).click()
    assert d.evaluate("life.blueberries===1")
    for p in pages:
        p.wait_for_function('scene.getObjectByName("berry-basket")?.visible', timeout=6000)
        assert p.evaluate("life.blueberries") == int(p is d)
    assert c.evaluate("life.pose") == "giveBerries"
    assert d.evaluate("life.pose") == "takeBerries"
    d.wait_for_function("!life.pose", timeout=6000)
    actions(d)
    d.locator("#open-book").click()
    d.locator("#book-body").get_by_role("button", name="Together", exact=True).click()
    d.get_by_role("button", name="Eat blueberries", exact=True).click()
    assert d.evaluate("life.blueberries===0")
    c.wait_for_function('scene.getObjectByName("berry-bite")?.visible', timeout=5000)
    d.wait_for_function("!life.pose", timeout=6000)
    print("Selected guest accepted and ate blueberries, everyone saw the basket")
    # No extra channel for skating. Both guest avatars and the host use
    # the usual position updates, even when the host is on another trail.
    c.evaluate('life.goto("skating")')
    d.wait_for_function("[...guests.values()].some(g=>g.model.skating)")
    d.evaluate('life.goto("skating")')
    for p in (c, d):
        p.wait_for_function("""me.skating && [...guests.values()].some(g =>
            g.model.skating && me.root.position.distanceTo(g.model.root.position) > .9 &&
            me.root.position.distanceTo(g.model.root.position) < 1.8)""", timeout=6000)
    a.wait_for_function("[...guests.values()].filter(g=>g.model.skating).length===2")
    actions(d)
    assert d.is_visible("#kiss")
    d.get_by_role("button", name="Twirl", exact=True).click()
    for p in (a, c):
        p.wait_for_function("[...guests.values()].some(g=>g.state?.h?.pose==='spin')", timeout=5000)
    d.wait_for_function("!life.pose")
    c.evaluate("""life.ask([...guests.values()].find(g=>g.model.skating), "hold")""")
    d.wait_for_function("life.nearest()?.label==='Accept hand'", timeout=6000)
    d.evaluate("life.use(life.nearest())")
    c.wait_for_function("life.pose==='hold'")
    c.keyboard.down("w")
    d.wait_for_function("me.root.position.z<icePond.z+.4", timeout=5000)
    c.keyboard.up("w")
    for p in (d, c):
        assert p.evaluate("life.pose==='hold' && me.skating")
    actions(d)
    d.locator("#kiss").click()
    c.wait_for_function("life.nearest()?.label==='Accept kiss'", timeout=6000)
    actions(c)
    assert c.locator("#interact").inner_text() == "Let go"
    c.locator("#accept-invite").click()
    for p in (d,c):
        p.wait_for_function('!!scene.getObjectByName("kiss-heart")',timeout=6000)
        assert p.evaluate("life.pose==='hold' && me.skating")
    d.evaluate("life.stop()")
    c.wait_for_function("!life.pose", timeout=6000)
    print("Both guests skated hand in hand and the third player saw the twirl")
    for p in (c, d):
        p.evaluate('life.goto("sauna")')
        actions(p)
        p.get_by_role("button", name="Enter sauna", exact=True).click()
        actions(p)
        p.get_by_role("button", name="Sit down", exact=True).click()
        a.wait_for_function(
            "n=>[...guests.values()].filter(g=>g.state?.h?.pose==='sit').length===n",
            arg=1 if p is c else 2, timeout=6000)
    for p in pages:
        p.wait_for_function("""() => ['sauna-rose','sauna-spruce'].every(name=>
            [me,...Array.from(guests.values(),g=>g.model)].some(m=>
              m.root.visible && m.root.getObjectByName(name)?.visible))""",timeout=6000)
    assert c.evaluate("life.packet().seat") != d.evaluate("life.packet().seat")
    # A kiss is an invitation, even if the bench occupies both players.
    actions(c)
    assert c.is_visible("#steam") and c.is_visible("#kiss")
    c.get_by_role("button", name="Kiss", exact=True).click()
    d.wait_for_function("life.nearest()?.label==='Accept kiss'",timeout=6000)
    assert not c.evaluate('!!scene.getObjectByName("kiss-heart")')
    actions(d)
    assert not d.is_visible("#kiss")
    assert d.locator("#interact").inner_text() == "Get up"
    d.get_by_role("button", name="Accept kiss", exact=True).click()
    for p in (c,d):
        p.wait_for_function('!!scene.getObjectByName("kiss-heart")',timeout=6000)
        assert p.evaluate("life.pose==='sit' && life.packet().seat>=0")
    print("Both players saw an accepted kiss without leaving the sauna bench")
    actions(c)
    c.get_by_role("button", name="Pour water", exact=True).click()
    d.wait_for_function("$('#steam').disabled",timeout=5000)
    assert a.evaluate("$('#steam').hidden")
    for p in (c,d):
        p.wait_for_function("""() => {
            const mist = scene.getObjectByName("Sauna mist");
            return mist?.visible && mist.material.uniforms.humidity.value > .75
        }""", timeout=8000)
        assert p.evaluate("life.pose==='sit'")
        actions(p)
        p.get_by_role("button", name="Get up", exact=True).click()
    print("Two seated skaters wore sauna hats and saw the mist build up via the host")
    # Two independent choices travel through the third player's relay.
    # The pose stays in the normal movement stream during a video call.
    for p in (c, d):
        p.evaluate('life.goto("ballet")')
        a.wait_for_function(
            "n=>[...guests.values()].filter(g=>g.state?.h?.pose==='dance').length===n",
            arg=1 if p is c else 2,
        )
    a.wait_for_function("""() => {
        const dancers=[...guests.values()].filter(g=>g.state?.h?.pose==='dance')
        return Math.abs(dancers[0].state.x-dancers[1].state.x)>1;
    }""", timeout=6000)
    c.evaluate('$("#ballet-steps").children[2].click()')
    d.evaluate('$("#ballet-steps").children[4].click()')
    for p, move in [(c, 4), (d, 2), (a, 2)]:
        p.wait_for_function("id=>[...guests.values()].some(g=>g.dance?.id===id)",arg=move,timeout=5000)
    c.evaluate('$("#ballet-steps").children[3].click()')
    d.wait_for_function("[...guests.values()].some(g=>g.dance?.id===3)",timeout=6000)
    actions(c)
    c.locator("#kiss").click()
    d.wait_for_function("life.nearest()?.label==='Accept kiss'",timeout=6000)
    actions(d)
    d.locator("#accept-invite").click()
    for p in (d,c):
        p.wait_for_function('!!scene.getObjectByName("kiss-heart")',timeout=6000)
        assert p.evaluate("life.pose==='dance'")
    for p in (c,d):
        p.evaluate("life.stop()")
    c.evaluate("""life.ask([...guests.values()].find(g=>g.state &&
        balletSite.covers(g.state.x,g.state.z)), "dance")""")
    d.wait_for_function("life.nearest()?.label==='Accept dance'", timeout=6000)
    d.evaluate("life.use(life.nearest())")
    for p in (c,d):
        p.wait_for_function("life.pose==='dance'&&!$('#ballet').hidden",timeout=6000)
    d.evaluate("life.stop()")
    c.wait_for_function("!life.pose&&$('#ballet').hidden",timeout=6000)
    for p in (c,d):
        p.evaluate('life.travel("",-.85,13.8)')
    a.wait_for_function("[...guests.values()].every(g=>!g.dance&&g.state?.h?.pose!=='dance')")
    print("Ballet marks, independent steps, queued jump and cleanup reached all players")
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
    # Two guests play as a pair through the host's data channel. The
    # host stays outside and keeps the existing call.
    def open_puzzle(game):
        c.evaluate("""i=>{
            life.travel("lounge");
            life.use({id:"puzzles"});
            $(".game-levels button").click();
            document.querySelectorAll(".game-box")[i].click();
            [...document.querySelectorAll(".game-invites button")].find(b=>b.textContent==="Invite @Walker 2").click();
        }""",game)
        d.wait_for_function('!$("#puzzle-invite").hidden',timeout=6000)
        assert a.evaluate('$("#puzzle-invite").hidden && !$("#puzzle-table").open')
        d.evaluate('$("#puzzle-join").click()')
        for seat,p in enumerate((c,d)):
            p.wait_for_function("i=>tableGames.board && tableGames.role===i",arg=seat,timeout=6000)
            assert p.evaluate('life.room==="lounge" && $("#puzzle-table").open')
        assert c.evaluate("tableGames.board.seed")==d.evaluate("tableGames.board.seed")

    def verify_solution():
        for p in (c,d):
            p.wait_for_function('tableGames.board.done && $(".solved .game-primary")',timeout=7000)
        assert c.evaluate("tableGames.board.cells")==d.evaluate("tableGames.board.cells")
        assert a.evaluate('!tableGames.board && !$("#puzzle-table").open')

    def leave_puzzle():
        c.evaluate('$("#puzzle-close").click()')
        d.wait_for_function('tableGames.role===2',timeout=6000)
        for p in (c,d):
            p.evaluate('life.travel("",-.85,13.8)')

    open_puzzle(0)
    for p,name in ((c,"Walker 2"),(d,"Walker 1")):
        p.wait_for_function('name=>$(".featured bdi")?.textContent===name',arg=name,timeout=8000)
    steps=c.evaluate("puzzleRules.routes(tableGames.board,tableGames.board.cells,tableGames.board.goal)")
    for turn,tilt in enumerate(steps,1):
        (c,d)[tilt%2].evaluate("""d=>document.querySelector('[data-cell="'+d+'"]').click()""",tilt)
        for p in (c,d):
            p.wait_for_function("n=>tableGames.board.moves===n",arg=turn,timeout=5000,polling=15)
    verify_solution()
    d.evaluate('$(".game-win .game-primary").click()')
    for p in (c,d):
        p.wait_for_function('tableGames.board.level===1 && !tableGames.board.done',timeout=5000)
    assert c.evaluate("tableGames.board.seed")==d.evaluate("tableGames.board.seed")
    leave_puzzle()
    print("Paired maze, invitation, video selection and advancing together passed")

    open_puzzle(1)
    for p in (c,d):
        p.evaluate("""()=>{
          const s=tableGames.board;
          s.cells.forEach((v,i)=>{
            if(s.owners[i]!==tableGames.role)return;
            for(;v!==s.solution[i];v=puzzleRules.rotate(v))
              document.querySelector('[data-cell="'+i+'"]').click();
          });
        }""")
    verify_solution()
    d.evaluate('$(".game-win .game-secondary").click()')
    for p in (c,d):
        p.wait_for_function('tableGames.board.kind===2 && !tableGames.board.done',timeout=5000)
    assert c.evaluate("tableGames.board.seed")==d.evaluate("tableGames.board.seed")
    leave_puzzle()
    print("Paired garden rotations and switching game boxes passed")

    open_puzzle(2)
    assert c.locator(".coordinate.column").count()==d.locator(".coordinate.row").count()==6
    assert c.locator(".coordinate.row").count()==d.locator(".coordinate.column").count()==0
    d.evaluate('$(".quilt-tile").click();$(".quilt-tile").click()')
    c.wait_for_function('tableGames.board.cells[0]===2',timeout=6000)
    c.evaluate('$(".game-tools button:nth-child(3)").click()')
    d.wait_for_function("tableGames.board.cells[0]===1",timeout=6000)
    d.evaluate('$(".game-tools button:nth-child(4)").click();$(".game-tools button:last-child").click()')
    c.wait_for_function("tableGames.board.moves===0",timeout=6000)
    for p in (c,d):
        p.evaluate("""()=>tableGames.board.solution.forEach((v,i)=>{
          if(i%2===tableGames.role&&v===1)document.querySelectorAll('.quilt-tile')[i].click();
        })""")
    verify_solution()
    leave_puzzle()
    print("Split quilt clues, quick taps, shared undo and restart passed")

    open_puzzle(3)
    def enter_guess(guess):
        for p in (c,d):
            p.evaluate("""guess=>guess.forEach((v,i)=>{
              if(i%2!==tableGames.role)return;
              document.querySelectorAll('.vault-slot')[i].click();
              document.querySelectorAll('.vault-fruit button')[v].click();
            })""",guess)
        for p in (c,d):
            p.wait_for_function('g=>tableGames.board.cells.join()===g.join()',arg=guess,timeout=6000)
        d.evaluate('$(".game-side .game-primary").click()')
    codeword=c.evaluate('tableGames.board.solution')
    enter_guess(codeword[1:]+codeword[:1])
    for p in (c,d):
        p.wait_for_function('tableGames.board.guesses.length===1',timeout=6000)
    assert c.locator(".vault-score").all_text_contents()==["0","?"]
    assert d.locator(".vault-score").all_text_contents()==["?","4"]
    enter_guess(codeword)
    verify_solution()
    leave_puzzle()
    print("Split vault feedback and shared final combination passed")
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
