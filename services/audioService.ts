
/**
 * Helper to encode Uint8Array to base64 string.
 * Required for Gemini Live API audio streaming.
 */
export function encode(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Helper to decode base64 string to Uint8Array.
 * Required for Gemini Live API audio streaming.
 */
export function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

/**
 * Decodes raw PCM data into an AudioBuffer.
 * Gemini Live/TTS returns 16-bit PCM.
 */
export async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

let globalAudioContext: AudioContext | null = null;

/**
 * Ensures a shared AudioContext is created and resumed.
 */
export async function resumeAudio(sampleRate: number = 24000): Promise<AudioContext> {
  if (!globalAudioContext || globalAudioContext.sampleRate !== sampleRate) {
    globalAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ 
      sampleRate 
    });
  }

  if (globalAudioContext.state === 'suspended') {
    await globalAudioContext.resume();
  }
  return globalAudioContext;
}

/**
 * Plays the provided base64 PCM audio data (standard TTS usage).
 */
export async function playPcmAudio(base64Pcm: string): Promise<void> {
  try {
    const ctx = await resumeAudio(24000);
    const pcmBytes = decode(base64Pcm);
    const audioBuffer = await decodeAudioData(pcmBytes, ctx, 24000, 1);
    
    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);
    source.start(0);
    
    return new Promise((resolve) => {
      source.onended = () => resolve();
    });
  } catch (error) {
    console.error("Audio Playback Error:", error);
  }
}
