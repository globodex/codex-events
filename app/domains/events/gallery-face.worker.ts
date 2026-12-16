import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm'
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import detector from '../../assets/models/face_detection_yunet_2026may.onnx?url'
import recognizer from '../../assets/models/face_recognition_sface_2021dec_int8.onnx?url'

export type FaceCheck = { image: Blob, reference?: Float32Array }
export type FaceReply = Float32Array | boolean | 'no-face' | 'many-faces' | 'unreadable' | 'failed'

type Face = { score: number, x: number, y: number, width: number, height: number, landmarks: number[] }

env.wasm.wasmPaths = { wasm: new URL(wasm, self.location.href).href }
env.wasm.numThreads = 1

function loadModels() {
  const options: InferenceSession.SessionOptions = { executionProviders: ['wasm'], logSeverityLevel: 3 }
  return Promise.all([InferenceSession.create(detector, options), InferenceSession.create(recognizer, options)])
}

// Both models take one plane per channel. YuNet expects BGR and SFace expects RGB.
function pixels(canvas: OffscreenCanvas, order: 'bgr' | 'rgb') {
  const { width, height } = canvas
  const rgba = canvas.getContext('2d')!.getImageData(0, 0, width, height).data
  const size = width * height
  const data = new Float32Array(size * 3)
  for (let i = 0; i < size; i++) {
    data[i] = rgba[4 * i + (order === 'bgr' ? 2 : 0)]!
    data[i + size] = rgba[4 * i + 1]!
    data[i + 2 * size] = rgba[4 * i + (order === 'bgr' ? 0 : 2)]!
  }
  return new Tensor('float32', data, [1, 3, height, width])
}

// YuNet often reports the same face at several scales. Keep the highest score per overlapping box.
function overlaps(a: Face, b: Face) {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  const intersection = Math.max(0, width) * Math.max(0, height)
  return intersection > 0.3 * (a.width * a.height + b.width * b.height - intersection)
}

async function detect(session: InferenceSession, canvas: OffscreenCanvas) {
  const output = await session.run({ input: pixels(canvas, 'bgr') })
  const candidates: Face[] = []
  // YuNet gives box and landmark offsets relative to each cell of three grids.
  for (const stride of [8, 16, 32]) {
    const columns = canvas.width / stride
    const classes = output[`cls_${stride}`]!.data as Float32Array
    const objects = output[`obj_${stride}`]!.data as Float32Array
    const boxes = output[`bbox_${stride}`]!.data as Float32Array
    const points = output[`kps_${stride}`]!.data as Float32Array

    for (let i = 0; i < classes.length; i++) {
      const score = Math.sqrt(classes[i]! * Math.max(0, Math.min(1, objects[i]!)))
      if (score < 0.75) continue

      const column = i % columns
      const row = Math.floor(i / columns)
      const width = Math.exp(boxes[i * 4 + 2]!) * stride
      const height = Math.exp(boxes[i * 4 + 3]!) * stride
      const x = (column + boxes[i * 4]!) * stride - width / 2
      const y = (row + boxes[i * 4 + 1]!) * stride - height / 2
      const landmarks = Array.from(points.subarray(i * 10, i * 10 + 10),
        (offset, j) => (offset + (j % 2 ? row : column)) * stride)
      candidates.push({ score, x, y, width, height, landmarks })
    }
  }

  const faces: Face[] = []
  for (const face of candidates.sort((a, b) => b.score - a.score)) {
    if (!faces.some(other => overlaps(face, other))) faces.push(face)
  }
  return faces
}

// OpenCV FaceRecognizerSF places the eyes, nose and mouth corners at these positions in a 112px crop.
const target = [38.2946, 51.6963, 73.5318, 51.5014, 56.0252, 71.7366, 41.5493, 92.3655, 70.7299, 92.2041]

function align(photo: OffscreenCanvas, points: number[]) {
  let cx = 0
  let cy = 0
  for (let i = 0; i < 10; i += 2) {
    cx += points[i]! / 5
    cy += points[i + 1]! / 5
  }

  // Fit a uniform scale and rotation about the two landmark centers without stretching the face.
  const targetX = 56.0262
  const targetY = 71.9008
  let dot = 0
  let cross = 0
  let sum = 0
  for (let i = 0; i < 10; i += 2) {
    const x = points[i]! - cx
    const y = points[i + 1]! - cy
    const tx = target[i]! - targetX
    const ty = target[i + 1]! - targetY
    dot += x * tx + y * ty
    cross += x * ty - y * tx
    sum += x * x + y * y
  }

  const a = dot / sum
  const b = cross / sum
  const crop = new OffscreenCanvas(112, 112)
  const context = crop.getContext('2d')!
  context.setTransform(a, b, -b, a, targetX - a * cx + b * cy, targetY - b * cx - a * cy)
  context.drawImage(photo, 0, 0)
  return pixels(crop, 'rgb')
}

let models: ReturnType<typeof loadModels> | undefined

async function compare({ image, reference }: FaceCheck): Promise<FaceReply> {
  const bitmap = await createImageBitmap(image).catch(() => null)
  if (!bitmap) return 'unreadable'
  if (Math.min(bitmap.width, bitmap.height) < 24) {
    bitmap.close()
    return 'no-face'
  }

  // Preserve the aspect ratio and pad the two edges to YuNet’s largest grid stride.
  const scale = Math.min(1, 720 / Math.max(bitmap.width, bitmap.height))
  const width = bitmap.width * scale
  const height = bitmap.height * scale
  const canvas = new OffscreenCanvas(Math.ceil(width / 32) * 32, Math.ceil(height / 32) * 32)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  models ??= loadModels()
  const [yuNet, sFace] = await models
  const faces = await detect(yuNet, canvas)
  if (!faces.length) return 'no-face'
  if (!reference && faces.length > 1) return 'many-faces'

  for (const face of faces) {
    const output = await sFace.run({ data: align(canvas, face.landmarks) })
    const feature = output.fc1!.data as Float32Array
    const length = Math.hypot(...feature)
    const normalized = feature.map(value => value / length)
    // Only the confirmed selfie leaves the worker as a vector. Gallery photos return a yes or no.
    if (!reference) return normalized
    const similarity = normalized.reduce((sum, value, i) => sum + value * reference[i]!, 0)
    if (similarity >= 0.363) return true
  }
  return false
}

self.onmessage = async ({ data }: MessageEvent<FaceCheck>) => {
  try {
    self.postMessage(await compare(data))
  } catch {
    self.postMessage('failed')
  }
}
