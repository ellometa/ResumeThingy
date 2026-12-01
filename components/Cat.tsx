"use client"

import { useEffect, useRef } from "react"

// Renders the cat to an off-screen target, then redraws that image as halftone dots.
const POST_FRAG = `
uniform sampler2D map;
uniform vec2 res;
uniform float cell;
uniform vec3 ink;
const float A = 0.4;
void main() {
  mat2 rot = mat2(cos(A), sin(A), -sin(A), cos(A));
  vec2 g = rot * gl_FragCoord.xy / cell;
  vec2 centre = (floor(g) + 0.5) * cell * rot;
  vec4 c = texture2D(map, centre / res);
  float l = pow(clamp(dot(c.rgb, vec3(0.299, 0.587, 0.114)), 0.0, 1.0), 0.6);
  float r = cell * (0.22 + 0.45 * l) * step(0.5, c.a);
  float d = distance(gl_FragCoord.xy, centre);
  float a = (1.0 - smoothstep(r - 0.8, r + 0.8, d)) * step(0.01, r);
  gl_FragColor = vec4(ink * a, a);
}`

const SHADES: Record<string, number> = { Grey: 0x8a8a8a, White: 0xffffff, Pink: 0xd8d8d8 }

/** "sit" idles and turns toward the cursor; "walk" crosses the screen as the page scrolls. */
export default function Cat({ mode, className }: { mode: "sit" | "walk"; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    if (mode === "walk" && calm) return
    let dispose = () => {}
    let cancelled = false

    // three.js is loaded after first paint so the text never waits for it
    ;(async () => {
      const THREE = await import("three")
      const { FBXLoader } = await import("three/addons/loaders/FBXLoader.js")
      const model = await new FBXLoader().loadAsync("/models/cat.fbx")
      if (cancelled) return

      let renderer: InstanceType<typeof THREE.WebGLRenderer>
      try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false })
      } catch {
        return // no WebGL: the page works without the cat
      }
      const dpr = Math.min(devicePixelRatio, 1.5)
      renderer.setPixelRatio(dpr)

      model.traverse((o) => {
        const mesh = o as import("three").SkinnedMesh
        if (!mesh.isMesh) return
        mesh.frustumCulled = false
        const repaint = (m: import("three").Material) =>
          new THREE.MeshLambertMaterial({ color: SHADES[m.name] ?? 0xaaaaaa, flatShading: true })
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(repaint) : repaint(mesh.material)
      })

      // normalise: longest side 2 units, centred, feet at y = 0
      const box = new THREE.Box3().setFromObject(model)
      const size = box.getSize(new THREE.Vector3())
      const centre = box.getCenter(new THREE.Vector3())
      const scale = 2 / Math.max(size.x, size.y, size.z)
      model.scale.multiplyScalar(scale)
      model.position.set(-centre.x * scale, -box.min.y * scale, -centre.z * scale)
      const pivot = new THREE.Group()
      pivot.add(model)

      const scene = new THREE.Scene()
      const sun = new THREE.DirectionalLight(0xffffff, 2.4)
      sun.position.set(2, 4, 3)
      scene.add(pivot, sun, new THREE.HemisphereLight(0xffffff, 0x223355, 1.1))

      const mixer = new THREE.AnimationMixer(model)
      const clip = (name: string) => mixer.clipAction(model.animations.find((a) => a.name.endsWith(name))!)
      const idle = clip("Idle")
      const walk = clip("Walking")
      idle.play()
      walk.play()
      walk.setEffectiveWeight(0)

      const camera = mode === "sit" ? new THREE.PerspectiveCamera(30, 1, 0.1, 50) : new THREE.OrthographicCamera()
      if (mode === "sit") {
        camera.position.set(0, 1.25, 4.6)
        camera.lookAt(0, 0.75, 0)
      } else {
        camera.position.set(0, 0, 10)
      }

      const target = new THREE.WebGLRenderTarget(1, 1)
      const ink = getComputedStyle(canvas).getPropertyValue("--accent").trim() || "#6fd3ff"
      const post = new THREE.ShaderMaterial({
        blending: THREE.NoBlending,
        uniforms: {
          map: { value: target.texture },
          res: { value: new THREE.Vector2(1, 1) },
          cell: { value: (mode === "sit" ? 5 : 3.5) * dpr },
          ink: { value: new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(ink.slice(i, i + 2), 16) / 255)) },
        },
        vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
        fragmentShader: POST_FRAG,
      })
      const screen = new THREE.Scene()
      screen.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post))

      let width = 1
      const resize = () => {
        width = canvas.clientWidth || 1
        const height = canvas.clientHeight || 1
        renderer.setSize(width, height, false)
        target.setSize(width * dpr, height * dpr)
        post.uniforms.res.value.set(width * dpr, height * dpr)
        if (camera instanceof THREE.PerspectiveCamera) {
          camera.aspect = width / height
        } else {
          // one world unit is half the strip height, origin at the bottom left
          const unit = height / 1.7
          Object.assign(camera, { left: 0, right: width / unit, top: 1.6, bottom: -0.1 })
        }
        camera.updateProjectionMatrix()
      }

      let pointerX = 0
      const move = (e: PointerEvent) => (pointerX = (e.clientX / innerWidth) * 2 - 1)
      addEventListener("pointermove", move, { passive: true })

      const progress = () => scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)
      let shown = progress()
      let heading = 1
      let gait = 0

      const timer = new THREE.Timer()
      const frame = () => {
        timer.update()
        const dt = Math.min(timer.getDelta(), 0.05)
        if (mode === "sit") {
          pivot.rotation.y += (-0.9 + pointerX * 0.7 - pivot.rotation.y) * Math.min(1, dt * 4)
        } else {
          const goal = progress()
          const delta = goal - shown
          shown += delta * Math.min(1, dt * 3)
          const moving = Math.abs(delta) > 0.002
          if (moving) heading = Math.sign(delta)
          gait += ((moving ? 1 : 0) - gait) * Math.min(1, dt * 6)
          idle.setEffectiveWeight(1 - gait)
          walk.setEffectiveWeight(gait)
          const right = (camera as import("three").OrthographicCamera).right
          pivot.position.x = 1.1 + shown * Math.max(0, right - 2.2)
          pivot.rotation.y = heading > 0 ? 0 : Math.PI
        }
        mixer.update(calm ? 0 : dt)
        renderer.setRenderTarget(target)
        renderer.render(scene, camera)
        renderer.setRenderTarget(null)
        renderer.render(screen, camera)
      }

      resize()
      const observer = new ResizeObserver(() => {
        resize()
        frame()
      })
      observer.observe(canvas)
      // stop rendering whenever the canvas is off screen
      const visible = new IntersectionObserver(([entry]) => {
        renderer.setAnimationLoop(entry.isIntersecting && !calm ? frame : null)
        frame()
      })
      visible.observe(canvas)
      canvas.dataset.ready = "true"

      dispose = () => {
        renderer.setAnimationLoop(null)
        observer.disconnect()
        visible.disconnect()
        removeEventListener("pointermove", move)
        target.dispose()
        renderer.dispose()
      }
    })().catch((error) => console.error("cat failed to load", error))

    return () => {
      cancelled = true
      dispose()
    }
  }, [mode])

  return <canvas ref={ref} className={className} aria-hidden="true" />
}
