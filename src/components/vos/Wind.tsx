'use client';

import React, { useEffect, useRef } from 'react';

/*
 * Wind over the fort field. A WebGL layer over the wallpaper redraws the photo with the grass swaying: a slow
 * gust rolls across the field from left to right and the near grass moves more than the far slope. The sky, the
 * trees, the fort, the astronaut and the rock stay still (the mask is drawn in the shader from where they sit in
 * the frame; the dusk and day photos share one camera). Day and dusk are both kept as textures and blended, so a
 * turn of the sky carries on smoothly. Off with reduced motion, without WebGL, when the tab is hidden, or when
 * turned off in Settings.
 */
const KEY = 'vos-wind';
const subs = new Set<() => void>();
export function windOn() {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}
export function setWind(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {}
  subs.forEach((f) => f());
}
export function onWind(f: () => void) {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
}

const VS = `attribute vec2 p; varying vec2 v; void main(){ v = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;
const FS = `precision mediump float;
varying vec2 v;
uniform sampler2D dusk, day;
uniform float mixDay, t, ready;
uniform vec2 scale, offset; // object-fit: cover
float ell(vec2 q, vec2 c, vec2 r){ vec2 d = (q - c) / r; return smoothstep(0.75, 1.15, length(d)); }
void main(){
  vec2 uv = vec2(v.x, 1.0 - v.y) * scale + offset; // image space, 0..1, y down
  // the field begins under the line of trees and the fort's hill
  float hz = uv.x < 0.52 ? mix(0.44, 0.325, uv.x / 0.52) : mix(0.325, 0.14, (uv.x - 0.52) / 0.48);
  float m = smoothstep(hz + 0.035, hz + 0.16, uv.y);
  m *= ell(uv, vec2(0.503, 0.57), vec2(0.06, 0.15));   // the astronaut
  m *= ell(uv, vec2(0.533, 0.455), vec2(0.008, 0.05)); // the antenna
  m *= ell(uv, vec2(0.516, 0.725), vec2(0.078, 0.09)); // the rock
  float near = mix(0.35, 1.0, smoothstep(0.3, 1.0, uv.y));
  // a gust rolling across the field, and the small quick sway of each tuft
  float gust = 0.55 + 0.45 * sin(t * 0.55 - uv.x * 4.0 + sin(t * 0.21) * 1.5);
  float sway = sin(t * 1.7 + uv.x * 38.0 + uv.y * 21.0) * 0.55 + sin(t * 2.9 + uv.x * 83.0 - uv.y * 13.0) * 0.3 + sin(t * 0.9 + uv.y * 9.0) * 0.4;
  // the tips bend more than the stems: lean the sample upward a touch with the sway
  vec2 d = vec2(sway * gust, -abs(sway) * 0.35 * gust) * 0.0042 * near * m;
  vec4 a = texture2D(dusk, uv + d);
  vec4 b = texture2D(day, uv + d);
  gl_FragColor = vec4(mix(a.rgb, b.rgb, mixDay), ready);
}`;

export function Wind({ day }: { day: boolean }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const dayRef = useRef(day);
  dayRef.current = day;

  useEffect(() => {
    const c = cv.current;
    if (!c || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const gl = c.getContext('webgl', { premultipliedAlpha: false, antialias: false, alpha: true });
    if (!gl) return;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const pr = gl.createProgram()!;
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (n: string) => gl.getUniformLocation(pr, n);
    gl.uniform1i(U('dusk'), 0);
    gl.uniform1i(U('day'), 1);

    const w0 = window.innerWidth * Math.min(1.5, devicePixelRatio || 1);
    const size = w0 > 1920 ? 2560 : w0 > 1280 ? 1920 : 1280;
    const loaded = [false, false];
    const tex = [0, 1].map((i) => {
      const tx = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, tx);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
      for (const [k, val] of [
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      ])
        gl.texParameteri(gl.TEXTURE_2D, k, val);
      return tx;
    });
    const load = (i: number) => {
      if (loaded[i]) return;
      loaded[i] = true;
      const im = new Image();
      im.src = `/os/wall${i ? '-day' : ''}-${size}.webp`;
      im.decode()
        .then(() => {
          gl.activeTexture(gl.TEXTURE0 + i);
          gl.bindTexture(gl.TEXTURE_2D, tex[i]);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
          have[i] = true;
        })
        .catch(() => {});
    };
    const have = [false, false];
    load(0);

    const fit = () => {
      const d = Math.min(1.5, devicePixelRatio || 1);
      const w = c.clientWidth,
        h = c.clientHeight;
      c.width = Math.round(w * d);
      c.height = Math.round(h * d);
      gl.viewport(0, 0, c.width, c.height);
      // object-fit: cover with object-position 50% 40% (45% from md up), the same as the <img> under it
      const ia = 1920 / 1200,
        ca = w / h;
      const py = w >= 768 ? 0.45 : 0.4;
      let sx = 1,
        sy = 1;
      if (ca > ia) sy = ia / ca;
      else sx = ca / ia;
      gl.uniform2f(U('scale'), sx, sy);
      gl.uniform2f(U('offset'), (1 - sx) * 0.5, (1 - sy) * py);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(c);

    let raf = 0,
      last = 0,
      mix = dayRef.current ? 1 : 0,
      shown = 0,
      on = windOn();
    const t0 = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 33) return; // about 30 frames a second is plenty for grass
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const wantDay = dayRef.current;
      if (wantDay) load(1);
      const target = wantDay && have[1] ? 1 : 0;
      mix += (target - mix) * Math.min(1, dt * 4.5);
      // fade the layer in once the photo it needs is there, and out when the wind is turned off
      const ok = on && have[0] && (!wantDay || have[1]);
      shown += ((ok ? 1 : 0) - shown) * Math.min(1, dt * 3);
      c.style.opacity = String(shown);
      if (shown < 0.01 && !ok) return;
      gl.uniform1f(U('mixDay'), mix);
      gl.uniform1f(U('t'), (now - t0) / 1000);
      gl.uniform1f(U('ready'), 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const go = () => {
      cancelAnimationFrame(raf);
      if (document.visibilityState === 'visible') raf = requestAnimationFrame(frame);
    };
    go();
    document.addEventListener('visibilitychange', go);
    const off = onWind(() => (on = windOn()));
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      off();
      document.removeEventListener('visibilitychange', go);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, []);

  return <canvas ref={cv} aria-hidden className="vos-wall vos-wind pointer-events-none absolute inset-0 h-full w-full" style={{ opacity: 0 }} />;
}
