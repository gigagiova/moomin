# Two real WebRTC endpoints using fake cameras and a local signaling stub.
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse, parse_qs
import json
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])
    ctx = b.new_context(viewport={'width': 700, 'height': 430})
    peers = {}

    def route(ws):
        k = parse_qs(urlparse(ws.url).query)['id'][0]
        peers[k] = ws

        def relay(msg):
            data = json.loads(msg)
            if data.get('dst') in peers:
                data['src'] = k
                peers[data['dst']].send(json.dumps(data))
        ws.on_message(relay)
        ws.send('{"type":"OPEN"}')
    ctx.route_web_socket('**/*', route)
    ctx.add_init_script('window.requestAnimationFrame=f=>setTimeout(()=>f(performance.now()),110);')
    pages = []
    errors=[]
    for i in range(2):
        p = ctx.new_page()
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.goto((Path(__file__).resolve().parents[1] / 'index.html').as_uri())
        p.evaluate('renderer.render=()=>{};document.querySelector("#invite").click()')
        pages.append(p)
    a, c = pages
    a.evaluate('document.querySelector("#pappa").click();document.querySelector("#host").click()')
    a.wait_for_function('!copy.hidden', timeout=12000)
    code = a.evaluate('code')
    c.fill('input', code)
    c.evaluate('document.querySelector("form").requestSubmit()')
    assert a.evaluate('me===pappaModel')
    assert c.evaluate('me===mammaModel')
    for p in pages:
        p.wait_for_function('!!other', timeout=20000)
    a.evaluate('keys.add("KeyW");offset+=900')
    c.wait_for_function('other.z<12.5&&cycle()>.5')
    a.evaluate('keys.clear()')
    print('walk and time synced')
    for p in pages:
        p.evaluate('call.click()')
    for p in pages:
        p.wait_for_function('theirs.videoWidth>0', timeout=25000)
    print('video both ways')
    a.evaluate('mic.click();cam.click()')
    assert a.evaluate('stream.getTracks().every(t=>!t.enabled)')
    a.evaluate('call.click()')
    c.wait_for_function('!stream', timeout=5000)
    print('media stopped')
    # A straight walk from spawn follows the slanted deck all the way across.
    result=a.evaluate('''() => {
      const p=vec(-.85,0,13.8)
      let maxRise=0
      for(let i=0;i<380;i++){
        const next=advance(p,vec(0,0,-.06))
        maxRise=Math.max(maxRise,Math.abs(floor(p.x,p.z)-floor(next.x,next.z)))
        p.copy(next)
      }
      return [p.z,maxRise]
    }''')
    assert result[0]<-6 and result[1]<.14,result
    print('bridge crossing passed')
    # Exercise the slow and recovered frame rates without a real GPU or
    # waiting for a long performance sample. Keep the two peers connected.
    scales = a.evaluate('''() => {
      frameTime = frames = 0
      drawScale = 1
      for (let i=0; i<60; i++) adaptResolution(50)
      const slow = drawScale
      for (let i=0; i<190; i++) adaptResolution(16)
      return [slow, drawScale]
    }''')
    assert 0.65 <= scales[0] < 1 and scales[1] == 1, scales
    print('resolution adjustment passed')
    assert not errors,errors
