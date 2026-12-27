import type { Paint } from '../lib/look.ts';
import { GLYPH, type Atlas } from './atlas.ts';
import { STRIDE, type World } from './world.ts';

const VERT = `#version 300 es
precision highp float;precision highp int;
in vec4 a_home;   // x, y, depth, size
in vec4 a_text;   // x, y, size, which text it belongs to (-1 sheet, -2 drifting, -3 fine print)
in vec4 a_misc;   // seed, letter in the sheet, letter in the text, inside the big name
in vec4 a_look;   // brightness, highlighted, boldness, link
uniform vec2 u_view,u_tilt,u_noise,u_grid;
uniform vec3 u_cam,u_half,u_name,u_words,u_text,u_accent;
uniform vec4 u_ptr,u_bug,u_block;
uniform float u_form[64];
uniform float u_F,u_t,u_dpr,u_home,u_scatter,u_swirl,u_reach,u_near,u_detail,u_hot,u_margin,u_show,u_split,u_glow,u_blend,u_bold,u_motion,u_quiet;
out vec2 v_uv,v_c;flat out vec3 v_col;flat out vec4 v_ink;flat out float v_halo;
float h(float n){return fract(sin(n*127.1+3.7)*43758.5453);}
void main(){
  float sd=a_misc.x,sec=a_text.w;
  float f=sec>-.5?u_form[int(sec+.5)]:0.;
  float k=clamp(f*1.65-sd*.65,0.,1.);k=k*k*k*(k*(k*6.-15.)+10.);
  float loose=1.-k,fly=sin(k*3.14159);
  float fine=step(sec,-2.5),drift=step(sec,-1.5),detail=step(6.5,sec),part=max(a_misc.w,0.);
  float soft=floor(part*.1),crisp=min(1.,(part-soft*10.)/.9),macro=mix(crisp,soft*.01,smoothstep(0.,.7,u_blend));
  vec2 p=mix(a_home.xy,a_text.xy,k);float s=mix(a_home.w,a_text.z,k),z=a_home.z*loose;
  vec2 dir=vec2(h(sd*3.1)-.5,h(sd*5.7)-.5)*2.;
  vec2 w=vec2(sin(u_t*(.25+sd*.5)+sd*61.),cos(u_t*(.22+sd*.6)+sd*97.))*u_motion;
  p+=w*a_home.w*mix(.09,1.7,drift)*loose*(1.-detail);
  p+=dir*u_scatter*(50.+420.*h(sd*9.))*u_reach*loose*(1.-detail);
  p+=(dir+w*.4)*fly*u_swirl*(detail>.5?.16:1.);
  float lift=0.;
  vec2 q=p-u_ptr.xy;float r=length(q)/max(u_ptr.z,.001);
  if(r<1.&&drift<.5&&detail<.5){float b=1.-r*r;b*=b*u_ptr.w*loose;p=u_ptr.xy+q*(1.+b*.62);s*=1.+b*1.05;lift=b;}

  float kz=1.-z*u_cam.z/u_F;
  float sc=u_cam.z/max(kz,.02);
  vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
  float px=s*sc;
  // Only as much of the square as the letter needs. The rest would be painted for nothing.
  vec2 hs=vec2(k>.5&&a_misc.z>=u_split?u_half.y:u_half.x,u_half.z);
  vec2 mid_=(p-u_cam.xy+u_tilt*z)*sc,scr=mid_+c*px*hs;
  gl_Position=vec4(3.,3.,0.,1.);
  // Off the screen, too small, too close: nothing more to work out.
  if(kz<.05||px<.35||px>900.||any(greaterThan(abs(mid_),u_view*.5+px*hs)))return;

  vec2 g=p-u_bug.xy;float glow=exp(-dot(g,g)/(u_bug.z*u_bug.z))*u_bug.w*loose*(1.-detail);
  float word=.12+.17*h(sd*13.);
  float aHome=mix(mix(word*(1.+.5*u_blend)+.03*u_blend,mix(.96,.80,u_blend),macro),.10+.30*h(sd*17.),drift);
  float aNear=mix(.045+.07*h(sd*13.),.05+.17*h(sd*17.),drift);
  aHome=mix(aHome,.05+.10*h(sd*17.),fine);aNear=mix(aNear,.06+.34*pow(h(sd*17.),2.),fine);
  float a=mix(aNear,aHome,u_home);
  a+=(lift*mix(.55,.05,macro)+glow*mix(.8,.1,macro))*(1.-drift);
  vec2 mid=(u_block.xy+u_block.zw)*.5,half_=(u_block.zw-u_block.xy)*.5,d=(abs(p-mid)-half_)/u_margin;
  float away=clamp(max(d.x,d.y),0.,1.);
  a*=mix(1.,away*away,u_near);
  a*=1.-detail;
  float full=(a_look.x+(1.-a_look.x)*u_quiet*smoothstep(.4,.6,a_look.x))*(1.-(1.-detail)*.96*u_detail);
  a=mix(a,full,k);
  a*=smoothstep(.05,.42,kz)*smoothstep(.35,1.6,px)*(1.-smoothstep(380.,900.,px));
  if(a<.004)return;
  gl_Position=vec4(scr.x/(u_view.x*.5),-scr.y/(u_view.y*.5),0.,1.);

  float far=abs(1./max(kz,.05)-1.);
  float blur=clamp(drift*min(1.,far*.8+.1*(1.-fine))+u_scatter*.55*loose+fly*.4+(1.-u_home)*loose*.30*(1.-drift),0.,1.);
  bool hot=a_look.w>-.5&&abs(a_look.w-u_hot)<.5;
  float tint=clamp(max(a_look.y*k*(hot?.0:1.),max(lift*.8,glow*1.1)),0.,1.);
  v_col=mix(mix(mix(u_words,u_name,macro),u_text,k),u_accent,tint);
  float bold=a_look.z*k+macro*u_home*u_bold*loose;
  v_ink=vec4(a*u_show,.5-bold*.12,clamp(1.75/(px*u_dpr),.012,.5)+blur*.36,1.-blur*.35);
  v_halo=.17*(.45+tint)*mix(1.,.22,k)*u_glow;

  float tick=floor(u_t*(1.1+2.4*sd)+sd*31.);
  float chance=(mix(.03*u_motion,.8,u_scatter)+fly*.7)*loose;
  float gl=k>.5?a_misc.z:a_misc.y;
  if(h(tick*.37+sd*313.)<chance)gl=u_noise.x+floor(h(tick+sd*77.)*u_noise.y);
  vec2 cell=vec2(mod(gl,u_grid.x),floor(gl/u_grid.x));
  v_uv=(cell+.5+c*hs/${(GLYPH.half * 2).toFixed(4)})/u_grid;
  v_c=c;
}`;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D u_atlas;
in vec2 v_uv,v_c;flat in vec3 v_col;flat in vec4 v_ink;flat in float v_halo;out vec4 o;
void main(){
  float d=texture(u_atlas,v_uv).r;
  float a=smoothstep(v_ink.y-v_ink.z,v_ink.y+v_ink.z,d)*v_ink.w;
  vec2 m=abs(v_c);
  float t=(a+smoothstep(.0,.5,d)*v_halo*(1.-a))*v_ink.x*min(1.,(1.-max(m.x,m.y))*7.);
  o=vec4(v_col*t,t);
}`;

export interface Frame {
  t: number;
  cam: { x: number; y: number; zoom: number };
  tilt: { x: number; y: number };
  forms: Float32Array;
  home: number;
  scatter: number;
  near: number;
  detail: number;
  block: [number, number, number, number];
  pointer: [number, number, number, number];
  bug: [number, number, number, number];
  hot: number;
  show: number;
}

export function makeRenderer(canvas: HTMLCanvasElement, first: Atlas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl || gl.isContextLost()) return null;
  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG],
  ] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  const at = new Map<string, WebGLUniformLocation | null>();
  const u = (name: string) => {
    if (!at.has(name)) at.set(name, gl.getUniformLocation(program, name));
    return at.get(name)!;
  };

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const letters = (atlas: Atlas) => {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, atlas.width, atlas.height, 0, gl.RED, gl.UNSIGNED_BYTE, atlas.data);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform2f(u('u_noise'), ...atlas.noise);
    gl.uniform2f(u('u_grid'), atlas.cols, atlas.rows);
    gl.uniform1f(u('u_split'), atlas.split);
    gl.uniform3f(u('u_half'), ...atlas.half, GLYPH.tall);
  };
  letters(first);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  ['a_home', 'a_text', 'a_misc', 'a_look'].forEach((name, i) => {
    const l = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, 4, gl.FLOAT, false, STRIDE * 4, i * 16);
    gl.vertexAttribDivisor(l, 1);
  });
  gl.enable(gl.BLEND);
  gl.uniform1f(u('u_F'), 900);

  let count = 0;
  let vw = 0;
  let vh = 0;
  let bold = 0;
  let firm = 0;
  return {
    letters,
    paint(p: Paint) {
      gl.clearColor(...p.ground, 1);
      if (p.mode === 'add') gl.blendFunc(gl.ONE, gl.ONE);
      else if (p.mode === 'absorb') gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_COLOR);
      else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform3f(u('u_name'), ...p.name);
      gl.uniform3f(u('u_words'), ...p.words);
      gl.uniform3f(u('u_text'), ...p.text);
      gl.uniform3f(u('u_accent'), ...p.accent);
      gl.uniform1f(u('u_glow'), p.glow);
      gl.uniform1f(u('u_blend'), p.blend);
      bold = p.bold;
      gl.uniform1f(u('u_bold'), bold + firm);
      gl.uniform1f(u('u_motion'), p.motion);
      gl.uniform1f(u('u_quiet'), p.quiet);
    },
    load(world: World) {
      count = world.count;
      gl.bufferData(gl.ARRAY_BUFFER, world.data, gl.STATIC_DRAW);
    },
    size(w: number, h: number, dpr: number) {
      vw = w;
      vh = h;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u('u_view'), w, h);
      gl.uniform1f(u('u_dpr'), dpr);
      // Letters fly the same share of the screen on a phone as on a desktop.
      gl.uniform1f(u('u_reach'), Math.min(1.2, Math.max(0.3, w / 1300)));
      gl.uniform1f(u('u_swirl'), Math.min(w, h) * (w / h < 0.82 ? 0.026 : 0.055));
      // The letters in the name are tiny on a phone, so they are drawn a little firmer.
      firm = w / h < 0.82 ? 0.35 : 0;
      gl.uniform1f(u('u_bold'), bold + firm);
    },
    draw(f: Frame) {
      if (!vw || !vh) return;
      gl.uniform1f(u('u_t'), f.t % 4000);
      gl.uniform3f(u('u_cam'), f.cam.x, f.cam.y, f.cam.zoom);
      gl.uniform2f(u('u_tilt'), f.tilt.x, f.tilt.y);
      gl.uniform1fv(u('u_form[0]'), f.forms);
      gl.uniform1f(u('u_home'), f.home);
      gl.uniform1f(u('u_scatter'), f.scatter);
      gl.uniform1f(u('u_near'), f.near);
      gl.uniform1f(u('u_detail'), f.detail);
      gl.uniform4f(u('u_block'), ...f.block);
      gl.uniform1f(u('u_margin'), 60 / f.cam.zoom);
      gl.uniform4f(u('u_ptr'), ...f.pointer);
      gl.uniform4f(u('u_bug'), ...f.bug);
      gl.uniform1f(u('u_hot'), f.hot);
      gl.uniform1f(u('u_show'), f.show);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    },
    destroy() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
export type Renderer = NonNullable<ReturnType<typeof makeRenderer>>;
