// import { useEffect, useRef } from 'react'
// import * as THREE from 'three'

// function createRobotHead() {
//   const head = new THREE.Group()
//   const skin = new THREE.MeshStandardMaterial({ color: '#bcefdc', roughness: 0.32, metalness: 0.08, vertexColors: true })
//   const black = new THREE.MeshBasicMaterial({ color: '#000000', side: THREE.DoubleSide, depthTest: false, depthWrite: false })
//   const addSphere = (radius, material, position, scale = [1, 1, 1]) => {
//     const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 48), material)
//     mesh.position.set(...position)
//     mesh.scale.set(...scale)
//     head.add(mesh)
//     return mesh
//   }
//   // Broader forehead with a tapered chin.
//   const faceGeometry = new THREE.SphereGeometry(1, 64, 48)
//   const facePositions = faceGeometry.attributes.position
//   const cavityCenters = [
//     { x: -0.39, y: 0.2, radiusX: 0.39, radiusY: 0.3, depth: 0.16 },
//     { x: 0.39, y: 0.2, radiusX: 0.39, radiusY: 0.3, depth: 0.16 },
//     { x: 0, y: -0.48, radiusX: 0.34, radiusY: 0.42, depth: 0.12 },
//   ]
//   const vertexColors = []
//   for (let index = 0; index < facePositions.count; index += 1) {
//     const y = facePositions.getY(index)
//     const width = y < 0 ? 1 + y * 0.34 : 1 + y * 0.14
//     const x = facePositions.getX(index) * 0.84 * width
//     const scaledY = y * 1.12
//     let z = facePositions.getZ(index) * 0.62 * width
//     let shade = 1
//     if (z > 0) {
//       for (const cavity of cavityCenters) {
//         const dx = (x - cavity.x) / cavity.radiusX
//         const dy = (scaledY - cavity.y) / cavity.radiusY
//         const distance = Math.sqrt(dx * dx + dy * dy)
//         if (distance < 1) {
//           const depression = (1 - distance * distance) ** 2
//           z -= cavity.depth * depression
//           shade = Math.min(shade, 0.055 + Math.min(distance, 1) * 0.11)
//         } else if (distance < 1.18) {
//           shade = Math.min(shade, 0.16 + (distance - 1) * 4.2)
//         }
//       }
//     }
//     facePositions.setXYZ(index, x, scaledY, z)
//     vertexColors.push(shade, shade, shade)
//   }
//   faceGeometry.setAttribute('color', new THREE.Float32BufferAttribute(vertexColors, 3))
//   faceGeometry.computeVertexNormals()
//   const face = new THREE.Mesh(faceGeometry, skin)
//   head.add(face)

//   // Wide, slightly tilted black eye openings sit inside the sculpted sockets.
//   const eyes = []
//   ;[-1, 1].forEach(side => {
//     const eye = new THREE.Mesh(new THREE.CircleGeometry(0.29, 64), black)
//     eye.position.set(side * 0.39, 0.2, 0.525)
//     eye.scale.set(1.18, 0.9, 1)
//     eye.rotation.z = side * -0.06
//     eye.renderOrder = 10
//     head.add(eye)
//     eyes.push(eye)
//   })

//   const makeMouth = (name, geometry, scale = [1, 1, 1]) => {
//     const mouth = new THREE.Mesh(geometry, black)
//     mouth.position.set(0, -0.48, 0.445)
//     mouth.scale.set(...scale)
//     mouth.renderOrder = 10
//     mouth.visible = name === 'surprised'
//     head.add(mouth)
//     return mouth
//   }
//   const smileShape = new THREE.Shape()
//   smileShape.moveTo(-0.31, 0.05)
//   smileShape.quadraticCurveTo(0, -0.06, 0.31, 0.05)
//   smileShape.quadraticCurveTo(0, -0.4, -0.31, 0.05)
//   const sadShape = new THREE.Shape()
//   sadShape.moveTo(-0.3, -0.04)
//   sadShape.quadraticCurveTo(0, 0.2, 0.3, -0.04)
//   sadShape.quadraticCurveTo(0, -0.28, -0.3, -0.04)
//   const angryShape = new THREE.Shape()
//   angryShape.moveTo(-0.28, -0.01)
//   angryShape.quadraticCurveTo(0, 0.08, 0.28, -0.01)
//   angryShape.quadraticCurveTo(0, -0.12, -0.28, -0.01)
//   const mouths = {
//     surprised: makeMouth('surprised', new THREE.CircleGeometry(0.29, 64), [0.9, 1.24, 1]),
//     happy: makeMouth('happy', new THREE.ShapeGeometry(smileShape)),
//     sad: makeMouth('sad', new THREE.ShapeGeometry(sadShape)),
//     wondering: makeMouth('wondering', new THREE.CircleGeometry(0.15, 48)),
//     angry: makeMouth('angry', new THREE.ShapeGeometry(angryShape)),
//   }
//   head.userData.faceParts = { eyes, mouths }
//   return head
// }

// const expressions = {
//   surprised: { mouth: 'surprised', eyes: [[1.18, 1.08, -0.03, 0.02], [1.18, 1.08, 0.03, 0.02]] },
//   happy: { mouth: 'happy', eyes: [[1.24, 0.68, -0.02, -0.01], [1.24, 0.68, 0.02, -0.01]] },
//   sad: { mouth: 'sad', eyes: [[1.02, 0.78, 0.1, -0.035], [1.02, 0.78, -0.1, -0.035]] },
//   wondering: { mouth: 'wondering', eyes: [[1.25, 1.12, -0.04, 0.025], [0.92, 0.76, 0.08, -0.005]] },
//   angry: { mouth: 'angry', eyes: [[1.18, 0.58, 0.16, 0], [1.18, 0.58, -0.16, 0]] },
// }

// function setExpression(head, name) {
//   const expression = expressions[name]
//   const { eyes, mouths } = head.userData.faceParts
//   eyes.forEach((eye, index) => {
//     const [scaleX, scaleY, rotation, yOffset] = expression.eyes[index]
//     eye.userData.targetScale = [scaleX, scaleY]
//     eye.userData.targetRotation = rotation
//     eye.userData.targetY = 0.2 + yOffset
//   })
//   Object.entries(mouths).forEach(([mouthName, mouth]) => { mouth.visible = mouthName === expression.mouth })
// }

// export default function LinksRobotBackground() {
//   const mountRef = useRef(null)

//   useEffect(() => {
//     const mount = mountRef.current
//     if (!mount) return undefined
//     const scene = new THREE.Scene()
//     scene.background = new THREE.Color('#07090f')
//     const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100)
//     const renderer = new THREE.WebGLRenderer({ antialias: true })
//     renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
//     mount.appendChild(renderer.domElement)
//     scene.add(new THREE.HemisphereLight('#cfe0ff', '#1a1020', 1.4))
//     const keyLight = new THREE.DirectionalLight('#fff', 2.2)
//     keyLight.position.set(-3, 4, 5)
//     scene.add(keyLight)
//     const head = createRobotHead()
//     head.scale.setScalar(0.6)
//     scene.add(head)
//     setExpression(head, 'surprised')

//     const resize = () => {
//       const { clientWidth: width, clientHeight: height } = mount
//       if (!width || !height) return
//       renderer.setSize(width, height)
//       camera.aspect = width / height
//       camera.position.set(0, 0, width < height ? 8 / Math.max(camera.aspect, 0.45) : 7.5)
//       camera.updateProjectionMatrix()
//     }
//     const pointer = new THREE.Vector2()
//     const updatePointer = event => {
//       const bounds = mount.getBoundingClientRect()
//       pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1
//       pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1
//     }
//     const raycaster = new THREE.Raycaster()
//     const aimWall = new THREE.Plane(new THREE.Vector3(0, 0, 1), -3.5)
//     const lookPoint = new THREE.Vector3()
//     const target = new THREE.Object3D()
//     const glance = new THREE.Vector2()
//     resize()
//     window.addEventListener('resize', resize)
//     window.addEventListener('pointermove', updatePointer, { passive: true })
//     window.addEventListener('pointerdown', updatePointer, { passive: true })
//     const clock = new THREE.Clock()
//     const expressionNames = Object.keys(expressions)
//     let currentExpression = 'surprised'
//     let nextExpressionAt = 1.5 + Math.random() * 1.5
//     let nextGlanceAt = 0.8 + Math.random() * 1.8
//     let glanceUntil = 0
//     renderer.setAnimationLoop(() => {
//       const delta = Math.min(clock.getDelta(), 0.05)
//       const elapsed = clock.elapsedTime
//       if (elapsed >= nextExpressionAt) {
//         const choices = expressionNames.filter(name => name !== currentExpression)
//         currentExpression = choices[Math.floor(Math.random() * choices.length)]
//         setExpression(head, currentExpression)
//         nextExpressionAt = elapsed + 1.8 + Math.random() * 2.8
//       }
//       if (elapsed >= nextGlanceAt) {
//         glance.set((Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.35)
//         glanceUntil = elapsed + 0.5 + Math.random() * 0.9
//         nextGlanceAt = elapsed + 1.5 + Math.random() * 3.2
//       }
//       head.userData.faceParts.eyes.forEach(eye => {
//         const blend = Math.min(1, delta * 5)
//         eye.scale.x += (eye.userData.targetScale[0] - eye.scale.x) * blend
//         eye.scale.y += (eye.userData.targetScale[1] - eye.scale.y) * blend
//         eye.position.y += (eye.userData.targetY - eye.position.y) * blend
//         eye.rotation.z += (eye.userData.targetRotation - eye.rotation.z) * blend
//       })
//       raycaster.setFromCamera(elapsed < glanceUntil ? glance : pointer, camera)
//       if (raycaster.ray.intersectPlane(aimWall, lookPoint)) {
//         target.lookAt(lookPoint)
//         head.quaternion.slerp(target.quaternion, 0.15)
//       }
//       renderer.render(scene, camera)
//     })

//     return () => {
//       renderer.setAnimationLoop(null)
//       window.removeEventListener('resize', resize)
//       window.removeEventListener('pointermove', updatePointer)
//       window.removeEventListener('pointerdown', updatePointer)
//       scene.traverse(object => {
//         object.geometry?.dispose()
//         if (Array.isArray(object.material)) object.material.forEach(material => material.dispose())
//         else object.material?.dispose()
//       })
//       renderer.dispose()
//       renderer.domElement.remove()
//     }
//   }, [])

//   return <div className="links-robot-background" ref={mountRef} aria-hidden="true" />
// }


import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/* ---------- Moods: every value is a number, so faces morph smoothly ---------- */
// eye: w/h size, tilt (+ angry, - sad), smile (cuts the bottom into a ^ ^ arc)
// mouth: w width, curve (+ smile, - frown), open
const BASE = { w: 1, h: 1, tilt: 0, smile: 0, mw: 1, curve: 0.3, open: 0, heart: 0, dizzy: 0, wink: 0, color: '#4de8ff' }
const MOODS = {
  idle:      {},
  happy:     { w: 1.1, smile: 1, mw: 1.2, curve: 0.9, open: 0.55, color: '#5cffb0' },
  surprised: { w: 1.05, h: 1.2, mw: 0.45, curve: 0, open: 1, color: '#ffe066' },
  sad:       { h: 0.8, tilt: -0.55, mw: 0.8, curve: -0.75, color: '#6f9bff' },
  angry:     { h: 0.75, tilt: 0.75, mw: 0.85, curve: -0.4, open: 0.2, color: '#ff5c6c' },
  curious:   { w: 0.95, h: 1.05, mw: 0.35, curve: 0.1, open: 0.45, color: '#b794ff' },
  wink:      { wink: 1, mw: 1.1, curve: 0.8, open: 0.25, color: '#5cffb0' },
  love:      { heart: 1, mw: 1, curve: 0.85, open: 0.5, color: '#ff77c8' },
  dizzy:     { dizzy: 1, mw: 0.8, curve: -0.2, open: 0.5, color: '#ffa94d' },
  sleep:     { h: 0.08, mw: 0.3, curve: 0.1, open: 0.15, color: '#3d6f9e' },
}
const AUTO_MOODS = ['idle', 'happy', 'surprised', 'sad', 'angry', 'curious', 'wink']
const moodOf = name => ({ ...BASE, ...MOODS[name] })

const damp = (current, target, speed, dt) => current + (target - current) * (1 - Math.exp(-speed * dt))

/* ---------- Face screen, painted on a canvas ---------- */
function drawFace(ctx, face, color, blink, gaze, time) {
  const { width, height } = ctx.canvas
  ctx.clearRect(0, 0, width, height)
  ctx.fillStyle = ctx.strokeStyle = color
  ctx.shadowColor = color
  ctx.shadowBlur = 34
  ctx.lineCap = ctx.lineJoin = 'round'

  ;[-1, 1].forEach(side => {
    const x = width / 2 + side * 165 + gaze.x * 34
    const y = height * 0.4 - gaze.y * 24
    const open = Math.max(0.06, (1 - blink) * (side === 1 ? 1 - face.wink * 0.94 : 1))
    const w = 128 * face.w
    const h = Math.max(12, 160 * face.h * open)
    ctx.save()
    ctx.translate(x, y)

    const normal = Math.max(0, 1 - face.heart - face.dizzy)
    if (normal > 0.01) {
      ctx.save()
      ctx.globalAlpha = normal
      ctx.beginPath()
      ctx.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) / 2)
      ctx.fill()
      ctx.globalCompositeOperation = 'destination-out'
      ctx.shadowBlur = 0
      ctx.globalAlpha = 1
      if (Math.abs(face.tilt) > 0.02) {
        // slanted eyelid: inner side drops when angry, outer side when sad
        const drop = Math.abs(face.tilt) * h * 0.65
        const innerDrops = face.tilt > 0
        const leftDrops = innerDrops ? side === 1 : side === -1
        ctx.beginPath()
        ctx.moveTo(-w, -h)
        ctx.lineTo(w, -h)
        ctx.lineTo(w / 2, -h / 2 + (leftDrops ? 0 : drop))
        ctx.lineTo(-w / 2, -h / 2 + (leftDrops ? drop : 0))
        ctx.fill()
      }
      if (face.smile > 0.02) {
        ctx.beginPath()
        ctx.ellipse(0, h * (1.15 - face.smile * 0.65), w * 0.72, h * 0.62, 0, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    if (face.heart > 0.01) {
      const s = 78 * (1 + Math.sin(time * 9) * 0.08)
      ctx.globalAlpha = face.heart
      ctx.beginPath()
      ctx.moveTo(0, s * 0.85)
      ctx.bezierCurveTo(-s * 1.5, -s * 0.1, -s * 0.65, -s * 1.15, 0, -s * 0.4)
      ctx.bezierCurveTo(s * 0.65, -s * 1.15, s * 1.5, -s * 0.1, 0, s * 0.85)
      ctx.fill()
    }

    if (face.dizzy > 0.01) {
      ctx.globalAlpha = face.dizzy
      ctx.lineWidth = 14
      ctx.rotate(time * 7 * side)
      ctx.beginPath()
      for (let a = 0; a < Math.PI * 5; a += 0.2) ctx.lineTo(Math.cos(a) * a * 4.8, Math.sin(a) * a * 4.8)
      ctx.stroke()
    }
    ctx.restore()
  })

  // mouth: two curves; with open = 0 they collapse into a single line
  const mx = width / 2 + gaze.x * 20
  const my = height * 0.74 - gaze.y * 14
  const half = 96 * face.mw
  const corner = my - face.curve * 30
  const bend = my + face.curve * 52
  ctx.lineWidth = 18
  ctx.beginPath()
  ctx.moveTo(mx - half, corner)
  ctx.quadraticCurveTo(mx, bend - face.open * 55, mx + half, corner)
  ctx.quadraticCurveTo(mx, bend + face.open * 90, mx - half, corner)
  ctx.stroke()
  if (face.open > 0.05) ctx.fill()

  // CRT-style scanlines, only where pixels are lit
  ctx.globalCompositeOperation = 'source-atop'
  ctx.shadowBlur = 0
  ctx.fillStyle = 'rgba(0,0,0,0.22)'
  for (let y = 0; y < height; y += 8) ctx.fillRect(0, y, width, 3)
  ctx.globalCompositeOperation = 'source-over'
}

function glowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, 'rgba(255,255,255,1)')
  gradient.addColorStop(0.3, 'rgba(255,255,255,0.35)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(canvas)
}

/* ---------- Geometry helpers ---------- */
// Superellipsoid: halfway between a sphere and a rounded box
function pillowGeometry(a, b, c, n = 3.2) {
  const geometry = new THREE.SphereGeometry(1, 96, 72)
  const position = geometry.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < position.count; i += 1) {
    v.fromBufferAttribute(position, i)
    const r = (Math.abs(v.x / a) ** n + Math.abs(v.y / b) ** n + Math.abs(v.z / c) ** n) ** (-1 / n)
    v.multiplyScalar(r)
    position.setXYZ(i, v.x, v.y, v.z)
  }
  geometry.computeVertexNormals()
  return geometry
}

// z of the head surface at (x, y), used to wrap the visor around the head
const headZ = (x, y) => 0.95 * Math.max(0, 1 - Math.abs(x / 1.2) ** 3.2 - Math.abs(y) ** 3.2) ** (1 / 3.2)

function visorGeometry(halfW, halfH, lift) {
  const geometry = new THREE.PlaneGeometry(2, 2, 64, 48)
  const position = geometry.attributes.position
  for (let i = 0; i < position.count; i += 1) {
    const s = position.getX(i)
    const t = position.getY(i)
    const x = s * halfW * Math.max(0, 1 - Math.abs(t) ** 4) ** 0.25
    const y = t * halfH
    position.setXYZ(i, x, y, headZ(x, y) + lift)
  }
  // planar UVs so the face is not stretched at the rounded corners
  const uv = geometry.attributes.uv
  for (let i = 0; i < position.count; i += 1) {
    uv.setXY(i, position.getX(i) / (halfW * 2) + 0.5, position.getY(i) / (halfH * 2) + 0.5)
  }
  geometry.computeVertexNormals()
  return geometry
}

/* ---------- Robot model ---------- */
function createRobot(faceTexture, glowMap, envMap) {
  const shell = new THREE.MeshPhysicalMaterial({ color: '#dfe7f2', roughness: 0.28, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.15 })
  const metal = new THREE.MeshStandardMaterial({ color: '#3a4254', roughness: 0.3, metalness: 0.9 })
  const glass = new THREE.MeshPhysicalMaterial({ color: '#04060c', roughness: 0.18, metalness: 0.2, clearcoat: 1, envMap, envMapIntensity: 0.025 })
  const neon = new THREE.MeshBasicMaterial({ color: BASE.color, toneMapped: false })
  const glows = []

  const add = (parent, geometry, material, position = [0, 0, 0], rotation = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(...position)
    mesh.rotation.set(...rotation)
    parent.add(mesh)
    return mesh
  }
  const addGlow = (parent, size, position, opacity = 0.6) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: BASE.color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }))
    sprite.scale.setScalar(size)
    sprite.position.set(...position)
    parent.add(sprite)
    glows.push(sprite)
    return sprite
  }

  const root = new THREE.Group()

  // Head
  const head = new THREE.Group()
  head.position.y = 0.55
  root.add(head)
  add(head, pillowGeometry(1.2, 1, 0.95), shell)
  add(head, visorGeometry(0.99, 0.7, 0.02), glass)
  add(head, visorGeometry(0.92, 0.64, 0.032), new THREE.MeshBasicMaterial({ map: faceTexture, transparent: true, depthWrite: false, toneMapped: false }))

  const outline = []
  for (let i = 0; i < 96; i += 1) {
    const angle = (i / 96) * Math.PI * 2
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    const x = Math.sign(c) * Math.abs(c) ** 0.5 * 0.99
    const y = Math.sign(s) * Math.abs(s) ** 0.5 * 0.7
    outline.push(new THREE.Vector3(x, y, headZ(x, y) + 0.02))
  }
  add(head, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outline, true), 192, 0.028, 10, true), metal)

  // Ear pods with light rings
  ;[-1, 1].forEach(side => {
    add(head, new THREE.CylinderGeometry(0.36, 0.4, 0.2, 48), metal, [side * 1.21, 0, 0], [0, 0, Math.PI / 2])
    add(head, new THREE.CylinderGeometry(0.24, 0.24, 0.1, 48), shell, [side * 1.33, 0, 0], [0, 0, Math.PI / 2])
    add(head, new THREE.TorusGeometry(0.29, 0.025, 12, 64), neon, [side * 1.325, 0, 0], [0, Math.PI / 2, 0])
    addGlow(head, 0.9, [side * 1.38, 0, 0], 0.35)
  })

  // Springy antenna, pivoting at its base
  const antenna = new THREE.Group()
  antenna.position.y = 0.97
  head.add(antenna)
  add(antenna, new THREE.CylinderGeometry(0.03, 0.05, 0.45, 16), metal, [0, 0.22, 0])
  add(antenna, new THREE.SphereGeometry(0.1, 32, 24), neon, [0, 0.5, 0])
  addGlow(antenna, 0.8, [0, 0.5, 0])

  // Neck and floating body
  ;[-0.52, -0.64].forEach((y, i) => add(root, new THREE.TorusGeometry(0.3 - i * 0.03, 0.065, 16, 48), metal, [0, y, 0], [Math.PI / 2, 0, 0]))
  const body = new THREE.Group()
  body.position.y = -1.3
  root.add(body)
  const bodyProfile = [[0, -0.62], [0.28, -0.58], [0.52, -0.3], [0.68, 0.15], [0.66, 0.38], [0.45, 0.53], [0, 0.57]]
  const curve = new THREE.SplineCurve(bodyProfile.map(p => new THREE.Vector2(...p)))
  add(body, new THREE.LatheGeometry(curve.getPoints(48), 64), shell)
  add(body, new THREE.TorusGeometry(0.17, 0.035, 16, 48), metal, [0, 0.08, 0.69], [0.22, 0, 0])
  const core = add(body, new THREE.CircleGeometry(0.14, 48), neon, [0, 0.08, 0.695], [0.22, 0, 0])
  addGlow(body, 0.8, [0, 0.08, 0.77], 0.45)

  // Floating hands
  const hands = [-1, 1].map(side => {
    const hand = new THREE.Group()
    add(hand, pillowGeometry(0.19, 0.25, 0.17, 2.6), shell)
    add(hand, new THREE.SphereGeometry(0.085, 24, 16), shell, [-side * 0.17, 0.05, 0.04])
    add(hand, new THREE.TorusGeometry(0.13, 0.025, 10, 40), neon, [0, 0.26, 0], [Math.PI / 2, 0, 0])
    hand.userData.side = side
    root.add(hand)
    return hand
  })

  // Hover thruster rings under the body
  const rings = [0.42, 0.3, 0.18].map(radius => {
    const material = new THREE.MeshBasicMaterial({ color: BASE.color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
    return add(root, new THREE.TorusGeometry(radius, 0.012, 8, 64), material, [0, -2.1, 0], [Math.PI / 2, 0, 0])
  })

  return { root, head, antenna, body, core, hands, rings, neon, glows }
}

function createStars(glowMap) {
  const positions = new Float32Array(450 * 3)
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = THREE.MathUtils.randFloatSpread(22)
    positions[i + 1] = THREE.MathUtils.randFloatSpread(14)
    positions[i + 2] = THREE.MathUtils.randFloat(-9, -2)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  return new THREE.Points(geometry, new THREE.PointsMaterial({ map: glowMap, color: BASE.color, size: 0.11, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }))
}

/* ---------- Component ---------- */
export default function LinksRobotBackground() {
  const mountRef = useRef(null)

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return undefined
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    mount.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#07090f')
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100)

    const pmrem = new THREE.PMREMGenerator(renderer)
    const room = new RoomEnvironment()
    const environment = pmrem.fromScene(room, 0.04)
    scene.environment = environment.texture
    scene.environmentIntensity = 0.35

    const keyLight = new THREE.DirectionalLight('#ffffff', 1.6)
    keyLight.position.set(-3, 4, 5)
    const rimLight = new THREE.DirectionalLight('#8a6bff', 2.5)
    rimLight.position.set(4, 1, -3)
    const moodLight = new THREE.PointLight(BASE.color, 6, 9)
    moodLight.position.set(0, -1.6, 1.8)
    scene.add(keyLight, rimLight, moodLight)

    const canvas = document.createElement('canvas')
    canvas.width = 736
    canvas.height = 512
    const ctx = canvas.getContext('2d')
    const faceTexture = new THREE.CanvasTexture(canvas)
    faceTexture.colorSpace = THREE.SRGBColorSpace
    const glowMap = glowTexture()

    const robot = createRobot(faceTexture, glowMap, environment.texture)
    robot.root.scale.setScalar(0.5)
    const stars = createStars(glowMap)
    scene.add(robot.root, stars)

    /* state */
    const pointer = new THREE.Vector2()
    const glance = new THREE.Vector2()
    const gaze = new THREE.Vector2()
    const raycaster = new THREE.Raycaster()
    const face = moodOf('happy')
    const color = new THREE.Color(face.color)
    const targetColor = new THREE.Color()
    let mood = 'happy' // greets you on load
    let moodUntil = 2.6
    let time = 0
    let lastInput = 0
    let glanceUntil = 0
    let nextGlanceAt = 3
    let nextBlinkAt = 2
    let blinkStart = -1
    let pokes = 0
    let lastPoke = -10
    let hop = 0
    let hopVelocity = 0
    let tilt = 0
    let tiltVelocity = 0
    let previousYaw = 0

    const setMood = (name, seconds) => {
      mood = name
      moodUntil = time + seconds
    }

    const resize = () => {
      const { clientWidth: width, clientHeight: height } = mount
      if (!width || !height) return
      renderer.setSize(width, height)
      camera.aspect = width / height
      // keep the whole robot in frame on narrow screens
      camera.position.set(0, 0, Math.max(9.5, 6.2 / camera.aspect))
      camera.updateProjectionMatrix()
    }

    const updatePointer = event => {
      const bounds = mount.getBoundingClientRect()
      pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1
      pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1
      lastInput = time
      glanceUntil = 0
      if (mood === 'sleep') setMood('surprised', 1.2)
    }

    // Click or tap the robot to poke it. Listens on window because the
    // background usually sits under the page content.
    const poke = event => {
      updatePointer(event)
      if (event.target.closest?.('a, button, input, textarea, select, label')) return
      raycaster.setFromCamera(pointer, camera)
      if (!raycaster.intersectObjects([robot.head, robot.body], true).some(hit => hit.object.isMesh)) return
      pokes = time - lastPoke < 0.8 ? pokes + 1 : 1
      lastPoke = time
      hopVelocity = 2.4
      if (pokes >= 4) setMood('dizzy', 3)
      else setMood(pokes === 1 ? 'love' : 'happy', 2)
    }

    const observer = new ResizeObserver(resize)
    observer.observe(mount)
    resize()
    window.addEventListener('pointermove', updatePointer, { passive: true })
    window.addEventListener('pointerdown', poke, { passive: true })

    let previous = performance.now()
    renderer.setAnimationLoop(() => {
      const now = performance.now()
      const dt = Math.min((now - previous) / 1000, 0.05)
      previous = now
      time += dt
      const motion = calm ? 0.2 : 1

      /* mood scheduling */
      if (time - lastInput > 15 && mood !== 'sleep' && time >= moodUntil) setMood('sleep', Infinity)
      else if (time >= moodUntil) {
        const choices = AUTO_MOODS.filter(name => name !== mood)
        const next = mood === 'idle' ? choices[Math.floor(Math.random() * choices.length)] : 'idle'
        setMood(next, next === 'idle' ? 2 + Math.random() * 2.5 : 1.8 + Math.random())
      }
      const asleep = mood === 'sleep'

      /* gaze: follow the pointer, with the odd distracted glance */
      if (!asleep && time >= nextGlanceAt && time - lastInput > 2.5) {
        glance.set(THREE.MathUtils.randFloatSpread(1.6), THREE.MathUtils.randFloatSpread(1.1))
        glanceUntil = time + 0.6 + Math.random()
        nextGlanceAt = time + 2 + Math.random() * 3
      }
      const look = time < glanceUntil ? glance : pointer
      gaze.x = damp(gaze.x, asleep ? 0 : THREE.MathUtils.clamp(look.x, -1, 1), 12, dt)
      gaze.y = damp(gaze.y, asleep ? -0.6 : THREE.MathUtils.clamp(look.y, -1, 1), 12, dt)

      /* blink */
      if (time >= nextBlinkAt) {
        blinkStart = time
        nextBlinkAt = time + (Math.random() < 0.2 ? 0.3 : 2 + Math.random() * 3)
      }
      const blinkPhase = (time - blinkStart) / 0.18
      const blink = blinkStart >= 0 && blinkPhase < 1 ? Math.sin(blinkPhase * Math.PI) : 0

      /* morph face and colour */
      const goal = moodOf(mood)
      Object.keys(face).forEach(key => { if (key !== 'color') face[key] = damp(face[key], goal[key], 11, dt) })
      color.lerp(targetColor.set(goal.color), 1 - Math.exp(-5 * dt))
      drawFace(ctx, face, color.getStyle(), blink, gaze, time)
      faceTexture.needsUpdate = true
      robot.neon.color.copy(color)
      robot.glows.forEach(glow => glow.material.color.copy(color))
      moodLight.color.copy(color)
      stars.material.color.copy(color)

      /* head turns after the eyes; body turns a little */
      const curiousTilt = mood === 'curious' ? 0.2 : asleep ? 0.16 : 0
      const shake = mood === 'angry' ? Math.sin(time * 32) * 0.035 * motion : 0
      const wobble = face.dizzy * Math.sin(time * 6) * 0.25 * motion
      robot.head.rotation.y = damp(robot.head.rotation.y, gaze.x * 0.55, 6, dt)
      robot.head.rotation.x = damp(robot.head.rotation.x, -gaze.y * 0.32 + (asleep ? 0.22 : 0), 6, dt)
      robot.head.rotation.z = damp(robot.head.rotation.z, curiousTilt + wobble, 6, dt)
      robot.head.position.x = shake
      robot.body.rotation.y = damp(robot.body.rotation.y, gaze.x * 0.22, 3, dt)

      /* springs: hop when poked, antenna lags behind the head */
      hopVelocity += (-60 * hop - 7 * hopVelocity) * dt
      hop += hopVelocity * dt
      const yawSpeed = (robot.head.rotation.y - previousYaw) / Math.max(dt, 0.001)
      previousYaw = robot.head.rotation.y
      tiltVelocity += (-90 * tilt - 5 * tiltVelocity + yawSpeed * 4 + hopVelocity * 2) * dt
      tilt += tiltVelocity * dt
      robot.antenna.rotation.z = tilt

      /* hover, breathing, hands, thrusters */
      const hover = Math.sin(time * (asleep ? 0.9 : 1.8)) * 0.07 * motion
      robot.root.position.y = 0.12 + hover + hop
      robot.core.scale.setScalar(1 + Math.sin(time * (asleep ? 1.5 : 4)) * 0.12)
      const waving = time < 2.4 || mood === 'wink'
      robot.hands.forEach(hand => {
        const { side } = hand.userData
        const raise = side === 1 && waving ? 1 : mood === 'happy' || mood === 'surprised' || mood === 'love' ? 0.45 : 0
        hand.position.x = damp(hand.position.x || side * 1.15, side * (1.15 + raise * 0.4), 6, dt)
        hand.position.y = damp(hand.position.y || -1.4, -1.4 + raise * 0.9 + Math.sin(time * 2 + side) * 0.07 * motion, 6, dt)
        hand.position.z = 0.25
        const wave = side === 1 && waving ? Math.sin(time * 11) * 0.45 * motion : 0
        hand.rotation.z = damp(hand.rotation.z, -side * raise * 0.45 + wave, 14, dt)
      })
      robot.rings.forEach((ring, index) => {
        const phase = (time * 0.8 + index / 3) % 1
        ring.position.y = -2 - phase * 0.55
        ring.scale.setScalar(1 - phase * 0.5)
        ring.material.opacity = Math.sin(phase * Math.PI) * 0.7
        ring.material.color.copy(color)
      })

      /* parallax */
      stars.rotation.z = time * 0.008 * motion
      stars.position.x = damp(stars.position.x, -gaze.x * 0.35, 2, dt)
      stars.position.y = damp(stars.position.y, -gaze.y * 0.25, 2, dt)

      renderer.render(scene, camera)
    })

    return () => {
      renderer.setAnimationLoop(null)
      observer.disconnect()
      window.removeEventListener('pointermove', updatePointer)
      window.removeEventListener('pointerdown', poke)
      scene.traverse(object => {
        object.geometry?.dispose()
        object.material?.dispose()
      })
      room.dispose()
      environment.dispose()
      pmrem.dispose()
      faceTexture.dispose()
      glowMap.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  return <div className="links-robot-background" ref={mountRef} aria-hidden="true" />
}
