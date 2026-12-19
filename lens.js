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
  // A low-resolution separable diffusion pass retains the colored halos
  // around the windows, lantern glass and bright edges of clouds.
  const scatter = pass(`void main(){
    vec3 c=vec3(0.);
    for(int i=-5;i<=5;i++){
      float r=float(i);
      vec3 s=texture2D(image,coord+px*vec2(r*4.,mod(r,2.)*2.-1.)).rgb;
      float peak=max(s.r,max(s.g,s.b));
      c+=exp(-r*r*.11)*min(s,vec3(6.))*smoothstep(.32-.21*night,1.48-.92*night,peak);
    }
    gl_FragColor=vec4(c*.189,1.);
  }`);
  const diffuse = pass(`void main(){
    vec3 c=vec3(0.);
    for(int i=-5;i<=5;i++){
      float r=float(i);
      c+=exp(-r*r*.11)*texture2D(soft,coord+px*vec2(0.,r*4.)).rgb;
    }
    gl_FragColor=vec4(c*.189,1.);
  }`);
  const develop = pass(`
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
    vec3 halation=texture2D(glowMap,coord).rgb;
    c+=halation*mix(vec3(.14,.125,.11),vec3(.38,.275,.21),night);
    vec2 uv=coord-.5;
    c*=1.-.6*dot(uv,uv);
    c=film(c*mix(.95,1.24,night));
    c=mix(vec3(dot(c,vec3(.22,.66,.12))),c,1.045);
    c+=mix(vec3(.008,.006,.009),vec3(.004,.006,.014),night);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb+=.012*(hash(gl_FragCoord.xy)-.5);
  }`);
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
    drawPass(ao, occlusion);
    drawPass(scatter, blur);
    drawPass(diffuse, bloom);
    drawPass(develop, null);
  };
}
const shoot = makeLens(renderer, camera);
