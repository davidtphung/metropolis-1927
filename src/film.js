import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

const vertexShader = `
varying vec2 p;
void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const blur = `
uniform sampler2D image;
uniform vec2 stepUV;
uniform bool extract;
varying vec2 p;
void main(){
  vec3 c=vec3(0.);
  for(int i=-5;i<=5;i++){
    vec3 v=texture2D(image,p+float(i)*stepUV).rgb;
    if(extract)v=max(v-.58,0.);
    c+=min(v,vec3(2.))*exp(-float(i*i)*.091)*.173;
  }
  gl_FragColor=vec4(c,1.);
}`
const finish = `
varying vec2 p;
uniform sampler2D frame, glow, distanceMap;
uniform float time, grain, focus, sepia, aperture, detail, exposure;
uniform vec2 texel;
float depth(vec2 uv){
  float d=texture2D(distanceMap,uv).x;
  return 40./(500.-d*499.92);
}
float rand(vec2 q){return fract(52.982*fract(dot(q,vec2(.06711056,.00583715))));}
void main(){
  vec2 pos=p-.5;
  float corner=dot(pos,pos);
  float z=depth(p);
  vec3 c=texture2D(frame,p).rgb;
  float noise=rand(gl_FragCoord.xy+floor(time*24.)*vec2(15.7,3.4));
  if(detail>0.){
    float radius=clamp(1.-focus/max(z,.01),-1.,1.);
    float defocus=abs(radius)*aperture;
    float ao=0.;
    vec3 sum=vec3(0.);
    float rot=rand(gl_FragCoord.xy)*6.283;
    for(int i=0;i<10;i++){
      float a=float(i)*2.4+rot;
      vec2 dir=vec2(cos(a),sin(a))*texel*sqrt(float(i)+1.);
      float other=depth(p+dir*clamp(58./z,1.,6.));
      float delta=(z-other)/max(.1,z);
      ao+=smoothstep(.001,.022,delta)*(1.-smoothstep(.022,.145,delta));
      sum+=texture2D(frame,p+dir*defocus).rgb;
    }
    c=mix(c,sum*.1,min(.86,defocus*1.35))*(1.-ao*.053);
    vec2 offset=pos*corner*texel*3.2;
    c.r+=.42*(texture2D(frame,p+offset).r-texture2D(frame,p).r);
    c.b+=.42*(texture2D(frame,p-offset).b-texture2D(frame,p).b);
  }
  c+=texture2D(glow,p).rgb*.38;
  c*=exposure;
  // Compress the print's shoulder so individual highlights survive on polished metal.
  vec3 excess=max(c-.48,vec3(0.));
  c=min(c,vec3(.48))+excess/(1.+1.85*excess);
  c=pow(max(c,vec3(0.)),vec3(.48));
  float l=dot(c,vec3(.3,.59,.11));
  c=mix(vec3(l),c,.32);
  c=clamp((c-.4)*1.19+.36,0.,1.);
  c*=mix(vec3(1.,.997,.99),vec3(1.11,.938,.73),sepia);
  c*=1.-smoothstep(.055,.55,corner)*.65;
  c+=(noise-.5)*grain*.139;
  c+=grain*.008*sin(floor(time*24.)*8.);
  gl_FragColor=vec4(c,1.);
}`

// Render into linear light; the final print shader handles the display transfer.
export function film(renderer) {
  const type = renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType
  const scene = new T.WebGLRenderTarget(1, 1, {
    type,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  })
  const a = new T.WebGLRenderTarget(1, 1, { type, depthBuffer: false }),
    b = a.clone()
  const uniforms = {}
  for (const [k, value] of Object.entries({
    frame: scene.texture,
    glow: b.texture,
    distanceMap: scene.depthTexture,
    stepUV: new T.Vector2(),
    texel: new T.Vector2(),
    extract: true,
    image: null,
    time: 0,
    grain: 1,
    focus: 40,
    sepia: 0,
    aperture: 0.42,
    exposure: 1,
    detail: 1,
  }))
    uniforms[k] = { value }
  const pass = (fragmentShader) =>
    new FullScreenQuad(
      new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false }),
    )
  const soften = pass(blur),
    print = pass(finish)
  function size(x, y, quality) {
    const scale = quality === 'low' ? 0.68 : quality === 'high' ? Math.min(1.5, devicePixelRatio) : 1
    x = Math.max(1, Math.round(x * scale))
    y = Math.max(1, Math.round(y * scale))
    renderer.setSize(x, y, false)
    scene.setSize(x, y)
    a.setSize(Math.ceil(x / 4), Math.ceil(y / 4))
    b.setSize(a.width, a.height)
    uniforms.texel.value.set(1 / x, 1 / y)
    uniforms.detail.value = quality === 'low' ? 0 : 1
  }
  function draw(world, camera, options) {
    for (const k in options) uniforms[k].value = options[k]
    renderer.setRenderTarget(scene)
    renderer.render(world, camera)
    uniforms.stepUV.value.set(1.55 / a.width, 0)
    uniforms.extract.value = true
    uniforms.image.value = scene.texture
    renderer.setRenderTarget(a)
    soften.render(renderer)
    uniforms.stepUV.value.set(0, 1.55 / a.height)
    uniforms.extract.value = false
    uniforms.image.value = a.texture
    renderer.setRenderTarget(b)
    soften.render(renderer)
    renderer.setRenderTarget(null)
    print.render(renderer)
  }
  return { size, draw }
}
