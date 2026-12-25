"""Measure reachable ground from spawn on a half-unit grid, plus exact bridge walks."""

import os
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
url = os.getenv("GAME_URL") or (root / "index.html").as_uri()
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"), args=["--enable-unsafe-swiftshader"]
    )
    page = browser.new_page()
    page.goto(url, timeout=60000)
    result = page.evaluate("""()=>{
        const edge=605,area=edge*edge,visited=new Uint8Array(area)
        const i=(x,z)=>Math.round(x*2+302)+edge*Math.round(z*2+302)
        const queue=[i(-.85,13.8)]
        visited[queue[0]]=2
        for(let k=0;k<queue.length;k++){
          for(let offset of [-1,1,-edge,edge]){
            let u=queue[k]+offset
            if(visited[u])continue
            const x=((u%edge)-302)/2,z=(Math.floor(u/edge)-302)/2
            visited[u]=1
            if(valid(x,z)){queue.push(u);visited[u]=2}
          }
        }
        // Start on dry land and walk off the opposite end of the ramp.
        const bank=typeof bridgeEnd==="undefined"?6:bridgeEnd+.5
        let crossings=[]
        for(const dx of (typeof bridgeOffsets==="undefined"?[0]:bridgeOffsets)){
          let p=vec(dx+bridgeX(bank),0,bank),rise=0
          for(let j=0;j<Math.ceil(2*bank/.05);j++){
            const q=advance(p,vec(.015,0,-.05))
            rise=max(rise,abs(floor(p.x,p.z)-floor(q.x,q.z)))
            p=q
          }
          crossings.push([dx,visited[i(dx+1.62,0)]===2,p.z,rise])
        }
        // A prop may block its own centre. Check that the player can walk
        // close enough to trigger each encounter, starting from the lobby.
        const encounters={}
        if(typeof story!=="undefined") for(const s of story.sites){
          if(!s.sound)continue
          let closest=Infinity
          for(let x=Math.floor(s.x)-4;x<=s.x+4;x+=.5)
            for(let z=Math.floor(s.z)-4;z<=s.z+4;z+=.5)
              if(visited[i(x,z)]===2)closest=min(closest,hypot(x-s.x,z-s.z))
          encounters[s.sound]=closest
        }
        return {area:queue.length/4,bank,crossings,encounters}
    }""")
    print(result)
    if not os.getenv("BASELINE"):
        assert result["area"] > 25000
        assert len(result["crossings"]) == 3
        for dx, reached, z, slope in result["crossings"]:
            assert reached and z <= -result["bank"] + 0.001 and slope < 0.012, (
                dx, reached, z, slope
            )
        assert set(result["encounters"]) == {
            "camp",
            "tea",
            "hat",
            "sea",
            "comet",
            "theatre",
            "herbarium",
        }
        assert max(result["encounters"].values()) < 3
    browser.close()
