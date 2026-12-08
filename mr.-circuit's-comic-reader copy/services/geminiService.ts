import { GoogleGenAI, Modality } from "@google/genai";

// Ensure environment variable is set
const API_KEY = process.env.API_KEY || '';

// Singleton instance helper
let genAIInstance: GoogleGenAI | null = null;
let audioContext: AudioContext | null = null;
let currentSource: AudioBufferSourceNode | null = null;
let currentUtterance: SpeechSynthesisUtterance | null = null;

const getGenAI = () => {
  if (!genAIInstance) {
    if (!API_KEY) {
      console.warn("Gemini API Key is missing. TTS features will be disabled.");
      return null;
    }
    genAIInstance = new GoogleGenAI({ apiKey: API_KEY });
  }
  return genAIInstance;
};

// --- Audio Context Helper ---

function getOrCreateAudioContext(): AudioContext {
  if (!audioContext) {
    // FIX: Do not force sampleRate on the Context. Let the browser/OS choose (usually 44.1k or 48k).
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  return audioContext;
}

// --- PCM Decoding Helpers (Required for Gemini TTS) ---

function decodeBase64(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodePCMData(
  data: Uint8Array,
  ctx: AudioContext,
  sourceSampleRate: number = 24000,
  numChannels: number = 1
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  
  // Create a buffer with the SOURCE sample rate (24000). 
  // The AudioContext (running at 44.1k/48k) will automatically resample this during playback.
  const buffer = ctx.createBuffer(numChannels, frameCount, sourceSampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      // Convert Int16 (-32768 to 32767) to Float32 (-1.0 to 1.0)
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

// --- Public API ---

/**
 * Synthesizes a procedural "paper flip" sound effect using Web Audio API.
 * Uses filtered white noise to simulate friction.
 */
export const playFlipSound = () => {
  try {
    const ctx = getOrCreateAudioContext();
    // Resume if suspended (browser policy requires user gesture to start audio)
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const t = ctx.currentTime;
    const duration = 0.25;

    // 1. Create White Noise
    // A short burst of random noise simulates the broadband sound of paper sliding.
    const bufferSize = ctx.sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.5; // Scale down amplitude
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    // 2. Filter the Noise (Lowpass)
    // Paper sounds are mostly low-mid frequency. We sweep the filter down to simulate the motion.
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, t); // Start brighter
    filter.frequency.exponentialRampToValueAtTime(150, t + duration); // End muffled

    // 3. Envelope (ADR)
    // Fade in quickly, then fade out to silence.
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.4, t + 0.03); // Attack
    gain.gain.exponentialRampToValueAtTime(0.01, t + duration); // Decay

    // Connect the graph: Noise -> Filter -> Gain -> Out
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    noise.start(t);
  } catch (e) {
    console.warn("Could not play flip sound:", e);
  }
};

export const stopAudio = () => {
  // Stop browser speech
  if (currentUtterance) {
    try {
      speechSynthesis.cancel();
    } catch (e) {
      // ignore
    }
    currentUtterance = null;
  }

  if (currentSource) {
    try {
      currentSource.stop();
    } catch (e) {
      // Ignore errors if already stopped
    }
    currentSource.disconnect();
    currentSource = null;
  }
};

export const playGeneratedSpeech = async (text: string, onEnded: () => void): Promise<boolean> => {
  const ai = getGenAI();

  // Stop any previous audio
  stopAudio();

  // Browser speech fallback helper
  const tryBrowserSpeech = () => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return false;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    utter.rate = 1;
    utter.pitch = 1;
    utter.onend = () => {
      currentUtterance = null;
      onEnded();
    };
    try {
      speechSynthesis.cancel();
      speechSynthesis.speak(utter);
      currentUtterance = utter;
      return true;
    } catch (e) {
      console.error("Speech synthesis failed:", e);
      return false;
    }
  };

  // If no API, go straight to browser speech
  if (!ai) {
    return tryBrowserSpeech();
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    
    if (!base64Audio) {
      console.error("No audio data received from Gemini. Falling back to browser speech.");
      return tryBrowserSpeech();
    }

    // Initialize AudioContext if needed (must be after user interaction)
    const ctx = getOrCreateAudioContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    // Decode PCM
    const pcmBytes = decodeBase64(base64Audio);
    // Pass 24000 as the source rate explicitly
    const audioBuffer = await decodePCMData(pcmBytes, ctx, 24000);

    // Play
    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);
    
    source.onended = () => {
      currentSource = null;
      onEnded();
    };

    currentSource = source;
    source.start();
    
    return true;

  } catch (error) {
    console.error("Error generating or playing speech:", error);
    return tryBrowserSpeech();
  }
};
