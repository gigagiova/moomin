"""Check touch activation, interruption recovery and iPhone audio routing."""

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
    device = browser.new_context(**pw.devices["iPhone 13"])
    device.route_web_socket("**/*", lambda ws: ws.send('{"type":"OPEN"}'))
    page = device.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    # Use real Web Audio nodes and the browser's rendering clock. Desktop
    # engines lack the iOS session selector and native phone interruptions.
    page.add_init_script("""
        Object.defineProperty(navigator, "standalone", {value:true})
        Object.defineProperty(navigator, "audioSession", {value:{type:"auto"}})
        window.requestAnimationFrame = f => {window.tick = f}
        window.starts = 0
        const startBuffer = AudioBufferSourceNode.prototype.start
        AudioBufferSourceNode.prototype.start = function(...args) {
            starts++
            return startBuffer.apply(this, args)
        }
    """)
    page.goto(url, timeout=90000)
    page.evaluate("""() => {
        renderer.render=()=>{}
        entry.elements.character.value="mamma"
        $("#username").value="Fern"
        $("#with-media").checked=false
    }""")
    page.locator("#enter").tap()
    if page.is_visible("#v-room"):
        page.locator("#v-room").tap()
        page.locator("#enter").tap()

    def running():
        page.wait_for_function(
            "context.state==='running' && sound.hidden", polling=50, timeout=8000
        )

    running()
    assert page.evaluate("starts===2 && navigator.audioSession.type==='playback'")
    assert page.evaluate("!guests.size && !stream")
    page.evaluate("context.suspend()")
    page.locator("#sound").wait_for(state="visible")
    page.locator("#sound").tap()
    running()
    print("Tap to enter, chime and solo resume passed")

    page.evaluate("""async () => {
        await context.suspend()
        Object.defineProperty(context, "state", {value:"interrupted", configurable:true})
        context.resume = () => Promise.reject(new Error("Waiting for a tap"))
        document.dispatchEvent(new Event("visibilitychange"))
    }""")
    assert page.is_visible("#sound")
    page.evaluate("""() => {
        context.resume = function() {
            delete this.state
            delete this.resume
            return this.resume()
        }
    }""")
    page.locator("#stick").tap()
    running()
    page.evaluate("context.suspend()")
    page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    running()
    print("Interrupted audio, joystick retry and automatic foreground resume passed")

    page.evaluate("""() => {
        Object.defineProperty(context, "currentTime", {value:1, configurable:true})
        context.suspend = function() {
            delete this.currentTime
            delete this.suspend
            return this.suspend()
        }
        window.dispatchEvent(new Event("pageshow"))
    }""")
    page.wait_for_function(
        "!Object.hasOwn(context,'currentTime')", polling=50, timeout=4000
    )
    running()
    print("Frozen clock recovered after returning to the app")

    page.locator("#room").tap()
    page.locator("#effects").tap()
    assert page.evaluate("navigator.audioSession.type==='auto'")
    audio = page.evaluate("""async () => {
        const session=navigator.audioSession
        guests.set("friend",{source:true})
        soundState()
        const states=[session.type]
        Object.defineProperty(navigator,"mediaDevices",{value:{
            getUserMedia:async () => {
                states.push(session.type)
                throw new Error("Permission denied")
            }
        }})
        await requestMedia(true,false)
        states.push(session.type)
        guests.clear()
        soundState()
        states.push(session.type)
        return states
    }""")
    assert audio == ["playback", "play-and-record", "playback", "auto"], audio
    before = page.evaluate("starts")
    page.locator("#effects").tap()
    assert page.evaluate("starts") == before + 2
    page.locator("#leave").tap()
    assert page.evaluate(
        "!context && sound.hidden && navigator.audioSession.type==='auto'"
    )
    assert not errors, errors
    print("Listening, denied microphone, unmute chime and room exit passed")
    browser.close()
