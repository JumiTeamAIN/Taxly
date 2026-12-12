import { encode, decode, decodeAudioData } from './audioService';

export interface LiveSessionCallbacks {
  onMessage?: (text: string, role: 'user' | 'assistant') => void;
  onInterrupted?: () => void;
  onError?: (err: any) => void;
  onClose?: () => void;
  onUserSpeak?: (text: string) => void;
  onInsight?: (insight: string) => void;
}

const FRAME_RATE = 1.0;
const JPEG_QUALITY = 0.5;

class LiveVoiceManager {
  private ws: WebSocket | null = null;
  private isSessionReady = false;
  private inputAudioContext: AudioContext | null = null;
  private outputAudioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private nextStartTime = 0;
  private activeSources: Set<AudioBufferSourceNode> = new Set();
  private stream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private isConnecting = false;
  private visionInterval: number | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private currentOutputTranscription = '';
  private callbacks: LiveSessionCallbacks = {};

  async start(systemInstruction: string, callbacks: LiveSessionCallbacks, videoElement?: HTMLVideoElement) {
    if (this.ws || this.isConnecting) return;
    this.isConnecting = true;
    this.callbacks = callbacks;

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: videoElement ? { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } } : false,
      });

      if (videoElement) {
        videoElement.srcObject = this.stream;
        this.canvas = document.createElement('canvas');
      }

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.inputAudioContext = new AudioCtx({ sampleRate: 16000 });
      this.outputAudioContext = new AudioCtx({ sampleRate: 24000 });

      this.analyser = this.outputAudioContext.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.connect(this.outputAudioContext.destination);

      const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${wsProtocol}//${window.location.host}/api/live`;
      const socket = new WebSocket(wsUrl);
      this.ws = socket;

      await new Promise<void>((resolve, reject) => {
        let settled = false;

        socket.onopen = () => {
          socket.send(
            JSON.stringify({
              type: 'start',
              systemInstruction,
            })
          );
        };

        socket.onmessage = async (event) => {
          let msg: { type?: string; data?: string; text?: string; message?: string };
          try {
            msg = JSON.parse(event.data);
          } catch {
            return;
          }

          if (msg.type === 'ready') {
            this.isSessionReady = true;
            this.isConnecting = false;
            console.log('Taxly Live Connected');

            if (this.inputAudioContext && this.stream) {
              const source = this.inputAudioContext.createMediaStreamSource(this.stream);
              this.processor = this.inputAudioContext.createScriptProcessor(4096, 1, 1);

              this.processor.onaudioprocess = (e) => {
                if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.isSessionReady) return;
                const inputData = e.inputBuffer.getChannelData(0);
                const pcmBlob = this.createPcmBlob(inputData);
                this.ws.send(JSON.stringify({ type: 'audio', data: pcmBlob.data }));
              };

              source.connect(this.processor);
              this.processor.connect(this.inputAudioContext.destination);
            }

            if (videoElement && this.canvas) {
              this.visionInterval = window.setInterval(() => this.captureAndSendFrame(videoElement), 1000 / FRAME_RATE);
            }

            if (!settled) {
              settled = true;
              resolve();
            }
            return;
          }

          if (msg.type === 'audio' && msg.data) {
            await this.playChunk(msg.data);
          } else if (msg.type === 'insight' && msg.text) {
            this.callbacks.onInsight?.(msg.text);
          } else if (msg.type === 'outputTranscription' && msg.text) {
            this.currentOutputTranscription += msg.text;
            this.callbacks.onUserSpeak?.(this.currentOutputTranscription);
          } else if (msg.type === 'inputTranscription' && msg.text) {
            this.callbacks.onUserSpeak?.(msg.text);
          } else if (msg.type === 'interrupted') {
            this.stopAllAudio();
            this.currentOutputTranscription = '';
            this.callbacks.onInterrupted?.();
          } else if (msg.type === 'turnComplete') {
            if (this.currentOutputTranscription) {
              this.callbacks.onMessage?.(this.currentOutputTranscription, 'assistant');
              this.currentOutputTranscription = '';
            }
          } else if (msg.type === 'error') {
            const err = new Error(msg.message || 'Live session error');
            this.callbacks.onError?.(err);
            if (!settled) {
              settled = true;
              reject(err);
            }
          }
        };

        socket.onerror = (e) => {
          console.error('Live WebSocket error', e);
          const err = new Error('Live connection error.');
          this.callbacks.onError?.(err);
          if (!settled) {
            settled = true;
            reject(err);
          }
        };

        socket.onclose = () => {
          const wasReady = this.isSessionReady;
          this.cleanup();
          if (!settled) {
            settled = true;
            reject(new Error('Live session closed before becoming ready.'));
          } else if (wasReady) {
            this.callbacks.onClose?.();
          }
        };
      });
    } catch (error) {
      this.isConnecting = false;
      this.cleanup();
      throw error;
    }
  }

  public getAnalyser() {
    return this.analyser;
  }

  private captureAndSendFrame(video: HTMLVideoElement) {
    if (!this.canvas || !this.ws || this.ws.readyState !== WebSocket.OPEN || !this.isSessionReady || video.readyState < 2) {
      return;
    }
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    this.canvas.width = video.videoWidth;
    this.canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);
    const base64Data = this.canvas.toDataURL('image/jpeg', JPEG_QUALITY).split(',')[1];
    if (base64Data) {
      this.ws.send(JSON.stringify({ type: 'video', data: base64Data }));
    }
  }

  private createPcmBlob(data: Float32Array) {
    const int16 = new Int16Array(data.length);
    const GAIN_BOOST = 4.0;
    for (let i = 0; i < data.length; i++) {
      let val = data[i] * GAIN_BOOST;
      if (val > 1) val = 1;
      if (val < -1) val = -1;

      int16[i] = val * 32768;
    }
    return { data: encode(new Uint8Array(int16.buffer)), mimeType: 'audio/pcm;rate=16000' };
  }

  private async playChunk(base64: string) {
    if (!this.outputAudioContext || !this.analyser) return;
    this.nextStartTime = Math.max(this.nextStartTime, this.outputAudioContext.currentTime);
    const buffer = await decodeAudioData(decode(base64), this.outputAudioContext, 24000, 1);
    const source = this.outputAudioContext.createBufferSource();
    source.buffer = buffer;
    source.connect(this.analyser);
    source.onended = () => this.activeSources.delete(source);
    source.start(this.nextStartTime);
    this.nextStartTime += buffer.duration;
    this.activeSources.add(source);
  }

  private stopAllAudio() {
    this.activeSources.forEach((s) => {
      try {
        s.stop();
      } catch {
        // ignore
      }
    });
    this.activeSources.clear();
    this.nextStartTime = 0;
  }

  private cleanup() {
    this.isSessionReady = false;
    this.isConnecting = false;
    if (this.visionInterval) clearInterval(this.visionInterval);
    this.visionInterval = null;
    this.stopAllAudio();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.processor?.disconnect();
    this.inputAudioContext?.close();
    this.outputAudioContext?.close();
    this.ws = null;
    this.stream = null;
    this.processor = null;
    this.inputAudioContext = null;
    this.outputAudioContext = null;
    this.analyser = null;
    this.canvas = null;
    this.currentOutputTranscription = '';
  }

  stop() {
    const socket = this.ws;
    if (socket) {
      try {
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: 'stop' }));
        }
        socket.close();
      } catch (e) {
        console.warn('Error closing live WebSocket:', e);
      }
    }
    this.cleanup();
  }
}

export const liveVoice = new LiveVoiceManager();