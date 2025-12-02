import { describe, it, expect, vi } from 'vitest';
import { convertToWav } from '../../utils/audioConverter';

function makeAudioBuffer(ctx: any, channels = 1, length = 10, sampleRate = 8000) {
  const buffer = ctx.createBuffer(channels, length, sampleRate);
  for (let c = 0; c < channels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < length; i++) {
      data[i] = i % 2 === 0 ? 0.5 : -0.5; // simple waveform
    }
  }
  return buffer;
}

describe('audioConverter.convertToWav', () => {
  it('converts a blob using mocked AudioContext decodeAudioData', async () => {
    const audioContext = {
      createBuffer: (channels: number, length: number, sampleRate: number) => ({
        numberOfChannels: channels,
        length,
        sampleRate,
        getChannelData: (c: number) => {
          const arr = new Float32Array(length);
          for (let i = 0; i < length; i++) arr[i] = i % 2 === 0 ? 0.25 : -0.25;
          return arr;
        },
      }),
      decodeAudioData: vi.fn().mockImplementation((ab: ArrayBuffer, success: (b: AudioBuffer)=>void) => {
        success(makeAudioBuffer(audioContext));
      }),
      close: vi.fn().mockResolvedValue(undefined),
    } as any;
    (window as any).AudioContext = vi.fn(() => audioContext);

    // Prepare test blob with arrayBuffer support (Blob in jsdom should have it; fallback stub if needed)
    const testBlob = new Blob([new Uint8Array([1,2,3,4])], { type: 'audio/webm' });
    if (!(testBlob as any).arrayBuffer) {
      (testBlob as any).arrayBuffer = () => Promise.resolve(new ArrayBuffer(4));
    }
    const wav = await convertToWav(testBlob) as any;
    expect(wav.type).toBe('audio/wav');
    const size = wav.size;
    // Header + at least some sample bytes
    expect(size).toBeGreaterThan(44);
  });

  it('throws when AudioContext unsupported', async () => {
    delete (window as any).AudioContext;
    delete (window as any).webkitAudioContext;
    await expect(convertToWav(new Blob())).rejects.toThrow(/Web Audio API not supported/);
  });
});
