/**
 * Calibrated Voice Service for JARVIS
 * Prioritizes High-Definition Natural / Neural voices with proper asynchronous loading.
 */

export function detectLanguage(text = '') {
    if (!text) return 'en';
    const devanagariRegex = /[\u0900-\u097F]/;
    if (devanagariRegex.test(text)) return 'hi';
  
    const hinglishTokens = ['kya', 'kaise', 'batao', 'namaste', 'theek', 'hai', 'karo', 'mujhe', 'samay', 'mausam', 'bhai', 'yaar', 'sun'];
    const words = text.toLowerCase().split(/\s+/);
    if (words.some(w => hinglishTokens.includes(w))) return 'hi-Latn';
  
    return 'en';
  }
  
  class VoiceService {
    constructor() {
      this.recognition = null;
      this.isListening = false;
      this.isSpeaking = false;
      this.audioContext = null;
      this.cachedVoices = [];
      this.initVoices();
      this.initRecognition();
    }
  
    initVoices() {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        this.cachedVoices = window.speechSynthesis.getVoices();
        window.speechSynthesis.onvoiceschanged = () => {
          this.cachedVoices = window.speechSynthesis.getVoices();
        };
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
        try { this.recognition.abort(); } catch (_) {}
      }
  
      this.recognition.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
  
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
        try { this.recognition.abort(); } catch (_) {}
        this.isListening = false;
      }
    }
  
    stopSpeaking() {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      this.isSpeaking = false;
    }
  
    getBestVoice(lang) {
      let voices = this.cachedVoices;
      if (!voices || voices.length === 0) {
        voices = window.speechSynthesis.getVoices();
        this.cachedVoices = voices;
      }
  
      if (lang === 'hi' || lang === 'hi-Latn') {
        const hindiVoice = voices.find(v => v.lang.startsWith('hi') || v.name.toLowerCase().includes('hindi') || v.name.includes('Kalpana') || v.name.includes('Hemant'));
        if (hindiVoice) return hindiVoice;
      }
  
      // High quality / Natural male voice filters (UK English or Natural Indian English)
      const priorityVoices = [
        // Chrome/Edge Natural Voices
        v => v.name.includes('Online (Natural)') && (v.lang.includes('en-GB') || v.lang.includes('en-IN') || v.lang.includes('en-US')),
        v => v.name.includes('Natural') && v.name.toLowerCase().includes('male'),
        // Google Chrome HD Voices
        v => v.name === 'Google UK English Male',
        v => v.name.includes('UK English Male'),
        // Apple macOS Siri / Daniel Voices
        v => v.name === 'Daniel' || v.name === 'Oliver' || v.name === 'Rishi',
        // Any British or Indian English voice
        v => v.lang.includes('en-GB') && v.name.toLowerCase().includes('male'),
        v => v.lang.includes('en-GB'),
        v => v.lang.includes('en-IN'),
        v => v.lang.startsWith('en') && !v.name.includes('Zira') && !v.name.includes('David'),
      ];
  
      for (const rule of priorityVoices) {
        const found = voices.find(rule);
        if (found) return found;
      }
  
      return voices[0] || null;
    }
  
    async speak({ text, onStart, onEnd, onError }) {
      this.stopSpeaking();
      await this.unlockAudio();
  
      if (!window.speechSynthesis) {
        onError?.({ error: 'unsupported', message: 'Speech synthesis not supported.' });
        return;
      }
  
      const lang = detectLanguage(text);
      const utterance = new SpeechSynthesisUtterance(text);
      const selectedVoice = this.getBestVoice(lang);
  
      if (selectedVoice) {
        utterance.voice = selectedVoice;
        utterance.lang = selectedVoice.lang;
      }
  
      // Calm, measured pacing and slightly deeper pitch
      utterance.rate = 0.95;
      utterance.pitch = 0.92;
  
      utterance.onstart = () => {
        this.isSpeaking = true;
        onStart?.();
      };
  
      utterance.onend = () => {
        this.isSpeaking = false;
        onEnd?.();
      };
  
      utterance.onerror = (e) => {
        this.isSpeaking = false;
        onError?.(e);
      };
  
      window.speechSynthesis.speak(utterance);
    }
  }
  
  export const voiceService = new VoiceService();