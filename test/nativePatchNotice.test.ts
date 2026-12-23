import { beforeEach, expect, it, vi } from 'vitest'
import { offerNativePatch } from '../src/nativePatchNotice'

const { notify, execute } = vi.hoisted(() => ({
  notify: vi.fn(),
  execute: vi.fn(),
}))
vi.mock('vscode', () => ({
  window: { showInformationMessage: notify },
  commands: { executeCommand: execute },
}))

const values = new Map<string, unknown>()
const state = {
  keys: () => [
    ...values.keys(),
  ],
  get: vi.fn((key: string) => values.get(key)),
  update: async (key: string, value: unknown) => { values.set(key, value) },
}

beforeEach(() => {
  vi.clearAllMocks()
  values.clear()
})

it('offers one-click installation only once and keeps upgrades separate', async () => {
  notify.mockResolvedValueOnce('Install Patch').mockResolvedValueOnce('Update Patch')
  await offerNativePatch(state, false)
  await offerNativePatch(state, false)
  await offerNativePatch(state, true)
  expect(notify).toHaveBeenCalledTimes(2)
  expect(notify).toHaveBeenCalledWith(expect.stringContaining('integrity warning'), 'Install Patch', 'Remind Me Next Time')
  expect(execute).toHaveBeenCalledTimes(2)
  expect(execute).toHaveBeenCalledWith('assetMeter.installNativePatch')
})

it('offers again after a reminder but stops after dismissal without installing', async () => {
  notify.mockResolvedValueOnce('Remind Me Next Time').mockResolvedValueOnce(undefined)
  await offerNativePatch(state, false)
  await offerNativePatch(state, false)
  await offerNativePatch(state, false)
  expect(notify).toHaveBeenCalledTimes(2)
  expect(execute).not.toHaveBeenCalled()
})
