import { describe, it, expect } from 'vitest'
import { convertToWav } from '../../utils/audioConverter'

describe('audioConverter edge cases', () => {
  it('throws when input blob is empty', async () => {
    const emptyBlob = new Blob([], { type: 'audio/webm' })
    await expect(convertToWav(emptyBlob)).rejects.toThrow()
  })
})
