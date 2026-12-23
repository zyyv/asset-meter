import type { ImageFormat } from './image'
import { fork } from 'node:child_process'
import { url as inspectorUrl } from 'node:inspector'
import { join } from 'node:path'
import { Worker } from 'node:worker_threads'

export interface CompressionJob { result: Promise<Uint8Array>, cancel: () => void }

export function startCompression(distDirectory: string, bytes: Uint8Array, format: ImageFormat, quality: number, outputFormat: ImageFormat = format): CompressionJob {
  const entry = join(distDirectory, 'compression-worker.mjs')
  const request = {
    bytes,
    format,
    outputFormat,
    quality,
    wasmDirectory: join(distDirectory, 'codecs'),
  }
  // An attached JS debugger can suspend worker threads and deoptimize WASM.
  // Run codecs outside the debug session while keeping the extension debuggable.
  const debug = Boolean(inspectorUrl() || process.env.ASSET_METER_DEBUG)
  const worker = debug
    ? isolatedEncoder(entry, request)
    : new Worker(entry, { workerData: request })
  let cancel = () => {}
  const result = new Promise<Uint8Array>((resolve, reject) => {
    let settled = false
    let timeout: ReturnType<typeof setTimeout> | undefined
    const finish = (error?: Error, output?: Uint8Array) => {
      if (settled) { return }
      settled = true
      if (timeout) { clearTimeout(timeout) }
      // Keep the pool slot until the worker has actually released its resources.
      void stopEncoder(worker).then(() => {
        if (error) { reject(error) }
        else if (output) { resolve(output) }
      }, reject)
    }
    timeout = setTimeout(() => finish(new Error('Compression exceeded 120 seconds. Try a smaller image.')), 120_000)
    cancel = () => finish(new Error('Compression cancelled.'))
    worker.once('message', (message: { bytes?: Uint8Array, error?: string }) => {
      if (message.error || !message.bytes?.length) { finish(new Error(message.error ?? 'The encoder returned an empty image.')) }
      else { finish(undefined, message.bytes) }
    })
    worker.once('error', error => finish(error instanceof Error
      ? error
      : new Error(String(error))))
    worker.once('exit', code => finish(new Error(`Image compression worker exited before returning an image (code ${code}).`)))
  })
  return {
    result,
    cancel: () => cancel(),
  }
}

function isolatedEncoder(entry: string, request: object) {
  const env: NodeJS.ProcessEnv = { ...process.env, ELECTRON_RUN_AS_NODE: '1' }
  delete env.NODE_OPTIONS
  delete env.VSCODE_INSPECTOR_OPTIONS
  const child = fork(entry, [], { env, execArgv: [], serialization: 'advanced' })
  child.send(request)
  return child
}

async function stopEncoder(worker: Worker | ReturnType<typeof fork>): Promise<void> {
  if (worker instanceof Worker) {
    await worker.terminate()
    return
  }
  if (!worker.pid || worker.exitCode !== null || worker.signalCode !== null) { return }
  await new Promise<void>((resolve) => {
    worker.once('exit', () => resolve())
    worker.kill()
  })
}
