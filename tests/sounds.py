"""Render real footsteps, stereo animal calls and a landmark visit offline."""

import os
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
url = os.getenv("GAME_URL") or (root / "index.html").as_uri()
with sync_playwright() as pw:
    if os.getenv("WEBKIT"):
        browser = pw.webkit.launch(executable_path=os.environ["WEBKIT"])
    else:
        browser = pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM"), args=["--enable-unsafe-swiftshader"]
        )
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("window.requestAnimationFrame = f => { window.tick = f }")
    page.goto(url, timeout=60000)
    result = page.evaluate("""async () => {
        entrance.hidden=true
        renderer.render=()=>{}
        const rate=24000
        let now=0
        Date.now=()=>start+now*1000
        context=new OfflineAudioContext(2,rate*26,rate)
        Object.defineProperties(context,{
            state:{value:"running"},currentTime:{get:()=>now}
        })

        // Six alternating landings with the real gait and keyboard controls.
        place(bridgeX(1),1)
        yaw=me.root.rotation.y=Math.atan(-.3)
        function frame(){now+=.04; tick(last+40)}
        frame()
        keys.add("KeyW")
        for(let i=0;i<40;i++)frame()
        keys.clear()
        frame()

        // Exercise the room switch, camera reversal, and a listen-only call.
        const {x,z}=me.root.position
        const frog=()=>valleySounds.animal("frog",x+2,z,293.66)
        const effects=document.querySelector("#effects")
        now=2; effects.click()
        now=2.2; frog()
        now=3; effects.click()
        now=3.5; yaw=0; frog()
        now=4.25; yaw=Math.PI; frog()
        now=5; guests.set("friend",{source:true})
        valleySounds.move(.04,0,0)
        now=5.4; yaw=0; frog()
        now=6; guests.clear()
        valleySounds.move(.04,0,0)

        // Stay at the tent, step outside briefly, then return after a rest.
        const visit=d=>valleySounds.visit("camp",d,.25,x,z)
        now=6.5; visit(0)
        now=8.5; visit(0)
        now=10; visit(7)
        now=11; visit(0)
        now=19; visit(0)
        now=19.5; visit(7)
        now=20; visit(0)

        // Compare equal-distance steps on moss, path and bridge. Isolate
        // each landing so no other animal or landmark changes its peak.
        const player=me
        const surfaces=[{x:-5,z:9},{x:path(10),z:10},{x:bridgeX(0),z:0}]
        surfaces.forEach((position,i)=>{
          now=22+i
          me={root:{position,visible:true},soles:[position,position],plantedFoot:0}
          valleySounds.move(.04,walkSpeed,0)
          now+=.3
          me.plantedFoot=1
          valleySounds.move(.04,runSpeed,0)
          now+=.3
          guests.set("buddy",{model:{...me},state:{s:walkSpeed}})
          valleySounds.move(.04,0,0)
          guests.clear()
        })
        me=player
        // A held middle C, then a soft damper release in the shared mix.
        now=25
        const release=valleySounds.pianoNote(60,true)
        now=25.35
        release()
        const audio=await context.startRendering()
        function peak(a,b,channel=1) {
          const samples=audio.getChannelData(channel).subarray(a*rate,b*rate)
          return samples.reduce((p,v)=>Math.max(p,Math.abs(v)),0)
        }
        let beats=0, prior=-1
        for(let i=0;i<180;i++){
          if(peak(i/100,(i+1)/100)<.002)continue
          if(i-prior>10)beats++
          prior=i
        }
        return {
          beats, muted:peak(2,3)===0,
          piano:[peak(25,25.25),peak(25.3,25.35),peak(25.8,26)],
          steps:surfaces.map((_,i)=>{
            const t=22+i
            return {walk:peak(t,t+.25), onset:peak(t,t+.008),
              run:peak(t+.3,t+.55), friend:peak(t+.6,t+.85)}
          }),
          chime:peak(3,3.12)>.005 && peak(3.13,3.3)>.005 && peak(3.3,3.5)===0,
          stereo:peak(3.5,4)>peak(3.5,4,0)*2 && peak(4.25,4.75,0)>peak(4.25,4.75)*2,
          callRatio:peak(5.4,6)/peak(3.5,4),
          visits:peak(6.5,8)>.005 && peak(8,20)===0 && peak(20,22)>.005,
        }
    }""")
    assert result["beats"] == 6, result
    attack, held, damped = result["piano"]
    assert 0.02 < held < attack < 0.19 and damped == 0, result["piano"]
    for step in result["steps"]:
        assert 0.002 < step["walk"] < 0.011, step
        assert step["onset"] < 0.55 * step["walk"], step
        assert 0.9 < step["run"] / step["walk"] < 1.1, step
        assert 0.44 < step["friend"] / step["walk"] < 0.65, step
    assert result["chime"], result
    assert result["muted"] and result["stereo"] and result["visits"], result
    assert 0.35 < result["callRatio"] < 0.45, result
    assert not errors, errors
    print(
        "Soft footsteps, gait, effects switch, stereo, call mix and campsite rests passed",
        result,
    )
    browser.close()
