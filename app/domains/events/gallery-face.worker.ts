import { detectAllFaces, env, nets, SsdMobilenetv1Options, tf, euclideanDistance } from '@vladmandic/face-api'
import type { Environment } from '@vladmandic/face-api'
import detector from '@vladmandic/face-api/model/ssd_mobilenetv1_model.bin?url'
import detectorWeights from '@vladmandic/face-api/model/ssd_mobilenetv1_model-weights_manifest.json'
import landmarks from '@vladmandic/face-api/model/face_landmark_68_model.bin?url'
import landmarkWeights from '@vladmandic/face-api/model/face_landmark_68_model-weights_manifest.json'
import recognition from '@vladmandic/face-api/model/face_recognition_model.bin?url'
import recognitionWeights from '@vladmandic/face-api/model/face_recognition_model-weights_manifest.json'
import wasm from '@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm.wasm?url'
import simd from '@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm-simd.wasm?url'
import threaded from '@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm-threaded-simd.wasm?url'

export type FaceCheck = { image: Blob, reference?: Float32Array }
export type FaceReply = Float32Array | boolean | 'no-face' | 'many-faces' | 'unreadable' | 'failed'

// The bundled TensorFlow runtime exposes these methods but omits them from its declarations.
const runtime = tf as typeof tf & {
  setWasmPaths: (paths: Record<string, string>) => void
  setBackend: (name: string) => Promise<boolean>
}

async function weights(url: string, manifest: { weights: unknown[] }[]) {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Model unavailable')
  return tf.io.decodeWeights(await response.arrayBuffer(), manifest[0]!.weights as Parameters<typeof tf.io.decodeWeights>[1])
}

async function start() {
  // Face API checks these constructors even for tensor inputs. A worker has no HTML elements.
  env.setEnv({ Image: ImageBitmap, Canvas: OffscreenCanvas, Video: ImageBitmap } as unknown as Environment)
  runtime.setWasmPaths({
    'tfjs-backend-wasm.wasm': wasm,
    'tfjs-backend-wasm-simd.wasm': simd,
    'tfjs-backend-wasm-threaded-simd.wasm': threaded
  })
  if (!await runtime.setBackend('wasm')) throw new Error('Face matching unavailable')
  await Promise.all([
    weights(detector, detectorWeights).then(map => nets.ssdMobilenetv1.loadFromWeightMap(map)),
    weights(landmarks, landmarkWeights).then(map => nets.faceLandmark68Net.loadFromWeightMap(map)),
    weights(recognition, recognitionWeights).then(map => nets.faceRecognitionNet.loadFromWeightMap(map))
  ])
}

async function compare({ image, reference }: FaceCheck): Promise<FaceReply> {
  const bitmap = await createImageBitmap(image).catch(() => null)
  if (!bitmap) return 'unreadable'
  if (Math.min(bitmap.width, bitmap.height) < 24) {
    bitmap.close()
    return 'no-face'
  }
  const scale = Math.min(1, 720 / Math.max(bitmap.width, bitmap.height))
  const canvas = new OffscreenCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')!
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const pixels = tf.browser.fromPixels(context.getImageData(0, 0, canvas.width, canvas.height))
  try {
    const faces = await detectAllFaces(pixels, new SsdMobilenetv1Options())
      .withFaceLandmarks()
      .withFaceDescriptors()
    // Only the single face from a confirmed selfie can leave the worker as a descriptor.
    if (reference) return faces.some(face => euclideanDistance(face.descriptor, reference) < 0.5)
    if (!faces.length) return 'no-face'
    return faces.length === 1 ? faces[0]!.descriptor : 'many-faces'
  } finally {
    pixels.dispose()
  }
}

let ready: Promise<void> | undefined
self.onmessage = async ({ data }: MessageEvent<FaceCheck>) => {
  try {
    ready ??= start()
    await ready
    self.postMessage(await compare(data))
  } catch {
    self.postMessage('failed')
  }
}
