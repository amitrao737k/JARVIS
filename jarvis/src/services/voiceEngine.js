// [JARVIS-V2-COCKPIT]: Dual-mode Neural Voice Engine — Microsoft Edge TTS (/api/tts) + Sentence-Streaming Queue + AnalyserNode amplitude + <10ms STOP kill-switch
// [JARVIS-V2-FINAL]: Locks default voice to Hindi Male (hi-IN-MadhurNeural, rate '+2%', pitch '-4Hz') while keeping textLang defaulting to 'en' + 1150ms auto-silence detection
// [JARVIS-V2-MEMORY-EDGE]: Adds 300ms audio-session cooldown + watchdog, noise/confidence filter, 70% speaker echo guard, remote-safe API URL & browser feature-detection
import { apiUrl } from './apiClient';

const VOICE_LANG_STORAGE_KEY = 'jarvis_voice_lang_v2';
const TEXT_LANG_STORAGE_KEY = 'jarvis_text_lang_v2';

export const GREETINGS = {
  hi: 'नमस्ते, जार्विस ऑनलाइन है। बताइए, आज हम क्या बनाएं या किस काम में मदद करूँ?',
  en: "JARVIS online and ready. Tell me what you'd like to build or control.",
};

function readInitialVoiceLang() {
  if (typeof window === 'undefined') return 'hi';
  const stored = window.localStorage.getItem(VOICE_LANG_STORAGE_KEY);
  return stored === 'en' ? 'en' : 'hi';
}

function readInitialTextLang() {
  if (typeof window === 'undefined') return 'en';
  const stored = window.localStorage.getItem(TEXT_LANG_STORAGE_KEY);
  return stored === 'hi' ? 'hi' : 'en';
}

function splitCompletedSentences(buffer) {
  const sentences = [];
  let remaining = buffer;
  const boundaryRegex = /^([\s\S]*?(?:[।!?]+(?=\s|$)|(?<!\d)\.(?=\s|$)|\n+))/;

  while (remaining) {
    const match = remaining.match(boundaryRegex);
    if (!match) break;
    const chunk = match[1].trim();
    remaining = remaining.slice(match[1].length);
    if (chunk) sentences.push(chunk);
  }

  return { sentences, remaining };
}

function normalizeWords(text = '') {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

// [JARVIS-V2-MEMORY-EDGE]: Noise & confidence filter eliminating fan/keyboard clicks & filler fragments
export function shouldDiscardTranscript(transcript = '', avgConfidence = 1) {
  const trimmed = String(transcript || '').trim();
  if (!trimmed) return true;
  if (trimmed.length < 2 && trimmed.toLowerCase() !== 'hi') return true;
  if (/^(?:uh+|um+|hmm+|h+m+|ah+|er+|mm+|oh+|aah+)$/i.test(trimmed)) return true;
  if (typeof avgConfidence === 'number' && avgConfidence > 0 && avgConfidence < 0.45) return true;
  return false;
}

// [JARVIS-V2-MEMORY-EDGE]: Speaker Echo Guard discarding recognized speech overlapping >70% with JARVIS's last spoken sentence
export function isSpeakerEcho(recognizedText = '', lastSpokenText = '') {
  if (!recognizedText || !lastSpokenText) return false;
  const recWords = normalizeWords(recognizedText);
  const spokenWords = new Set(normalizeWords(lastSpokenText));
  if (recWords.length < 3 || spokenWords.size === 0) return false;

  let matches = 0;
  for (const w of recWords) {
    if (spokenWords.has(w)) matches += 1;
  }
  return matches / recWords.length > 0.7;
}

class VoiceEngine {
  constructor() {
    this.voiceLang = readInitialVoiceLang();
    this.textLang = readInitialTextLang();
    this.muted = false;
    this.isListening = false;
    this.isSpeaking = false;

    this.speechSessionId = 0;
    this.sentenceBuffer = '';
    this.pendingJobs = [];
    this.isDrainingQueue = false;
    this.activeTtsControllers = new Set();
    this.activeSseAbort = null;
    this.neuralTtsCooldownUntil = 0;
    this.silenceTimer = null;
    this.cooldownTimer = null;
    this.watchdogRetried = false;
    this.lastSpeechEndedAt = 0;
    this.lastSpokenSentence = '';

    this.audioContext = null;
    this.analyser = null;
    this.freqData = null;
    this.activeBufferSource = null;
    this.activeHtmlAudio = null;
    this.amplitudeRaf = null;

    this.recognition = null;
    this.cachedVoices = [];

    this.onAudioLevel = null;
    this.onSentenceStart = null;
    this.onSpeakingStart = null;
    this.onQueueComplete = null;
    this.onCancel = null;

    this.initVoices();
    this.initRecognition();
  }

  isSpeechRecognitionSupported() {
    if (typeof window === 'undefined') return false;
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  getVoiceLang() {
    return this.voiceLang;
  }

  setVoiceLang(lang) {
    this.voiceLang = lang === 'en' ? 'en' : 'hi';
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(VOICE_LANG_STORAGE_KEY, this.voiceLang);
    }
    return this.voiceLang;
  }

  getTextLang() {
    return this.textLang;
  }

  setTextLang(lang) {
    this.textLang = lang === 'hi' ? 'hi' : 'en';
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(TEXT_LANG_STORAGE_KEY, this.textLang);
    }
    return this.textLang;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.muted) {
      this.stopAudioOnly();
    }
    return this.muted;
  }

  registerStreamAbort(controller) {
    this.activeSseAbort = controller;
  }

  setCallbacks({
    onAudioLevel,
    onSentenceStart,
    onSpeakingStart,
    onQueueComplete,
    onCancel,
  } = {}) {
    if (onAudioLevel !== undefined) this.onAudioLevel = onAudioLevel;
    if (onSentenceStart !== undefined) this.onSentenceStart = onSentenceStart;
    if (onSpeakingStart !== undefined) this.onSpeakingStart = onSpeakingStart;
    if (onQueueComplete !== undefined) this.onQueueComplete = onQueueComplete;
    if (onCancel !== undefined) this.onCancel = onCancel;
  }

  initVoices() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    this.cachedVoices = window.speechSynthesis.getVoices();
    window.speechSynthesis.onvoiceschanged = () => {
      this.cachedVoices = window.speechSynthesis.getVoices();
    };
  }

  initRecognition() {
    if (typeof window === 'undefined') return;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = true;
      this.recognition.interimResults = true;
      this.recognition.maxAlternatives = 1;
    }
  }

  ensureAudioPipeline() {
    if (typeof window === 'undefined') return null;
    if (!this.audioContext) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.audioContext = new AudioCtx();
    }
    if (!this.analyser && this.audioContext) {
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.72;
      this.analyser.connect(this.audioContext.destination);
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
    }
    return this.audioContext;
  }

  async unlockAudio() {
    const ctx = this.ensureAudioPipeline();
    if (ctx && ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Ignore resume rejection if triggered outside user gesture
      }
    }
  }

  startAmplitudeLoop(simulated = false) {
    this.stopAmplitudeLoop();
    const startTime = performance.now();

    const tick = () => {
      if (!this.isSpeaking) {
        this.onAudioLevel?.(0);
        return;
      }

      if (!simulated && this.analyser && this.freqData) {
        this.analyser.getByteFrequencyData(this.freqData);
        let sum = 0;
        const sampleCount = Math.min(24, this.freqData.length);
        for (let i = 0; i < sampleCount; i++) {
          sum += this.freqData[i];
        }
        const normalized = Math.min(1, sum / (sampleCount * 145));
        this.onAudioLevel?.(normalized);
      } else {
        const elapsed = (performance.now() - startTime) * 0.008;
        const osc = 0.28 + Math.abs(Math.sin(elapsed) * Math.cos(elapsed * 0.43)) * 0.55;
        this.onAudioLevel?.(Math.min(1, osc));
      }

      this.amplitudeRaf = requestAnimationFrame(tick);
    };

    this.amplitudeRaf = requestAnimationFrame(tick);
  }

  stopAmplitudeLoop() {
    if (this.amplitudeRaf) {
      cancelAnimationFrame(this.amplitudeRaf);
      this.amplitudeRaf = null;
    }
    this.onAudioLevel?.(0);
  }

  clearTimers() {
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    if (this.cooldownTimer) {
      clearTimeout(this.cooldownTimer);
      this.cooldownTimer = null;
    }
  }

  // [JARVIS-V2-MEMORY-EDGE]: Enforces >=300ms post-speech cooldown, noise/confidence filter, speaker echo guard & watchdog
  startListening({ onTranscript, onError, onEnd, lang } = {}) {
    if (!this.recognition) {
      onError?.({
        error: 'not-supported',
        message: 'Voice input unsupported in this browser.',
      });
      return false;
    }

    this.clearTimers();
    if (this.isListening) {
      try {
        this.recognition.abort();
      } catch {
        this.isListening = false;
      }
    }

    const elapsedSinceSpeech = Date.now() - this.lastSpeechEndedAt;
    const requiredCooldown = elapsedSinceSpeech < 300 ? Math.max(300 - elapsedSinceSpeech, 250) : 0;

    const beginCapture = () => {
      if (this.isSpeaking) return;

      const activeLang = lang || this.voiceLang;
      this.recognition.lang = activeLang === 'hi' || activeLang === 'hi-IN' ? 'hi-IN' : 'en-GB';
      this.recognition.continuous = true;
      this.recognition.interimResults = true;

      let finalAccum = '';
      let latestInterim = '';
      let latestConfidence = 1;
      let committed = false;
      const startedAt = Date.now();

      const finalizeCapture = () => {
        if (committed) return;
        committed = true;
        this.clearTimers();
        let combined = `${finalAccum} ${latestInterim}`.replace(/\s+/g, ' ').trim();
        try {
          this.recognition.stop();
        } catch {
          // Ignore stop errors
        }
        this.isListening = false;

        if (
          shouldDiscardTranscript(combined, latestConfidence) ||
          isSpeakerEcho(combined, this.lastSpokenSentence)
        ) {
          combined = '';
        }

        onEnd?.(combined);
      };

      this.recognition.onstart = () => {
        this.isListening = true;
      };

      this.recognition.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const alt = res[0];
          const piece = alt?.transcript || '';
          if (res.isFinal) {
            finalAccum += ` ${piece}`;
            if (typeof alt?.confidence === 'number' && alt.confidence > 0) {
              latestConfidence = alt.confidence;
            }
          } else {
            interim += piece;
          }
        }

        latestInterim = interim.trim();
        const visibleText = `${finalAccum.trim()} ${latestInterim}`.trim();
        if (
          !shouldDiscardTranscript(visibleText, 1) &&
          !isSpeakerEcho(visibleText, this.lastSpokenSentence)
        ) {
          onTranscript?.({ interim: latestInterim, final: finalAccum.trim() });
        }

        if (this.silenceTimer) clearTimeout(this.silenceTimer);
        this.silenceTimer = setTimeout(() => {
          if (`${finalAccum} ${latestInterim}`.trim()) {
            finalizeCapture();
          }
        }, 1150);
      };

      this.recognition.onerror = (event) => {
        this.clearTimers();
        this.isListening = false;
        if (event.error !== 'aborted') {
          onError?.(event);
        }
      };

      // Onend recovery watchdog handles premature mobile Safari / Chrome disconnects after audio playback
      this.recognition.onend = () => {
        const ranMs = Date.now() - startedAt;
        const hasAnyText = Boolean(`${finalAccum} ${latestInterim}`.trim());
        if (!committed && !hasAnyText && ranMs < 350 && !this.watchdogRetried && !this.isSpeaking) {
          this.watchdogRetried = true;
          this.isListening = false;
          this.cooldownTimer = setTimeout(() => {
            try {
              this.recognition.start();
            } catch {
              finalizeCapture();
            }
          }, 300);
          return;
        }
        if (!committed) {
          finalizeCapture();
        }
      };

      try {
        this.watchdogRetried = false;
        this.recognition.start();
      } catch (err) {
        this.clearTimers();
        this.isListening = false;
        onError?.(err);
      }
    };

    if (requiredCooldown > 0) {
      this.cooldownTimer = setTimeout(beginCapture, requiredCooldown);
      return true;
    }

    beginCapture();
    return true;
  }

  stopListening() {
    this.clearTimers();
    if (this.recognition && this.isListening) {
      try {
        this.recognition.abort();
      } catch {
        // Ignore already stopped recognition
      }
    }
    this.isListening = false;
  }

  stopAudioOnly() {
    this.speechSessionId += 1;
    this.sentenceBuffer = '';
    this.pendingJobs = [];
    this.isDrainingQueue = false;

    for (const ctrl of this.activeTtsControllers) {
      try {
        ctrl.abort();
      } catch {
        // Ignore abort errors
      }
    }
    this.activeTtsControllers.clear();

    if (this.activeBufferSource) {
      try {
        this.activeBufferSource.onended = null;
        this.activeBufferSource.stop(0);
        this.activeBufferSource.disconnect();
      } catch {
        // Ignore stopped buffer source
      }
      this.activeBufferSource = null;
    }

    if (this.activeHtmlAudio) {
      try {
        this.activeHtmlAudio.pause();
        this.activeHtmlAudio.src = '';
      } catch {
        // Ignore HTML audio cleanup
      }
      this.activeHtmlAudio = null;
    }

    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

    if (this.isSpeaking) {
      this.lastSpeechEndedAt = Date.now();
    }
    this.isSpeaking = false;
    this.stopAmplitudeLoop();
  }

  // [JARVIS-V2-COCKPIT]: Instant <10ms STOP button halting SSE stream, TTS fetches, Web Audio, speechSynthesis & mic
  stopAll() {
    if (this.activeSseAbort) {
      try {
        this.activeSseAbort.abort();
      } catch {
        // Ignore abort errors
      }
      this.activeSseAbort = null;
    }

    this.stopListening();
    this.stopAudioOnly();
    this.onCancel?.();
  }

  // [JARVIS-V2-FINAL]: Male-only Hindi / British English fallback voices avoiding female presets when male alternatives exist
  selectFallbackVoice(lang) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    let voices = this.cachedVoices;
    if (!voices || voices.length === 0) {
      voices = window.speechSynthesis.getVoices();
      this.cachedVoices = voices;
    }

    const isFemaleName = (name = '') =>
      /lekha|kalpana|swara|heera|priya|kate|samantha|karen|victoria|female|woman/i.test(name);

    if (lang === 'hi') {
      const rules = [
        (v) => v.name.includes('Madhur') && v.name.includes('Natural'),
        (v) => v.name.includes('Hemant'),
        (v) => v.name.includes('Google हिन्दी') && !isFemaleName(v.name),
        (v) => v.lang.toLowerCase().startsWith('hi') && !isFemaleName(v.name),
        (v) => v.lang.toLowerCase().startsWith('hi'),
      ];
      for (const rule of rules) {
        const hit = voices.find(rule);
        if (hit) return hit;
      }
    } else {
      const rules = [
        (v) => v.name.includes('Ryan') && v.name.includes('Natural'),
        (v) => v.name === 'Daniel' || v.name === 'Rishi',
        (v) => v.name.includes('Google UK English Male'),
        (v) => v.lang === 'en-GB' && !isFemaleName(v.name),
        (v) => v.lang === 'en-IN' && !isFemaleName(v.name),
        (v) => v.lang.startsWith('en') && !isFemaleName(v.name),
        (v) => v.lang.startsWith('en'),
      ];
      for (const rule of rules) {
        const hit = voices.find(rule);
        if (hit) return hit;
      }
    }
    return voices[0] || null;
  }

  async fetchNeuralAudioBuffer(text, lang, sessionId) {
    if (Date.now() < this.neuralTtsCooldownUntil) {
      return null;
    }

    const controller = new AbortController();
    this.activeTtsControllers.add(controller);
    const timer = setTimeout(() => controller.abort(), 5000);

    try {
      const res = await fetch(apiUrl('/api/tts'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang, rate: '+2%', pitch: '-4Hz' }),
        signal: controller.signal,
      });

      if (!res.ok) {
        this.neuralTtsCooldownUntil = Date.now() + 60000;
        return null;
      }

      if (sessionId !== this.speechSessionId) {
        return null;
      }

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('audio')) return null;

      const arrayBuf = await res.arrayBuffer();
      if (!arrayBuf || arrayBuf.byteLength === 0 || sessionId !== this.speechSessionId) {
        return null;
      }
      return arrayBuf;
    } catch {
      if (sessionId === this.speechSessionId) {
        this.neuralTtsCooldownUntil = Date.now() + 60000;
      }
      return null;
    } finally {
      clearTimeout(timer);
      this.activeTtsControllers.delete(controller);
    }
  }

  async playArrayBuffer(arrayBuffer, sessionId) {
    if (sessionId !== this.speechSessionId || this.muted) return true;

    const ctx = this.ensureAudioPipeline();
    if (ctx && this.analyser) {
      try {
        if (ctx.state === 'suspended') await ctx.resume();
        const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
        if (sessionId !== this.speechSessionId || this.muted) return true;

        return await new Promise((resolve) => {
          const source = ctx.createBufferSource();
          source.buffer = decoded;
          source.connect(this.analyser);
          this.activeBufferSource = source;

          source.onended = () => {
            this.lastSpeechEndedAt = Date.now();
            if (this.activeBufferSource === source) {
              this.activeBufferSource = null;
            }
            resolve(true);
          };

          this.startAmplitudeLoop(false);
          source.start(0);
        });
      } catch {
        // Fall through to HTML5 Audio element if decodeAudioData rejects
      }
    }

    return await new Promise((resolve) => {
      const blob = new Blob([arrayBuffer], { type: 'audio/mpeg' });
      const blobUrl = URL.createObjectURL(blob);
      const audio = new Audio(blobUrl);
      this.activeHtmlAudio = audio;

      const cleanup = (ok) => {
        this.lastSpeechEndedAt = Date.now();
        URL.revokeObjectURL(blobUrl);
        if (this.activeHtmlAudio === audio) {
          this.activeHtmlAudio = null;
        }
        resolve(ok);
      };

      audio.onended = () => cleanup(true);
      audio.onerror = () => cleanup(false);

      this.startAmplitudeLoop(true);
      audio.play().catch(() => cleanup(false));
    });
  }

  playLocalSpeechSynthesis(text, lang, sessionId) {
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      sessionId !== this.speechSessionId ||
      this.muted
    ) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      const utterance = new SpeechSynthesisUtterance(text);
      const voice = this.selectFallbackVoice(lang);
      if (voice) utterance.voice = voice;
      utterance.lang = voice?.lang || (lang === 'hi' ? 'hi-IN' : 'en-GB');
      utterance.rate = 1.04;
      utterance.pitch = 0.92;

      const finish = () => {
        this.lastSpeechEndedAt = Date.now();
        resolve();
      };
      utterance.onstart = () => this.startAmplitudeLoop(true);
      utterance.onend = finish;
      utterance.onerror = finish;

      window.speechSynthesis.speak(utterance);
    });
  }

  enqueueSentence(sentence, lang = this.voiceLang, emitCaption = true) {
    const cleaned = String(sentence || '').trim();
    if (!cleaned || this.muted) return;

    this.stopListening();

    const sessionId = this.speechSessionId;
    const audioPromise = this.fetchNeuralAudioBuffer(cleaned, lang, sessionId);

    this.pendingJobs.push({
      sentence: cleaned,
      lang,
      sessionId,
      audioPromise,
      emitCaption,
    });

    if (!this.isDrainingQueue) {
      this.drainQueue();
    }
  }

  async drainQueue() {
    if (this.isDrainingQueue) return;
    this.isDrainingQueue = true;

    while (this.pendingJobs.length > 0) {
      const job = this.pendingJobs.shift();
      if (!job || job.sessionId !== this.speechSessionId || this.muted) {
        continue;
      }

      if (!this.isSpeaking) {
        this.isSpeaking = true;
        this.onSpeakingStart?.();
      }
      this.lastSpokenSentence = job.sentence;
      if (job.emitCaption) {
        this.onSentenceStart?.(job.sentence);
      }

      const arrayBuffer = await job.audioPromise;
      if (job.sessionId !== this.speechSessionId || this.muted) {
        break;
      }

      let played = false;
      if (arrayBuffer) {
        played = await this.playArrayBuffer(arrayBuffer, job.sessionId);
      }

      if (!played && job.sessionId === this.speechSessionId && !this.muted) {
        await this.playLocalSpeechSynthesis(job.sentence, job.lang, job.sessionId);
      }
    }

    this.isDrainingQueue = false;
    if (this.pendingJobs.length === 0) {
      const wasSpeaking = this.isSpeaking;
      this.isSpeaking = false;
      this.lastSpeechEndedAt = Date.now();
      this.stopAmplitudeLoop();
      if (wasSpeaking && !this.muted) {
        // Post-speech 250ms echo buffer before firing completion (startListening adds 300ms cooldown guard too)
        setTimeout(() => {
          if (!this.isSpeaking) {
            this.onQueueComplete?.();
          }
        }, 250);
      }
    }
  }

  enqueueTokens(tokenText, lang = this.voiceLang, emitCaption = true) {
    if (!tokenText || this.muted) return;
    this.sentenceBuffer += tokenText;
    const { sentences, remaining } = splitCompletedSentences(this.sentenceBuffer);
    this.sentenceBuffer = remaining;

    for (const sentence of sentences) {
      this.enqueueSentence(sentence, lang, emitCaption);
    }
  }

  flushQueue(lang = this.voiceLang, emitCaption = true) {
    const tail = this.sentenceBuffer.trim();
    this.sentenceBuffer = '';
    if (tail && !this.muted) {
      this.enqueueSentence(tail, lang, emitCaption);
    }
  }

  speakFullText(text, lang = this.voiceLang, { emitCaption = true } = {}) {
    this.stopAudioOnly();
    if (!text || this.muted) return;
    this.enqueueTokens(`${text}\n`, lang, emitCaption);
    this.flushQueue(lang, emitCaption);
  }
}

export const voiceEngine = new VoiceEngine();
