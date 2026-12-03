import { useEffect, useRef } from 'react'
import { useSettings } from '@/client/os/settings'
import { getTheme } from '@/client/theme'

/**
 * One full-screen fragment shader (aurora noise) – only with motion "full" and a theme whose
 * effect background is "aurora". DPR clamped, ~30 fps, paused while the tab is hidden.
 */
const FRAG = `#version 300 es
precision mediump float;
uniform vec2 u_res; uniform float u_t; uniform vec3 u_a; uniform vec3 u_b;
out vec4 o;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p*=2.;a*=.5;}return v;}
void main(){vec2 uv=gl_FragCoord.xy/u_res;float t=u_t*.03;
float f=fbm(vec2(uv.x*2.+t,uv.y*1.5-t*.6)+fbm(uv*3.+t));
float band=smoothstep(.35,.9,f)*smoothstep(1.,.2,uv.y);
o=vec4(mix(u_a,u_b,uv.x+f*.3)*band*.55,band*.5);}`
const VERT = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0,1);}`

export function ShaderBackdrop() {
  const ref = useRef<HTMLCanvasElement>(null)
  const motion = useSettings((s) => s.motion)
  const theme = useSettings((s) => s.theme)
  const active = motion === 'full' && getTheme(theme).effects.background === 'aurora'

  useEffect(() => {
    const canvas = ref.current
    if (!active || !canvas) return
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: false, antialias: false })
    if (!gl) return
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      return s
    }
    const prog = gl.createProgram()!
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT))
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG))
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return
    gl.useProgram(prog)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'p')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const uRes = gl.getUniformLocation(prog, 'u_res')
    const uT = gl.getUniformLocation(prog, 'u_t')
    gl.uniform3f(gl.getUniformLocation(prog, 'u_a'), 0.2, 0.75, 0.7)
    gl.uniform3f(gl.getUniformLocation(prog, 'u_b'), 0.45, 0.35, 0.9)
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25)
      canvas.width = Math.round(innerWidth * dpr * 0.5)
      canvas.height = Math.round(innerHeight * dpr * 0.5)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(uRes, canvas.width, canvas.height)
    }
    resize()
    addEventListener('resize', resize)
    let raf = 0
    let last = 0
    const start = performance.now()
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (document.hidden || now - last < 33) return
      last = now
      gl.uniform1f(uT, (now - start) / 1000)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('resize', resize)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [active])

  if (!active) return null
  return (
    <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-0 h-full w-full" />
  )
}
