"""Run two phones against the built app and a disposable SQLite valley.

Run npm run build first. The browser requests are passed directly into
the worker on stdin. No live valley, service worker, alerts or media.
"""

import base64
import json
import os
import subprocess
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import sync_playwright


root = Path(__file__).resolve().parents[1]
server = """
import app from './build/server/index.js';
import {localEnv} from './server/local.mjs';
import {createInterface} from 'node:readline';
const env=localEnv();
for await (const line of createInterface({input:process.stdin})) {
  const {url,method,body}=JSON.parse(line);
  const req=new Request(url,{method,headers:{"Content-Type":"application/json"},body});
  const result=await app.fetch(req,env,{waitUntil:()=>{}});
  console.log(JSON.stringify({status:result.status,type:result.headers.get("content-type"),
      data:Buffer.from(await result.arrayBuffer()).toString("base64")}));
}
"""
errors = []
channels = {}
origin = "https://game.test/"


def dispatch(route):
    req = route.request
    if not req.url.startswith(origin):
        return route.abort()
    payload = dict(url=req.url, method=req.method, body=req.post_data)
    worker.stdin.write(json.dumps(payload) + "\n")
    worker.stdin.flush()
    reply = json.loads(worker.stdout.readline())
    route.fulfill(
        status=reply["status"],
        body=base64.b64decode(reply["data"]),
        content_type=reply["type"],
    )


def relay(socket):
    key = parse_qs(urlparse(socket.url).query)["id"][0]
    channels[key] = socket

    def send(message):
        d = json.loads(message)
        if d.get("dst") in channels:
            channels[d["dst"]].send(json.dumps(dict(d, src=key)))

    socket.on_message(send)
    socket.send('{"type":"OPEN"}')


def wait(page, condition):
    page.wait_for_function(condition, polling=100, timeout=30000)


def phone(name):
    ctx = browser.new_context(
        viewport={"width": 393, "height": 852},
        has_touch=True, is_mobile=True, service_workers="block",
    )
    ctx.route("**/*", dispatch)
    ctx.route_web_socket("**/*", relay)
    ctx.add_init_script("window.requestAnimationFrame=f=>setTimeout(()=>f(performance.now()),110)")
    p = ctx.new_page()
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto(origin, timeout=120000)
    p.evaluate("""name=>{
      renderer.render=()=>{};
      $("#username").value=name;
      $(name==="Pear"?"#mamma":"#pappa").checked=true;
      $("#with-media").checked=false;
      $("#enter").click();
    }""", name)
    wait(p, "!$('#valley-home').hidden")
    return p


def enter(page):
    wait(page, "!!$('.v-card .primary:enabled')")
    page.evaluate("$('.v-card .primary').click()")
    wait(page, "diary.shared && !!activeValley?.visit && peer?.open")


with subprocess.Popen(
    ["node", "--input-type=module", "-e", server],
    stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, cwd=root
) as worker, sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"), args=["--enable-unsafe-swiftshader"]
    )
    a = phone("Moss")
    a.evaluate("$('#v-create').click();$('#v-submit').click()")
    enter(a)
    token = a.evaluate("valleyHome.inside('invite').then(r=>r.invite)")
    a.evaluate('worldEdit.commit({tool:"paint",paint:4,cells:[[-1,11],[-1,12]]})')
    b = phone("Pear")
    b.evaluate("""token=>{
      $('#v-paste').click();$('#v-value').value=token;$('#v-submit').click()
    }""", token)
    enter(b)
    wait(a, "guests.size===1")
    wait(b, "guests.size===1 && softGround.paint(-1,11)===4")
    print("Both devices joined by private invite and loaded the paving.")
    b.evaluate('worldEdit.commit({id:"lighthouse",kind:"lighthouse",x:-2,z:-58,turn:3})')
    wait(a, "beaconSite.x===-2 && worldEdit.get('lighthouse').turn===3")
    a.evaluate('worldEdit.commit({kind:"bench",x:-76,z:-58,turn:1})')
    wait(b, "valleyPlots.extras.length===1 && !valid(-76,-58)")
    b.evaluate('worldEdit.undo()')
    wait(a, "landmarks.isOriginal('lighthouse') && valleyPlots.state().revision===4")
    assert a.evaluate("valleyPlots.extras.length===1")
    print("The guest moved and restored the lighthouse without removing the host's bench.")
    a.evaluate('worldEdit.commit({tool:"fill",cells:[[63,32],[64,32],[65,32]]})')
    wait(b, "ground(63,32)>0 && ground(64,32)>0")
    b.evaluate('worldEdit.commit({tool:"block",paint:1,layer:4,cells:[[63,32],[64,32],[65,32]]})')
    wait(a, "voxels.stack(64,32)==='00001' && voxels.count===3")
    assert a.evaluate("worldEdit.undo().then(()=>false,e=>e.message.includes('friend'))")
    a.evaluate('worldEdit.commit({tool:"block",paint:4,layer:5,cells:[[64,32]]})')
    wait(b, "voxels.stack(64,32)==='000014'")
    assert b.evaluate("worldEdit.undo().then(()=>false,e=>e.message.includes('friend'))")
    print("Both phones saw the new land and blocks, and stale undo protected the other builder.")
    b.evaluate("end()")
    wait(a, "guests.size===0")
    b.reload(timeout=120000)
    b.evaluate("renderer.render=()=>{}")
    enter(b)
    wait(b, "guests.size===1 && valleyPlots.state().revision===7")
    assert b.evaluate("voxels.count===4 && floor(64,32)===3 && floor(64,32,false,0)<.23")
    assert b.evaluate("softGround.paint(-1,12)===4 && !valid(-76,-58) && landmarks.isOriginal('lighthouse')")
    assert b.evaluate("JSON.stringify(valleyPlots.state())") == a.evaluate("JSON.stringify(valleyPlots.state())")
    assert not errors, errors
    print("Saved valley, collisions and artwork agree after a full reload.")
    a.evaluate('worldEdit.trade({action:"gather",item:"apples"})')
    wait(b, "diary.decor.world?.bag?.items.apples===1")
    b.evaluate('worldEdit.trade({action:"gather",item:"apples"})')
    wait(a, "diary.decor.world?.bag?.items.apples===2")
    a.evaluate('worldEdit.trade({action:"make",item:"cider"})')
    wait(b, "diary.decor.world?.bag?.items.cider===1")
    b.evaluate('worldEdit.trade({action:"wrap",item:"cider",from:"Pear",to:"Moss"})')
    wait(a, "diary.decor.world?.bag?.gifts.length===1")
    a.evaluate('worldEdit.trade({action:"open",id:diary.decor.world.bag.gifts[0].id})')
    wait(b, "diary.decor.world?.bag?.items.cider===1")
    b.evaluate('worldEdit.trade({action:"display",item:"cider",slot:"table"})')
    wait(a, "diary.decor.world?.bag?.home.table==='cider'")
    assert not errors, errors
    print("Both devices gathered, crafted, exchanged a present and set the kitchen table.")

    # Start on the same revision without waiting for the household refresh.
    a.evaluate('worldEdit.trade({action:"gather",item:"honeycomb"})')
    b.evaluate('worldEdit.trade({action:"gather",item:"honeycomb"})')
    for p in (a,b):
        wait(p, "diary.decor.world?.bag?.items.honeycomb===2")
    a.evaluate('worldEdit.trade({action:"make",item:"taper"})')
    duplicate = b.evaluate('worldEdit.trade({action:"make",item:"taper"}).then(()=>false,e=>e.message)')
    assert duplicate and "enough" in duplicate, duplicate
    for p in (a,b):
        wait(p, "diary.decor.world?.bag?.items.taper===1 && !diary.decor.world.bag.items.honeycomb")
    b.evaluate('worldEdit.trade({action:"display",item:"taper",slot:"mantel"})')
    wait(a, "diary.decor.world?.bag?.home.mantel==='taper'")
    for p in (a,b):
        p.evaluate('life.travel("lounge")')
        assert p.evaluate("life.model.pieces.fire.children.some(m=>m.name==='Beeswax candle')")
        p.evaluate('life.travel("kitchen")')
        assert p.evaluate("life.model.pieces.dining.children.some(m=>m.name==='Fresh apple juice')")
    assert not errors, errors
    print("Overlapping harvests combined. The same wax could only be spent once. Both rooms matched.")

    a.evaluate('life.goto("harbour");life.row()')
    wait(b, "other?.h?.mode==='row'")
    b.evaluate('life.goto("harbour");life.row()')
    wait(a, "other?.h?.mode==='row'")
    for p in (a,b):
        assert p.evaluate("hypot(other.x-me.root.position.x,other.z-me.root.position.z)>1.8")
        p.evaluate("keys.add('KeyW')")
    for p in (a,b):
        wait(p, "me.root.position.z<0 && other.z<0 && other.h.mode==='row'")
        p.evaluate("keys.clear()")
    assert not errors, errors
    print("Both players launched separate boats and saw each other cross into the sound.")
    browser.close()
    worker.stdin.close()
