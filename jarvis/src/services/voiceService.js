/**
 * Calibrated Voice Service for JARVIS
 * [UPGRADE-2]: Script-aware Hindi & Indian English neural voice engine.
 * Pronounces Devanagari Hindi natively and reads Latin English/Hinglish with a natural Indian accent.
 */

// [UPGRADE-2]: Script detection distinguishing Devanagari Hindi vs. Latin-script English/Hinglish
export function detectScript(text = '') {
  if (!text) return 'en-IN';
  const devanagariRegex = /[\u0900-\u097F]/;
  if (devanagariRegex.test(text)) return 'hi';
  return 'en-IN';
}

// Retain legacy detectLanguage for backward compatibility
export function detectLanguage(text = '') {
  return detectScript(text);
}

class VoiceService {
  constructor() {
    this.recognition = null;
    this.isListening = false;
    this.isSpeaking = false;
    this.audioContext = null;
    this.cachedVoices = [];
    this.activeUtterances = [];
    // [STABILITY-FIX]: Track active speech session ID and cancellation callback to prevent stale cancel/busy deadlocks
    this.speechSessionId = 0;
    this.onCancelCallback = null;
    this.initVoices();
    this.initRecognition();
  }

  // [UPGRADE-2]: Pre-warm voices on startup to eliminate first-speech lookup delay
  initVoices() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.cachedVoices = window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => {
        this.cachedVoices = window.speechSynthesis.getVoices();
      };
      // Pre-warm trigger
      if (this.cachedVoices.length === 0) {
        setTimeout(() => {
          this.cachedVoices = window.speechSynthesis.getVoices();
        }, 150);
      }
    }
  }

  initRecognition() {
    if (typeof window === 'undefined') return;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = false;
      this.recognition.interimResults = true;
      this.recognition.maxAlternatives = 1;
    }
  }

  async unlockAudio() {
    if (!this.audioContext && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.audioContext = new AudioCtx();
    }
    if (this.audioContext && this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }
  }

  startListening({ onTranscript, onError, onEnd, lang = 'en-IN' }) {
    if (!this.recognition) {
      onError?.({ error: 'not-supported', message: 'Speech recognition is not supported in this browser.' });
      return;
    }

    if (this.isListening) {
      // [STABILITY-FIX]: Safe abort guard without empty catch or unused variable
      try { this.recognition.abort(); } catch { this.isListening = false; }
    }

    this.recognition.lang =
      lang === 'hi' || lang === 'hi-IN'
        ? 'hi-IN'
        : lang === 'mr' || lang === 'mr-IN'
        ? 'mr-IN'
        : 'en-IN';

    this.recognition.onstart = () => {
      this.isListening = true;
    };

    this.recognition.onresult = (event) => {
      let interim = '';
      let final = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) final += transcript;
        else interim += transcript;
      }
      onTranscript?.({ interim, final });
    };

    this.recognition.onerror = (event) => {
      if (event.error !== 'aborted') onError?.(event);
    };

    this.recognition.onend = () => {
      this.isListening = false;
      onEnd?.();
    };

    try {
      this.recognition.start();
    } catch (e) {
      onError?.(e);
    }
  }

  stopListening() {
    if (this.recognition && this.isListening) {
      // [STABILITY-FIX]: Safe abort guard without empty catch or unused variable
      try { this.recognition.abort(); } catch { this.isListening = false; }
      this.isListening = false;
    }
  }

  // [STABILITY-FIX]: Increment speechSessionId, clear utterance refs, cancel synthesis, and invoke onCancel callback so callers never stay busy
  stopSpeaking() {
    this.speechSessionId += 1;
    const wasSpeaking = this.isSpeaking;
    const cancelCb = this.onCancelCallback;
    this.onCancelCallback = null;
    this.activeUtterances = [];
    this.isSpeaking = false;

    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

    if (wasSpeaking && cancelCb) {
      cancelCb();
    }
  }

  // [UPGRADE-2]: Indian/Hindi voice selection prioritized for natural character
  getBestVoice(script) {
    let voices = this.cachedVoices;
    if (!voices || voices.length === 0) {
      voices = window.speechSynthesis.getVoices();
      this.cachedVoices = voices;
    }

    // 1. Devanagari Hindi / Marathi script voice priority
    if (script === 'hi' || script === 'mr') {
      if (script === 'mr') {
        const marathi = voices.find((v) => v.lang.startsWith('mr'));
        if (marathi) return marathi;
      }
      const hindiPriority = [
        v => v.name.includes('Madhur') && v.name.includes('Natural'),
        v => v.name.includes('Google हिन्दी'),
        v => v.lang.startsWith('hi') && v.name.toLowerCase().includes('male'),
        v => v.name.includes('Hemant') || v.name.includes('Kalpana'),
        v => v.lang.startsWith('hi'),
      ];
      for (const rule of hindiPriority) {
        const found = voices.find(rule);
        if (found) return found;
      }
    }

    // 2. English & Romanized Hinglish voice priority (Authentic Indian English accent)
    const indianEnglishPriority = [
      // Microsoft Natural Indian English
      v => v.name.includes('Prabhat') && v.name.includes('Natural'),
      v => v.name.includes('Online (Natural)') && v.lang.includes('en-IN'),
      // Apple macOS Siri / Indian English Voice
      v => v.name === 'Rishi',
      // Google Indian English
      v => v.lang.includes('en-IN') && v.name.toLowerCase().includes('male'),
      v => v.name.includes('Google') && v.lang.includes('en-IN'),
      v => v.lang.includes('en-IN'),
      // High-grade natural male fallbacks
      v => v.name === 'Google UK English Male' || v.name.includes('UK English Male'),
      v => v.name === 'Daniel' || v.name === 'Oliver',
      v => v.name.includes('Natural') && v.name.toLowerCase().includes('male'),
      v => v.lang.startsWith('en') && !v.name.includes('Zira') && !v.name.includes('David'),
    ];

    for (const rule of indianEnglishPriority) {
      const found = voices.find(rule);
      if (found) return found;
    }

    return voices[0] || null;
  }

  // [UPGRADE-2]: Multi-chunk speech synthesis with script detection per chunk + [FULLSTACK-WIRE]: user preferredLanguage support
  async speak({ text, preferredLang = 'en', onStart, onEnd, onError, onCancel }) {
    const hadActiveSpeech =
      this.isSpeaking ||
      (typeof window !== 'undefined' &&
        window.speechSynthesis &&
        (window.speechSynthesis.speaking || window.speechSynthesis.pending));

    this.stopSpeaking();
    await this.unlockAudio();

    if (!window.speechSynthesis) {
      onError?.({ error: 'unsupported', message: 'Speech synthesis not supported.' });
      return;
    }

    if (!text || !text.trim()) {
      onEnd?.();
      return;
    }

    // [STABILITY-FIX]: Brief yield after cancel() when interrupting active browser speech to prevent Chrome/Safari from dropping the next utterance
    const sessionId = this.speechSessionId;
    if (hadActiveSpeech) {
      await new Promise((resolve) => setTimeout(resolve, 35));
      if (sessionId !== this.speechSessionId) return;
    }

    // [UPGRADE-2]: Split text into sentence chunks to detect script changes accurately
    const rawChunks = text
      .split(/(?<=[.!?।\n])\s+/)
      .map(c => c.trim())
      .filter(Boolean);

    const chunks = rawChunks.length > 0 ? rawChunks : [text.trim()];
    let currentIdx = 0;
    this.isSpeaking = true;
    this.onCancelCallback = onCancel || null;

    const speakNextChunk = () => {
      if (sessionId !== this.speechSessionId || !this.isSpeaking) {
        return;
      }

      if (currentIdx >= chunks.length) {
        this.isSpeaking = false;
        this.onCancelCallback = null;
        this.activeUtterances = [];
        onEnd?.();
        return;
      }

      const chunkText = chunks[currentIdx];
      const detected = detectScript(chunkText);
      const script = detected === 'hi' && preferredLang === 'mr' ? 'mr' : detected;
      const utterance = new SpeechSynthesisUtterance(chunkText);
      const selectedVoice = this.getBestVoice(script);

      if (selectedVoice) {
        utterance.voice = selectedVoice;
        utterance.lang = selectedVoice.lang;
      }

      // [UPGRADE-2]: Calibrated rate (0.98) and pitch (0.94) for crisp, natural, un-sluggish cadence
      utterance.rate = 0.98;
      utterance.pitch = 0.94;

      // [STABILITY-FIX]: Retain utterance reference to prevent premature GC dropout mid-sentence
      this.activeUtterances.push(utterance);

      utterance.onstart = () => {
        if (sessionId !== this.speechSessionId) return;
        if (currentIdx === 0) {
          onStart?.();
        }
      };

      utterance.onend = () => {
        this.activeUtterances = this.activeUtterances.filter((u) => u !== utterance);
        if (sessionId !== this.speechSessionId) return;
        currentIdx++;
        speakNextChunk();
      };

      utterance.onerror = (e) => {
        this.activeUtterances = this.activeUtterances.filter((u) => u !== utterance);
        if (sessionId !== this.speechSessionId) return;
        // [STABILITY-FIX]: On manual cancel/interruption, clear busy state via onCancel instead of leaving callers stuck
        if (e.error === 'interrupted' || e.error === 'canceled') {
          this.isSpeaking = false;
          const cb = this.onCancelCallback;
          this.onCancelCallback = null;
          cb?.();
          return;
        }
        this.isSpeaking = false;
        this.onCancelCallback = null;
        onError?.(e);
      };

      window.speechSynthesis.speak(utterance);
    };

    speakNextChunk();
  }
}

export const voiceService = new VoiceService();
