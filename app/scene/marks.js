// marks.js - the devices, people and numbers standing in the drawing.
//
// One draw call for all of them: each is a point carrying a picture from
// one shared sheet, so a hundred and twenty cost what one does.
import * as THREE from '../vendor/three.module.min.js';

const CELL = 64; const COLS = 16; const ROWS = 8;
/** The sheet of pictures: icon paths first, then letters and numbers. */
function sheet(paths) {
  const c = document.createElement('canvas'); c.width = CELL * COLS; c.height = CELL * ROWS; const g = c.getContext('2d'); const cell = new Map(); let n = 0;
  const next = (key, fn) => { const x = (n % COLS) * CELL; const y = Math.floor(n / COLS) * CELL; g.save(); g.translate(x, y); fn(); g.restore(); cell.set(key, n); n += 1; };
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [name, d] of Object.entries(paths)) next(name, () => { g.translate(8, 8); g.scale(2, 2); g.lineWidth = 1.9; g.stroke(new Path2D(d)); });
  for (const ch of ['', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ...Array.from({ length: 24 }, (_, i) => String(i + 1))]) next(`=${ch}`, () => { g.font = `700 ${ch.length > 1 ? 32 : 38}px Archivo, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, CELL / 2, CELL / 2 + 3); });
  const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = false; return { t, cell };
}

export function createMarks(paths, max = 420) {
  const { t, cell } = sheet(paths); const g = new THREE.BufferGeometry(); const A = (name, n) => { const a = new THREE.BufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a.array; };
  const pos = A('position', 3); const look = A('look', 4); const fill = A('fill', 4); const ink = A('ink', 4); const push = A('push', 2);
  // look: cell, size in css px, spin in radians, how far a hold has got
  const m = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: { map: { value: t }, dpr: { value: 1 }, view: { value: new THREE.Vector2(1, 1) }, lamp: { value: new THREE.Color('#ffd271') } },
    vertexShader: 'attribute vec4 look; attribute vec4 fill; attribute vec4 ink; attribute vec2 push; uniform float dpr; uniform vec2 view; varying vec4 vLook; varying vec4 vFill; varying vec4 vInk; void main(){ vLook=look; vFill=fill; vInk=ink; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position.xy+=vec2(push.x,-push.y)*2.0/view*gl_Position.w; gl_PointSize=look.y*1.35*dpr; }',
    fragmentShader: `uniform sampler2D map; uniform vec3 lamp; uniform float dpr; varying vec4 vLook; varying vec4 vFill; varying vec4 vInk;
      void main(){ vec2 p=(gl_PointCoord-0.5)*2.7; float r=length(p); float px=2.7/(vLook.y*1.35*dpr); float s=sin(vLook.z), c=cos(vLook.z); vec2 q=mat2(c,-s,s,c)*p; vec2 uv=q*0.62+0.5;
        float pic=0.0; if(all(greaterThan(uv,vec2(0.0)))&&all(lessThan(uv,vec2(1.0)))){ vec2 at=vec2(mod(vLook.x,${COLS}.0),floor(vLook.x/${COLS}.0)); pic=texture2D(map,(at+uv)/vec2(${COLS}.0,${ROWS}.0)).a; }
        float disc=1.0-smoothstep(1.0-px,1.0+px,r); vec4 col=vec4(vFill.rgb,vFill.a*disc); float a=pic*vInk.a*disc; col=vec4(mix(col.rgb,vInk.rgb,a/max(a+col.a*(1.0-a),0.001)),a+col.a*(1.0-a));
        if(vLook.w>0.0){ float th=atan(p.x,-p.y); th=th<0.0?th+6.2832:th; float ring=smoothstep(1.06-px,1.06+px,r)*(1.0-smoothstep(1.27-px,1.27+px,r))*step(th,vLook.w*6.2832); col=mix(col,vec4(lamp,1.0),ring); }
        if(col.a<0.01) discard; gl_FragColor=col; }`,
  });
  const points = new THREE.Points(g, m); points.frustumCulled = false; points.renderOrder = 20; const c = new THREE.Color(); const out = { r: 0, g: 0, b: 0 }; const colours = new Map(); const rgb = (s) => { let v = colours.get(s); if (!v) { c.set(s).getRGB(out, THREE.SRGBColorSpace); v = [out.r, out.g, out.b]; colours.set(s, v); } return v; };
  let n = 0;
  return {
    points, material: m, cell, begin() { n = 0; },
    add({ x, y, z, pic, size, fill: f, fillA = 1, ink: k, inkA = 1, spin = 0, held = 0, dx = 0, dy = 0 }) { if (n >= max) return; const i = n * 4; pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z; look[i] = cell.get(pic) ?? cell.get('='); look[i + 1] = size; look[i + 2] = spin; look[i + 3] = held; push[n * 2] = dx; push[n * 2 + 1] = dy; const a = rgb(f); const b = rgb(k); fill[i] = a[0]; fill[i + 1] = a[1]; fill[i + 2] = a[2]; fill[i + 3] = fillA; ink[i] = b[0]; ink[i + 1] = b[1]; ink[i + 2] = b[2]; ink[i + 3] = inkA; n += 1; },
    end() { g.setDrawRange(0, n); for (const k of ['position', 'look', 'fill', 'ink', 'push']) g.attributes[k].needsUpdate = true; },
    forget() { colours.clear(); }, dispose() { g.dispose(); m.dispose(); t.dispose(); },
  };
}
