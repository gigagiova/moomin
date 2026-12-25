"""Rebuild the tiny editor thumbnails from the actual game models.

Run python tests/render_catalog.py --write with Playwright installed. Copy the printed
list into valley-editor.js after adding or reordering models in the atlas.
"""

import argparse
import base64
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--write", action="store_true", help="Replace the existing atlas")
options = parser.parse_args()
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"), args=["--enable-unsafe-swiftshader"]
    )
    page = browser.new_page()
    page.add_init_script("window.requestAnimationFrame = () => {}")
    page.goto((root / "index.html").as_uri(), timeout=90000)
    names, data = page.evaluate(
        """() => {
          const names = [...Object.keys(gardenArt.kinds), ...Object.keys(landmarks.defaults), ...Object.keys(worldPlan.supplies)];
          const size=80, atlas=document.createElement("canvas");
          atlas.width=size*names.length;
          atlas.height=size;
          const out=atlas.getContext("2d");
          out.imageSmoothingQuality="high";
          const draw=new T.WebGLRenderer({antialias:true,alpha:true});
          draw.setSize(size*3,size*3);
          draw.clippingPlanes=[new T.Plane(vec(0,1,0),.005)];
          const stage=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.1,90);
          const light=new T.DirectionalLight(0xffefd6,2.1);
          light.position.set(-5,7,5);
          const rim=new T.DirectionalLight(0xffefbb,1.9);
          rim.position.set(1,2,-3);
          stage.add(light,rim,new T.HemisphereLight(0xfffaff,0xffddb5,1.5));
          for (const [i,name] of names.entries()){
            const model=worldPlan.supplies[name]?gardenArt.trailModel(name,true):gardenArt.preview(name)||landmarks.preview(name);
            const flat=["picnic","stepping","garden","pie","tart","supper"].includes(name);
            camera.position.set(10,flat?34:12,27);
            camera.lookAt(0,0,0);
            camera.updateMatrixWorld();
            stage.add(model);
            model.updateMatrixWorld();
            // Fit to all visible vertices after clipping buried roots and posts.
            const bounds=new T.Box3(), v=vec();
            model.traverseVisible(node=>{
              if(!node.isMesh)return;
              const pos=node.geometry.attributes.position;
              for(let j=0;j<pos.count;j++) {
                v.fromBufferAttribute(pos,j).applyMatrix4(node.matrixWorld);
                if(v.y>=-.01)bounds.expandByPoint(v.applyMatrix4(camera.matrixWorldInverse));
              }
            });
            const c=bounds.getCenter(vec()), s=bounds.getSize(vec());
            const r=Math.max(s.x,s.y)*.54;
            Object.assign(camera,{left:c.x-r,right:c.x+r,top:c.y+r,bottom:c.y-r});
            camera.updateProjectionMatrix();
            draw.render(stage,camera);
            out.drawImage(draw.domElement,i*size,0,size,size);
            stage.remove(model);
          }
          draw.dispose();
          return [names,atlas.toDataURL("image/webp",.78).split(",")[1]];
        }"""
    )
    browser.close()

if options.write:
    (root / "art" / "valley-catalog.webp").write_bytes(base64.b64decode(data))
else:
    assert " ".join(names) in (root / "valley-editor.js").read_text()
print(" ".join(names))
