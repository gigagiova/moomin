// Linear light all the way through the lens. One shared depth texture drives
// small-scale contact shading and the falloff of focus behind the walkers.
function makeLens(renderer, camera) {
  const half = renderer.extensions.has("EXT_color_buffer_float");
  const type = half ? T.HalfFloatType : T.UnsignedByteType;
  const screen = new T.WebGLRenderTarget(1, 1, {
    type,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    samples: Math.min(2, renderer.capabilities.maxSamples),
  });
  const blur = new T.WebGLRenderTarget(1, 1, { type, depthBuffer: false });
  const bloom = blur.clone();
  const occlusion = blur.clone();
  const screenCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2));
  const size = new T.Vector2();
  const shared = {
    image: { value: screen.texture },
    depthMap: { value: screen.depthTexture },
    glowMap: { value: bloom.texture },
    soft: { value: blur.texture },
    shade: { value: occlusion.texture },
    px: { value: new T.Vector2() },
    scale: { value: new T.Vector2() },
    focus: { value: 5 },
    night: { value: 0 },
    eye: { value: camera.matrixWorld },
    inverseLens: { value: camera.projectionMatrixInverse },
    lightSpace: { value: sun.shadow.matrix },
    shadows: { value: null },
    canopy: { value: grainMap },
    toSun: sunDirection,
    seconds: clockTime,
    dusk: twilight,
  };
  function pass(src) {
    return new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: shared,
      vertexShader: `varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 coord;
      uniform highp sampler2D image,depthMap,glowMap,soft,shade;
      uniform vec2 px,scale;
      uniform float focus,night;
      float linearZ(vec2 uv){
        float t=texture2D(depthMap,uv).r;
        return ${camera.near}/(1.-t*${1 - camera.near / camera.far});
      }
      float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
      ${src}`,
    });
  }
  const ao = pass(`
    vec3 surface(vec2 uv){uv=(floor(uv/px)+.5)*px;return vec3((uv-.5)*scale,-1.)*linearZ(uv);}
    vec3 tangentAt(vec3 p,vec2 dv){
      vec2 uv=(floor(coord/px)+.5)*px;vec3 a=p-surface(uv-dv),b=surface(uv+dv)-p;
      return abs(a.z)<abs(b.z)?a:b;
    }
    void main(){
      vec2 center=(floor(coord/px)+.5)*px;vec3 p=surface(center);
      vec3 n=normalize(cross(tangentAt(p,vec2(px.x,0.)),tangentAt(p,vec2(0.,px.y))));
      float angle=hash(gl_FragCoord.xy)*6.283185;
      vec2 dir=vec2(cos(angle),sin(angle));
      float total=0.;
      vec2 tint=vec2(0.);
      if(-p.z<26.){
        for(int i=0;i<12;i++){
          dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
          float d=(float(i)+1.)*.0833;
          vec2 uv=center+(d*d*.54+.021)*dir/(-p.z*scale);
          vec3 delta=surface(uv)-p;
          float r=length(delta);
          float facing=max(dot(n,delta)/(r+.0001)-.083,0.)*(1.-smoothstep(.09,.86,r));
          total+=facing;
          // Carry a little color from nearby surfaces into the folds. Use
          // red and blue relative to green, so white light stays neutral.
          if (i<6) {
            vec3 light=clamp(texture2D(image,uv).rgb,vec3(0.),vec3(1.));
            tint+=(light.rb-light.gg)*facing;
          }
        }
      }
      gl_FragColor=vec4(1.-min(.65,total*.19),min(-p.z*.022,1.),.5+.45*tint/(total+.6));
    }`);
  // Sample shafts and pools of sunlight in the same plane, perpendicular
  // to the sun. Keep the pattern anchored to the valley as the camera turns.
  const sunlight = `
    #include <packing>
    uniform mat4 eye, inverseLens, lightSpace;
    uniform vec3 toSun;
    uniform sampler2D shadows, canopy;
    uniform float seconds,dusk;
    vec3 sightLine(){
      return mat3(eye)*(inverseLens*vec4(coord*2.-1.,1.,1.)).xyz;
    }
    vec2 breeze(){
      return vec2(.003*sin(seconds*.41),.004*cos(seconds*.28)) +
             vec2(.0013,-.00056)*seconds;
    }
    float sunlit(vec3 p){
      float blocker=unpackRGBAToDepth(texture2D(shadows,p.xy));
      return smoothstep(-.0014,0.,blocker-p.z);
    }
    float opening(vec2 p){
      return smoothstep(.52,.675,textureLod(canopy,p,1.3).r);
    }
  `;
  // A low-resolution separable diffusion pass retains the colored halos
  // around the windows, lantern glass and bright edges of clouds. Use its
  // spare alpha channel to integrate shafts up to the nearest visible object.
  const scatter = pass(
    sunlight +
      `
  float shafts(){
    if(night>=1.) return 0.;
    vec3 ray=sightLine();
    vec3 start=(lightSpace*eye[3]).xyz;
    vec3 stepRay=mat3(lightSpace)*ray;
    vec2 offset=breeze()-lightSpace[3].xy*2.7;
    float span=min(21.,linearZ(coord));
    float jitter=hash(gl_FragCoord.xy), total=0.;
    for(int i=0;i<16;++i){
      float t=(float(i)+jitter)*(span/16.);
      vec3 p=start+stepRay*t;
      total+=sunlit(p)*opening(p.xy*2.7+offset)*(1.-.036*t);
    }
    float facing=max(0.,dot(normalize(ray),toSun));
    // Let well-defined beams shine through without bleaching the view
    // between them, especially near the horizon.
    float beam=total*(span/16.);
    // Narrow fans around the sun, softened by windblown cloud edges.
    vec2 radial=stepRay.xy/max(.0005,length(stepRay.xy));
    float fan=opening(radial*.91+breeze()*.38);
    float gilded=.022+facing*facing*(.048+.205*fan);
    return beam*smoothstep(.3,3.8,beam)*gilded*(1.-night);
  }
  void main(){
    vec3 c=vec3(0.);
    for(int i=-5;i<=5;i++){
      float r=float(i);
      vec3 s=texture2D(image,coord+px*vec2(r*4.,mod(r,2.)*2.-1.)).rgb;
      float peak=max(s.r,max(s.g,s.b));
      c+=exp(-r*r*.11)*min(s,vec3(6.))*smoothstep(.32-.21*night,1.48-.92*night,peak);
    }
    gl_FragColor=vec4(c*.189,shafts());
  }`,
  );
  const diffuse = pass(`void main(){
    vec3 c=vec3(0.);
    for(int i=-5;i<=5;i++){
      float r=float(i);
      c+=exp(-r*r*.11)*texture2D(soft,coord+px*vec2(0.,r*4.)).rgb;
    }
    // Four bilinear taps straddle the texel for a soft, noise-free halo.
    vec2 d=px*2.7;
    float air=.25*(texture2D(soft,coord+d).a+texture2D(soft,coord-d).a+
                   texture2D(soft,coord+vec2(d.x,-d.y)).a+texture2D(soft,coord+vec2(-d.x,d.y)).a);
    gl_FragColor=vec4(c*.189,air);
  }`);
  const develop = pass(
    sunlight +
      `
  float lightAtSurface(vec3 p){
    // Filter the visibility, not the packed RGB depth of the shadow map.
    vec2 cell=1./vec2(textureSize(shadows,0));
    vec2 f=fract(p.xy/cell-.5);
    p.xy-=f*cell;
    vec3 stride=vec3(cell,0.);
    return mix(mix(sunlit(p),sunlit(p+stride.xzz),f.x),
               mix(sunlit(p+stride.zyz),sunlit(p+stride),f.x),f.y);
  }
  vec3 film(vec3 x){
    // Soft shoulder leaves detail on sunlit ivory and in the clouds.
    x=max(vec3(0.),x-.003);
    vec3 y=(x*(1.74*x+.28))/(x*(1.65*x+.84)+.19);
    return clamp(y,0.,1.);
  }
  void main(){
    float z=linearZ(coord);
    float coc=clamp((1.-focus/z),-1.6,1.);
    float radius=.34+smoothstep(.24,1.28,abs(coc))*(.00248/px.y);
    vec3 c=texture2D(image,coord).rgb*2.;
    float weights=2., ao=0.,occW=0.;
    vec2 bleed=vec2(0.);
    vec2 axis=vec2(.96,.28);
    for(int i=0;i<10;i++){
      axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
      vec2 pt=coord+axis*px*radius*sqrt((float(i)+1.)*.1);
      vec4 value=texture2D(shade,coord+axis*px*1.68);
      float w=1./(1.+230.*abs(value.g-min(1.,z*.022)));
      ao+=value.r*w;
      bleed+=(value.ba-.5)*w;
      occW+=w;
      c+=texture2D(image,pt).rgb;
      weights+=1.;
    }
    c/=weights;
    c*=mix(vec3(.95,.955,1.),vec3(1.),smoothstep(0.,.6,c.r));
    c*=pow(vec3(ao/occW),vec3(.79,.99,1.07));
    c.rb+=c.rb*bleed*(.72/occW);
    vec4 glow=texture2D(glowMap,coord);
    if(night<1.){
      if(z<21.){
        vec3 world=eye[3].xyz+sightLine()*z;
        vec3 p=mat3(lightSpace)*world;
        vec2 st=p.xy*2.7+breeze();
        float light=opening(st);
        float flecks=smoothstep(.35,.68,textureLod(canopy,st*3.1,1.3).r);
        float spot=light*(.55+.8*flecks)*lightAtSurface(p+lightSpace[3].xyz);
        vec3 wash=vec3(.914,.94,.99)+vec3(.91,.67,.24)*spot;
        c*=mix(vec3(1.),wash,(1.-smoothstep(11.,21.,z))*(1.-night));
      }
      vec3 honey=mix(vec3(1.,.72,.31),vec3(1.,.42,.19),dusk);
      c+=glow.a*honey*smoothstep(.9,6.5,z);
    }
    c+=glow.rgb*mix(vec3(.14,.125,.11),vec3(.38,.275,.21),night);
    vec2 uv=coord-.5;
    c*=1.-.6*dot(uv,uv);
    c=film(c*mix(.95,1.24,night));
    c=mix(vec3(dot(c,vec3(.22,.66,.12))),c,1.045);
    c+=mix(vec3(.008,.006,.009),vec3(.004,.006,.014),night);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb+=.012*(hash(gl_FragCoord.xy)-.5);
  }`,
  );
  function drawPass(material, target) {
    renderer.setRenderTarget(target);
    quad.material = material;
    renderer.render(quad, screenCamera);
  }
  return function shoot(scene, dist, night) {
    renderer.getDrawingBufferSize(size);
    if (size.x !== screen.width || size.y !== screen.height) {
      screen.setSize(size.x, size.y);
      occlusion.setSize(Math.ceil(size.x / 2), Math.ceil(size.y / 2));
      for (const b of [blur, bloom])
        b.setSize(Math.ceil(size.x / 4), Math.ceil(size.y / 4));
      shared.px.value.set(1 / size.x, 1 / size.y);
    }
    const f = 2 * Math.tan((camera.fov * PI) / 360);
    shared.scale.value.set(f * camera.aspect, f);
    shared.focus.value = dist;
    shared.night.value = night;
    renderer.setRenderTarget(screen);
    renderer.render(scene, camera);
    shared.shadows.value = sun.shadow.map?.texture;
    drawPass(ao, occlusion);
    drawPass(scatter, blur);
    drawPass(diffuse, bloom);
    drawPass(develop, null);
  };
}
const shoot = makeLens(renderer, camera);
