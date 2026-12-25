// Wrap a row of cumulus banks around the valley. Build the sunlit relief of
// the overlapping lobes once instead of marching rays through them each frame.
// Each pixel looks into the cloud along the local radius of the sky sphere.
function cloudBanks() {
  const width = 3072,
    height = 320,
    units = width / tau;
  const depth = new Float32Array(width * height);
  const data = new Uint8Array(depth.length * 4);
  function puff(cx, cy, cz, rx, ry, rz) {
    for (
      let y = max(0, Math.ceil(cy - ry));
      y <= min(height - 1, cy + ry);
      y++
    ) {
      const v = (y - cy) / ry;
      const extent = rx * Math.sqrt(1 - v * v);
      for (let x = Math.ceil(cx - extent); x <= cx + extent; x++) {
        const u = (x - cx) / rx;
        const k = y * width + ((x + width) % width);
        const front = cz + rz * Math.sqrt(max(0, 1 - u * u - v * v));
        const blend = max(0, 3 - abs(front - depth[k]));
        depth[k] = max(depth[k], front) + (blend * blend) / 12;
      }
    }
  }
  function bank(azimuth, base, size) {
    const x = azimuth * units,
      y = base * units,
      r = size * units;
    // A broad belly and asymmetrical crest, with smaller trailing wisps.
    puff(x, y, 0, r, 0.182 * r, 0.29 * r);
    const peak = 0.64 * rand() - 0.32;
    for (let i = 0; i < 11; i++) {
      const u = i * 0.194 - 0.97;
      const l =
        r * (0.081 + 0.073 * rand() + 0.245 * Math.exp(-6 * (u - peak) ** 2));
      puff(x + u * r, y + 0.45 * l, -0.058 * r, l * 1.12, l, l * 0.85);
      puff(
        x + (u + 0.13) * r,
        y - 0.15 * l,
        0.114 * r,
        l * 0.8,
        l * 0.43,
        l * 0.65,
      );
      puff(
        x + (u - 0.09) * r,
        y + l * 0.92,
        0.012 * r,
        l * 0.36,
        l * 0.34,
        l * 0.56,
      );
    }
  }
  const state = seed;
  seed = 7384;
  for (const [x, y, r] of [
    [-0.72, 0.1, 0.255],
    [-0.39, 0.186, 0.157],
    [-0.21, 0.249, 0.159],
    [0.075, 0.151, 0.078],
    [0.149, 0.266, 0.07],
    [0.51, 0.179, 0.19],
    [0.68, 0.295, 0.176],
    [0.94, 0.104, 0.119],
  ])
    bank(x, y, r);
  for (let i = 0; i < 16; i++)
    bank(1.16 + i * 0.274, 0.095 + rand() * 0.221, 0.11 + rand() * 0.103);
  for (let i = 0; i < 30; i++)
    bank((i * tau) / 30, 0.031 + rand() * 0.05, 0.09 + rand() * 0.183);
  seed = state;
  // The gradients give each puff a rounded face. Sample the neighboring
  // bulges toward the sun to shade the little folds where the puffs meet.
  for (let i = width; i < depth.length - 13 * width; i++) {
    if (depth[i] <= 0) continue;
    const dx = 0.5 * (depth[i - 1] - depth[i + 1]),
      dy = 0.5 * (depth[i - width] - depth[i + width]);
    const z = 1 / Math.sqrt(1 + dx * dx + dy * dy);
    const lit = 0.47 + z * (0.29 * dx + 0.46 * dy + 0.068);
    const shadow = max(
      0,
      depth[i + width * 6 + 5] - depth[i] - 2,
      depth[i + width * 12 + 9] - depth[i] - 4,
    );
    data[4 * i] = clamp(lit - 0.021 * shadow, 0, 1) * 255;
    data[4 * i + 1] = (1 - z) * 255;
    data[4 * i + 2] = clamp(depth[i] / 18, 0, 1) * 255;
    data[4 * i + 3] = smooth(depth[i] / 2.3) * 255;
  }
  const t = new T.DataTexture(data, width, height);
  t.wrapS = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
const sky = new T.Mesh(
  new T.SphereGeometry(264, 48, 32),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      haze: { value: scene.fog.color },
      night: darkness,
      dusk: twilight,
      toSun: sunDirection,
      pattern: { value: grainMap },
      clouds: { value: cloudBanks() },
      time: clockTime,
    },
    vertexShader: `
 varying vec3 v;
 void main(){
   v=position;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   gl_Position.z=gl_Position.w;
 }`,
    fragmentShader: `
 uniform vec3 haze,toSun;
 uniform float night,dusk,time;
 uniform sampler2D pattern, clouds;
 varying vec3 v;
 void main(){
   vec3 d=normalize(v);
   float y=max(0.,d.y);
   vec3 zenith=mix(vec3(.022,.251,1.04),vec3(.008,.015,.086),night);
   vec3 c=mix(haze,zenith,smoothstep(-.018,.248,y));
   c+=vec3(.17,.18,.09)*(1.-night)*exp(-9.*y);
   c+=night*vec3(.098,.024,.041)*exp(-pow(abs(y-.08)*14.,2.));
   c=mix(c,vec3(1.,.51,.34),.75*dusk*exp(-y*6.));
   float sunGap=distance(d,toSun);
   float shine=(1.-night)*(.29*exp(-sunGap*4.4)+2.3*exp(-sunGap*15.));
   c+=vec3(1.,.78,.44)*shine;

   // The pearl disk scatters a warm veil across the nearer cloud rims.
   vec3 moon=normalize(vec3(.008,.22,-1.));
   float m=distance(d,moon);
   float edge=1.-smoothstep(.055,.058,m);
   vec2 surface=(d.xy-moon.xy)*18.;
   vec3 lunar=texture2D(pattern,surface*.196+.31).rgb;
   float n=smoothstep(.34,.66,lunar.r+.065*(lunar.g-.5));
   float lambert=clamp(.65+.3*surface.y-.35*surface.x,0.,1.);
   vec3 light=mix(vec3(.262,.195,.221),vec3(1.67,1.38,.889),n*.74+lambert*.26);
   light+=vec3(.64,.45,.26)*smoothstep(.042,.056,m);
   float halo=.098*exp(-4.1*m)+.26*exp(-16.*m);
   c+=night*vec3(1.,.76,.7)*halo;
   c=mix(c,light,night*edge);

   // Fine fibrous edges flutter as the banks drift across the sky.
   vec2 uv=vec2(atan(d.x,-d.z)*.15915494-time*.000205,y*1.52789);
   vec3 air=texture2D(pattern,uv*vec2(28.,2.9)).rgb-.5;
   vec4 cloud=texture2D(clouds,uv+air.rg*vec2(.0024,.008));
   float lit=clamp(cloud.r+air.r*.14+air.g*.05,0.,1.);
   vec3 white=mix(vec3(.228,.389,.685),vec3(1.94,1.77,1.45),smoothstep(.29,.92,lit));
   vec3 indigo=mix(vec3(.019,.023,.084),vec3(.174,.102,.249),lit*lit);
   vec3 bank=mix(white,indigo,night)+dusk*vec3(.68,.27,.12)*lit;
   bank+=vec3(.91,.67,.57)*cloud.g*(.38+4.*halo*night)*lit;
   float coverage=cloud.a*smoothstep(.003,.109,y)*(.72+.28*cloud.b);
   coverage*=1.-night*(.23+.72*(1.-smoothstep(.05,.101,m)));
   c=mix(c,bank,coverage);
   c+=vec3(1.,.72,.41)*shine*(.4+coverage*(.2+.65*cloud.g));
   // A narrow apricot and opal halo breaks up behind the passing clouds.
   vec3 bands=(sunGap-vec3(.265,.279,.293))*29.;
   c+=vec3(.23,.18,.27)*exp(-bands*bands)*(1.-coverage)*(1.-night);
   c+=vec3(3.9,3.47,1.9)*(1.-night)*(1.-.7*coverage)*(1.-smoothstep(.049,.054,sunGap));
   gl_FragColor=vec4(c,1.);
 }`,
  }),
);
// Draw these backgrounds after the land and walkers so early depth testing
// can skip cloud and wave shading behind the opaque scenery.
sky.renderOrder = 0.5;
scene.add(sky);

// Drift through a repeating volume of pollen. Fade before the edges of
// the volume so each mote stays put in the world as we turn or walk past.
function pollenField() {
  const state = seed;
  seed = 8723;
  const points = [];
  for (let i = 0; i < 640; i++)
    points.push(rand() * 26, rand() * 8, rand() * 26);
  seed = state;
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  const height = { value: 1 };
  const mat = new T.ShaderMaterial({
    uniforms: { seconds: clockTime, night: darkness, height },
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `
      uniform float seconds,night,height;
      varying float glint, alpha;
      void main(){
        vec3 halfSize=vec3(13.,4.,13.);
        float phase=position.x*5.2+position.z;
        float t=seconds*.73+phase;
        vec3 wind=vec3(seconds*.073+.29*sin(t),.2*sin(1.37*t),.23*cos(.81*t));
        vec3 d=mod(position+wind-cameraPosition+halfSize,2.*halfSize)-halfSize;
        float r=length(d);
        float fade=smoothstep(1.2,2.7,r)*(1.-smoothstep(8.,13.,r));
        fade*=1.-smoothstep(2.5,4.,abs(d.y));
        glint=pow(max(0.,cos(2.16*t)),8.);
        alpha=fade*(1.-night)*(.52+.28*sin(.7*t)+.85*glint);
        vec4 v=viewMatrix*vec4(cameraPosition+d,1.);
        gl_Position=projectionMatrix*v;
        float diameter=.108+.034*cos(phase)+.22*glint;
        gl_PointSize=clamp(height*projectionMatrix[1][1]*.5*diameter/max(.1,-v.z),2.,56.);
      }`,
    fragmentShader: `
      varying float glint,alpha;
      void main(){
        vec2 p=abs(gl_PointCoord*2.-1.);
        float r=length(p);
        float halo=max(0.,1.-r);
        float spark=glint*halo*exp(-56.*p.x*p.y);
        float core=1.-smoothstep(.045,.31-.16*glint,r);
        vec3 golden=vec3(1.,.56,.105)*halo*halo*.48;
        vec3 pearl=vec3(1.7,1.24,.47)*(core+spark);
        gl_FragColor=vec4(golden+pearl,alpha);
      }`,
  });
  const pollen = new T.Points(geo, mat);
  pollen.frustumCulled = false;
  pollen.onBeforeRender = () => (height.value = renderer.domElement.height);
  scene.add(pollen);
  return pollen;
}
const pollen = pollenField();

// Shallow ripples in the river give way to a broader swell at sea.
// Allocate vertices along the shoreline and stretch the last rows to the horizon.
function waveSurface() {
  const g = new T.PlaneGeometry(1, 1, 210, 264).rotateX(-PI / 2);
  const p = g.attributes.position;
  function stretch(x) {
    const d = max(0, abs(x) - 0.35);
    return 432 * x + Math.sign(x) * d * d * 9660;
  }
  for (let i = 0; i < p.count; i++) {
    p.setXYZ(i, stretch(p.getX(i)) + 8, 0, stretch(p.getZ(i)) - 9);
  }
  return g;
}

// Sample the same banks the walkers explore. Boulder footprints
// are included so that foam curls around the rocks, even on the offshore islet.
let foamRocks;
function wetEdges() {
  const size = 1024,
    step = 320 / size,
    data = new Uint8Array(size * size);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = (i + 0.5) * step - 160,
        z = (j + 0.5) * step - 160;
      if (x * x + z * z > 156 * 156) continue;
      const h = ground(x, z);
      data[i + j * size] = 255 * clamp(h * 0.5 + 0.71, 0, 1);
    }
  foamRocks = new Map();
  scene.traverse((obj) => {
    if (!obj.isInstancedMesh || (obj.full || obj.geometry) !== stone) return;
    const m = obj.instanceMatrix.array;
    for (let k = 0; k < m.length; k += 16) {
      const h = m[k + 13],
        r = hypot(m[k + 4], m[k + 5], m[k + 6]);
      if (abs(h) > r + 0.45) continue;
      const cx = (m[k + 12] + 160) / step - 0.5,
        cz = (m[k + 14] + 160) / step - 0.5;
      const radius =
        0.56 *
        (hypot(m[k], m[k + 1], m[k + 2]) +
          hypot(m[k + 8], m[k + 9], m[k + 10]));
      const extent = (radius + 1) / step;
      for (
        let z = max(0, Math.ceil(cz - extent));
        z <= min(size - 1, cz + extent);
        z++
      )
        for (
          let x = max(0, Math.ceil(cx - extent));
          x <= min(size - 1, cx + extent);
          x++
        ) {
          const d = radius - hypot((cx - x) * step, (cz - z) * step, h);
          const i = x + z * size;
          const rock = 255 * clamp(0.71 + d * 0.68, 0, 1);
          if (rock > 0) foamRocks.set(i, max(rock, foamRocks.get(i) || 0));
          data[i] = max(data[i], rock);
        }
    }
  });
  const map = new T.DataTexture(data, size, size, T.RedFormat);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}
function refreshFoam(rows) {
  const map = waterMat.uniforms.shoreMap.value;
  if (!map) return;
  const { data, width } = map.image,
    step = 320 / width;
  for (const { x, end, z } of rows) {
    for (
      let j = Math.floor((160 + z - 0.5) / step);
      j <= (160 + z + 0.5) / step;
      j++
    )
      for (
        let i = Math.floor((160 + x - 0.5) / step);
        i <= (160 + end + 0.5) / step;
        i++
      ) {
        const k = i + j * width;
        const h = ground((i + 0.5) * step - 160, (j + 0.5) * step - 160);
        data[k] = max(foamRocks.get(k) || 0, 255 * clamp(h * 0.5 + 0.71, 0, 1));
      }
  }
  map.needsUpdate = true;
}
const waterMat = new T.ShaderMaterial({
  uniforms: {
    time: clockTime,
    night: darkness,
    dusk: twilight,
    toSun: sunDirection,
    noiseMap: { value: grainMap },
    fog: { value: scene.fog.color },
    shoreMap: { value: null },
    shadeMap: { value: groundShade },
    toLamp: { value: new T.Vector2(beaconSite.x, beaconSite.z) },
    pads: { value: lilyPads.map(([x, z, r]) => vec(x, z, r)) },
    foot1: contact[0],
    foot2: contact[1],
    footfalls,
  },
  vertexShader: `
  varying vec3 point;
  varying float slope;
  uniform float time;
  uniform sampler2D shoreMap;
  void main(){
    point=position;
    vec2 p=point.xz;
    float swell=dot(p,vec2(.53,.87))*1.12 - 1.12*time;
    float tide=dot(p,vec2(.968,-.251))*.81 + .83*time;
    float bank=texture2D(shoreMap,p/320.+.5).r;
    float rough=smoothstep(52.,78.,p.x)*(1.-smoothstep(.2,.62,bank));
    // Keep the sheltered water within the height of the swimmers' wakes.
    float h=.005+.107*rough;
    point.y+=h*(.8*sin(swell)+.61*sin(tide));
    slope=.63*cos(swell)+.37*cos(tide);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
  }`,
  fragmentShader: `
  varying vec3 point;
  varying float slope;
  uniform float time,night,dusk;
  uniform vec2 toLamp;
  uniform sampler2D noiseMap,shoreMap,shadeMap;
  uniform vec3 fog,toSun;
  uniform vec3 pads[${lilyPads.length}];
  ${contactShader}
  void main(){
    vec3 dir=normalize(point-cameraPosition);
    float dist=length(point-cameraPosition);
    vec2 p=point.xz;
    vec2 uv=vec2(dot(p,vec2(.28,.92)),dot(p,vec2(.92,-.28)));
    vec3 a=texture2D(noiseMap,uv*vec2(.085,.021)+vec2(-time*.016,.03)).rgb;
    float b=texture2D(noiseMap,uv*vec2(.36,.044)+vec2(time*.017,-time*.011)+.02*a.r).r;
    float crest=.63*a.r+.37*b;
    vec2 st=(p+vec2(160.))/320.;
    float level=texture2D(shoreMap,st).r*(1.-smoothstep(.466,.499,max(abs(st.x-.5),abs(st.y-.5))));
    // The lee of the island is calmer and clearer. Fade the turquoise
    // shallows into the current along both channels on the same mesh.
    float shelter=smoothstep(3.,9.,p.y)*(1.-smoothstep(18.9,21.5,p.x))
                  *smoothstep(1.,4.,p.x)*(1.-smoothstep(24.,26.,p.y));
    // A ridden leaf casts its halo on the river as well as in the pond.
    float d=10.;
    if(dist<50.){
      for(int i=0;i<${lilyPads.length};i++){
        d=min(d,length(p-pads[i].xy)-pads[i].z);
      }
    }
    vec3 pool=vec3(0.);
    if(shelter>0.){
      // Short ripples cross in the sheltered basin. The long streaks
      // on the open river would make the pond look like racing water.
      vec2 breeze=vec2(.011,-.008)*time;
      vec2 warp=texture2D(noiseMap,p*.094+breeze).rg;
      vec2 drift=p+.14*warp;
      float ripple=texture2D(noiseMap,drift*vec2(.023,.096)-breeze).r;
      float eddy=texture2D(noiseMap,drift*vec2(.09,.043)+breeze.yx).r;
      float wave=.56*ripple+.44*eddy;
      vec2 flow=vec2(dot(p,vec2(.76,.65)),dot(p,vec2(-.65,.76)));
      vec2 glints=texture2D(noiseMap,flow*vec2(.041,.15)+breeze+.03*warp,-.8).rg;
      float shallow=smoothstep(.04,.71,level);
      pool=mix(vec3(.018,.236,.396),vec3(.104,.62,.48),shallow);
      pool=mix(pool,vec3(.013,.052,.143)+vec3(.009,.058,.061)*shallow,night);
      float lace=1.-smoothstep(.009,.046,abs(warp.r-glints.r));
      pool*=.49+.55*wave+.36*glints.r+.46*lace*shallow;
      vec3 sky=mix(vec3(.42,.79,.98),vec3(.14,.16,.41),night)+dusk*vec3(.7,.19,.09);
      pool=mix(pool,sky,clamp(pow(1.-abs(dir.y),3.)*.67+.38*smoothstep(.43,.75,ripple),0.,1.));
      float canopy=texture2D(shadeMap,.5+(p+dir.xz*(.3+1.6*ripple))/320.).r;
      pool*=.59+.41*canopy;
      pool*=.48+.52*smoothstep(-.03,.31,d);
      float lap=min((.71-level)*3.9,d)+.04*sin(5.*p.x+time*2.)+.13*(eddy-.5);
      float rim=(1.-smoothstep(.009,.046,abs(lap-.095)))*smoothstep(.33,.71,glints.r);
      float spec=pow(max(0.,dot(normalize(dir.xz+vec2(.0001)),normalize(toSun.xz))),18.);
      float gleam=smoothstep(.705-.081*spec,.845-.08*spec,.32*wave+.26*glints.r+.42*glints.g);
      pool+=mix(vec3(1.,1.12,.84),vec3(.22,.37,.66),night)*(rim*.58+gleam*(1.48+spec*2.1));
      if(shelter>=1.){
        gl_FragColor=vec4(pool*occlusionAt(point),1.);
        return;
      }
    }
    float shade=texture2D(shadeMap,.5+p/320.).r;
    float river=1.-smoothstep(15.,26.,p.x);
    float shallow=clamp(river*.64+level*.9,0.,1.);
    vec3 teal=mix(vec3(.014,.177,.344),vec3(.065,.566,.477),shallow);
    vec3 c=mix(teal,vec3(.005,.021,.076),night)*(.37+1.18*crest-.21*slope);
    float fresnel=pow(1.-abs(dir.y),5.);
    vec3 sheen=mix(vec3(.371,.632,.86),vec3(.088,.09,.241),night);
    c=mix(c,sheen+dusk*vec3(.58,.14,.08),fresnel*(.28+.59*b));
    // Break the moon's path into little glints on long windblown ripples.
    vec2 ripple=vec2(dot(p,vec2(.91,.42)),dot(p,vec2(.42,-.91)));
    vec2 wind=vec2(time*.004,-time*.012);
    float wave=texture2D(noiseMap,ripple*vec2(.012,.065)+wind+.018*a.r,-1.7).g;
    float chop=texture2D(noiseMap,ripple*vec2(.024,.121)-wind+.034*b,-1.65).r;
    float peak=.48*wave+.34*chop+.18*crest;
    vec2 shineDir=mix(normalize(toSun.xz),normalize(vec2(.43,-.91)),night);
    float spec=pow(clamp(dot(normalize(dir.xz),shineDir),0.,1.),48.);
    c*=.64+.77*peak;
    c+=vec3(.11,.087,.154)*spec*peak;
    c*=1.-.52*river*exp(-pow(abs(p.x-1.62+p.y*.3+48.*clamp(floor((1.62-p.x)/48.+.5),0.,2.)),2.)*.104);
    c*=mix(1.,.49+.34*shade,smoothstep(.19,.62,level));
    // Sample ahead along the reflected ray. The silhouette of each bank
    // breaks and sways across the water as the little waves move.
    vec2 echo=st+dir.xz*(.015+.009*slope+.009*wave);
    float reflection=texture2D(shoreMap,echo).r*smoothstep(-.85,-.06,dir.y);
    reflection*=1.-smoothstep(.46,.498,max(abs(echo.x-.5),abs(echo.y-.5)));
    c=mix(c,c*vec3(.29,.64,.485),reflection*.71);
    // A broken amber reflection directly below the lighthouse glass.
    vec2 toBeacon=toLamp-p;
    float gap=length(toBeacon);
    float path=dot(dir.xz,toBeacon)/(gap+.001);
    float amber=exp(-33.*abs(1.-path))*exp(-gap*.064);
    c+=night*vec3(1.,.37,.078)*amber*(.32+5.1*smoothstep(.554,.68,peak));
    float white=smoothstep(.676-.103*spec,.779-.076*spec,peak);
    c+=mix(vec3(1.5,2.,2.2),vec3(1.,.76,.81),night)*white*(.28+2.4*spec);
    c+=vec3(.68,.75,1.)*pow(a.g,7.)*spec;
    c+=vec3(2.4,1.63,.65)*(1.-night)*spec*smoothstep(.57,.72,peak);
    // Small scalloped lap lines dissolve as ripples race along the bank.
    float depth=level+.29*(crest-.5)+.047*slope;
    float rim=1.-smoothstep(.016,.11,abs(depth-.56));
    float froth=smoothstep(.552,.714,depth);
    float foam=(.53*rim+.86*froth)*smoothstep(.27,.72,.38*wave+.62*a.r);
    c=mix(c,mix(vec3(1.02,1.33,1.23),vec3(.202,.28,.574),night),min(1.,foam));
    vec3 mist=fog+mix(vec3(.17,.18,.09),vec3(.032,.009,.014),night);
    mist=mix(mist,vec3(1.,.51,.34),.75*dusk);
    // A ribbon of translucent shallows follows the actual height field.
    // Keep a soft highlight where the wave reaches the wet sand.
    float lagoon=smoothstep(.38,.66,level+.1*(a.r-.5))*(1.-river*.72);
    float strand=smoothstep(.633,.724,depth);
    c=mix(c,vec3(.17,.878,.732)*(.65+.45*wave),lagoon*.42*(1.-night));
    c=mix(c,mix(vec3(1.,1.24,1.1),vec3(.176,.28,.48),night),strand*.58);
    c*=.48+.52*smoothstep(-.03,.31,d);
    c=mix(c,pool,shelter)*occlusionAt(point);
    gl_FragColor=vec4(mix(c,mist,smoothstep(48.,189.,dist)),1.);
  }`,
});
const water = mesh(scene, waveSurface(), waterMat, 0, 0, 0);
water.castShadow = false;
water.renderOrder = 1;
water.onBeforeRender = () => {
  if (!waterMat.uniforms.shoreMap.value)
    waterMat.uniforms.shoreMap.value = wetEdges();
};
