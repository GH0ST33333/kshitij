import { GLYPH, type Atlas } from './atlas.ts';
import { STRIDE, type World } from './world.ts';

const VERT = `#version 300 es
precision highp float;precision highp int;
in vec4 a_home;   // x, y, depth, size
in vec4 a_text;   // x, y, size, which text it belongs to (-1 sheet, -2 drifting)
in vec4 a_misc;   // seed, letter in the sheet, letter in the text, inside the big name (or -1 - parent)
in vec4 a_look;   // brightness, blue, boldness, link
uniform vec2 u_view,u_tilt,u_noise,u_grid;
uniform vec3 u_cam;
uniform vec4 u_ptr,u_bug,u_block;
uniform float u_form[64];
uniform float u_F,u_t,u_dpr,u_home,u_scatter,u_swirl,u_near,u_detail,u_hot,u_margin,u_ink;
out vec2 v_uv;out float v_a,v_aa,v_soft,v_blue,v_bold,v_halo;
float h(float n){return fract(sin(n*127.1+3.7)*43758.5453);}
void main(){
  float sd=a_misc.x,sec=a_text.w;
  float f=sec>-.5?u_form[int(sec+.5)]:0.;
  float k=clamp(f*1.65-sd*.65,0.,1.);k=k*k*k*(k*(k*6.-15.)+10.);
  float loose=1.-k,fly=sin(k*3.14159);
  float fine=step(sec,-2.5),drift=step(sec,-1.5),detail=step(6.5,sec),macro=max(a_misc.w,0.);
  vec2 p=mix(a_home.xy,a_text.xy,k);float s=mix(a_home.w,a_text.z,k),z=a_home.z*loose;
  vec2 dir=vec2(h(sd*3.1)-.5,h(sd*5.7)-.5)*2.;
  vec2 w=vec2(sin(u_t*(.25+sd*.5)+sd*61.),cos(u_t*(.22+sd*.6)+sd*97.));
  p+=w*a_home.w*mix(.09,1.7,drift)*loose*(1.-detail);
  p+=dir*u_scatter*(50.+420.*h(sd*9.))*loose*(1.-detail);
  p+=(dir+w*.4)*fly*u_swirl*(detail>.5?.16:1.);
  float lift=0.;
  vec2 q=p-u_ptr.xy;float r=length(q)/max(u_ptr.z,.001);
  if(r<1.&&drift<.5&&detail<.5){float b=1.-r*r;b*=b*u_ptr.w*loose;p=u_ptr.xy+q*(1.+b*.62);s*=1.+b*1.05;lift=b;}
  vec2 g=p-u_bug.xy;float glow=exp(-dot(g,g)/(u_bug.z*u_bug.z))*u_bug.w*loose*(1.-detail);

  float kz=1.-z*u_cam.z/u_F;
  float sc=u_cam.z/max(kz,.02);
  vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
  float px=s*sc;
  vec2 scr=(p-u_cam.xy+u_tilt*z)*sc+c*px*${GLYPH.half.toFixed(5)};
  gl_Position=vec4(scr.x/(u_view.x*.5),-scr.y/(u_view.y*.5),0.,1.);

  float aHome=mix(mix(.12+.17*h(sd*13.),.96,macro),.10+.30*h(sd*17.),drift);
  float aNear=mix(.045+.07*h(sd*13.),.05+.17*h(sd*17.),drift);
  aHome=mix(aHome,.05+.10*h(sd*17.),fine);aNear=mix(aNear,.06+.34*pow(h(sd*17.),2.),fine);
  float a=mix(aNear,aHome,u_home);
  a+=(lift*mix(.55,.05,macro)+glow*mix(.8,.1,macro))*(1.-drift);
  vec2 mid=(u_block.xy+u_block.zw)*.5,half_=(u_block.zw-u_block.xy)*.5,d=(abs(p-mid)-half_)/u_margin;
  float away=clamp(max(d.x,d.y),0.,1.);
  a*=mix(1.,away*away,u_near);
  if(detail>.5){int parent=int(-a_misc.w-.5);a=.30*u_form[parent]*(1.-u_detail);}
  float full=a_look.x*(1.-(1.-detail)*.96*u_detail);
  a=mix(a,full,k);
  a*=smoothstep(.05,.42,kz)*smoothstep(.35,1.6,px)*(1.-smoothstep(380.,900.,px));
  if(kz<.05||a<.004){gl_Position=vec4(3.,3.,0.,1.);}
  v_a=a*u_ink;
  float far=abs(1./max(kz,.05)-1.);
  v_soft=clamp(drift*min(1.,far*.8+.1*(1.-fine))+u_scatter*.55*loose+fly*.4+(1.-u_home)*loose*.30*(1.-drift),0.,1.);
  v_aa=clamp(1.75/(px*u_dpr),.012,.5);
  bool hot=a_look.w>-.5&&abs(a_look.w-u_hot)<.5;
  v_blue=clamp(max(a_look.y*k*(hot?.0:1.),max(lift*.8,glow*1.1)),0.,1.);
  v_halo=mix(1.,.22,k);
  v_bold=a_look.z*k+macro*u_home*.55*loose;

  float tick=floor(u_t*(1.1+2.4*sd)+sd*31.);
  float chance=(mix(.03,.8,u_scatter)+fly*.7)*loose;
  float gl=k>.5?a_misc.z:a_misc.y;
  if(h(tick*.37+sd*313.)<chance)gl=u_noise.x+floor(h(tick+sd*77.)*u_noise.y);
  vec2 cell=vec2(mod(gl,u_grid.x),floor(gl/u_grid.x));
  v_uv=(cell+c*.5+.5)/u_grid;
}`;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D u_atlas;uniform vec3 u_blue,u_white;uniform float u_glow;
in vec2 v_uv;in float v_a,v_aa,v_soft,v_blue,v_bold,v_halo;out vec4 o;
void main(){
  float d=texture(u_atlas,v_uv).r,e=.5-v_bold*.12,w=v_aa+v_soft*.36;
  float a=smoothstep(e-w,e+w,d)*(1.-v_soft*.35);
  float halo=smoothstep(.0,.5,d)*.17*(.45+v_blue)*v_halo*u_glow;
  o=vec4(mix(u_white,u_blue,v_blue)*(a+halo*(1.-a))*v_a,1.);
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
  ink: number;
}

export function makeRenderer(canvas: HTMLCanvasElement, atlas: Atlas) {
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

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, atlas.width, atlas.height, 0, gl.RED, gl.UNSIGNED_BYTE, atlas.data);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  ['a_home', 'a_text', 'a_misc', 'a_look'].forEach((name, i) => {
    const l = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, 4, gl.FLOAT, false, STRIDE * 4, i * 16);
    gl.vertexAttribDivisor(l, 1);
  });
  gl.enable(gl.BLEND);
  gl.uniform2f(u('u_noise'), ...atlas.noise);
  gl.uniform2f(u('u_grid'), atlas.cols, atlas.rows);
  gl.uniform1f(u('u_F'), 900);

  let count = 0;
  let vw = 0;
  let vh = 0;
  /** On black, letters are light and add up. On paper they are ink, and take light away. */
  const theme = (light: boolean) => {
    if (light) {
      const paper = [0.945, 0.933, 0.91];
      const absorb = (ink: number[]) => ink.map((v, i) => 1 - v / paper[i]) as [number, number, number];
      gl.clearColor(paper[0], paper[1], paper[2], 1);
      gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_COLOR);
      gl.uniform3f(u('u_white'), ...absorb([0.06, 0.065, 0.075]));
      gl.uniform3f(u('u_blue'), ...absorb([0.05, 0.25, 0.9]));
      gl.uniform1f(u('u_glow'), 0.25);
    } else {
      gl.clearColor(0, 0, 0, 1);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniform3f(u('u_white'), 0.93, 0.95, 1);
      gl.uniform3f(u('u_blue'), 0.3, 0.5, 1);
      gl.uniform1f(u('u_glow'), 1);
    }
  };
  theme(false);

  return {
    theme,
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
    },
    draw(f: Frame) {
      if (!vw || !vh) return;
      gl.uniform1f(u('u_t'), f.t % 4000);
      gl.uniform3f(u('u_cam'), f.cam.x, f.cam.y, f.cam.zoom);
      gl.uniform2f(u('u_tilt'), f.tilt.x, f.tilt.y);
      gl.uniform1fv(u('u_form[0]'), f.forms);
      gl.uniform1f(u('u_home'), f.home);
      gl.uniform1f(u('u_scatter'), f.scatter);
      gl.uniform1f(u('u_swirl'), Math.min(vw, vh) * 0.055);
      gl.uniform1f(u('u_near'), f.near);
      gl.uniform1f(u('u_detail'), f.detail);
      gl.uniform4f(u('u_block'), ...f.block);
      gl.uniform1f(u('u_margin'), 60 / f.cam.zoom);
      gl.uniform4f(u('u_ptr'), ...f.pointer);
      gl.uniform4f(u('u_bug'), ...f.bug);
      gl.uniform1f(u('u_hot'), f.hot);
      gl.uniform1f(u('u_ink'), f.ink);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    },
    destroy() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
export type Renderer = NonNullable<ReturnType<typeof makeRenderer>>;
