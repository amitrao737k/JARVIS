import React, { useState, useRef, useEffect } from 'react';
import { voiceService, detectLanguage } from '../services/voiceService';
import { sendChatMessage } from '../services/chatService';

const fakeReply = (text) => {
  const t = text.toLowerCase();
  const lang = detectLanguage(text);

  if (lang === 'hi') {
    if (t.includes('mausam') || t.includes('weather')) return 'आज का मौसम सुहावना है, तापमान 28 डिग्री सेल्सियस है।';
    if (t.includes('samay') || t.includes('time')) return `अभी समय है ${new Date().toLocaleTimeString()}।`;
    if (t.includes('namaste') || t.includes('hello')) return 'नमस्ते! मैं जार्विस हूँ। आज मैं आपकी क्या सहायता कर सकता हूँ?';
    return `मैंने सुना: "${text}". बैकएंड सेवा सक्रिय होने पर पूर्ण उत्तर उपलब्ध होगा।`;
  }

  if (lang === 'hi-Latn') {
    if (t.includes('kya hal') || t.includes('kaise')) return 'Sab badiya hai sir. All systems running smooth. Aap bataiye kya madad chahiye?';
    if (t.includes('mausam')) return 'Aaj ka weather pleasant hai, around 28°C with light breeze.';
    if (t.includes('samay')) return `Abhi exact time ho raha hai ${new Date().toLocaleTimeString()} IST.`;
    return `Maine suna: "${text}". Backend handshake ke baad direct response aayega.`;
  }

  if (t.includes('hello') || t.includes('hi')) return 'Greetings. All diagnostic channels operational. How may I assist you today?';
  if (t.includes('time')) return `The current time is ${new Date().toLocaleTimeString()} IST.`;
  if (t.includes('weather')) return 'Current conditions in Pune are 28°C with clear skies and a gentle breeze.';
  if (t.includes('movie')) return 'Curating three cinematic recommendations tailored to current mood profiles.';
  if (t.includes('news')) return 'Scanning latest global intelligence and technological developments.';
  if (t.includes('code')) return 'Deploying modular code architecture snippet.';
  return `Signal received: "${text}". Real-time tool execution requires backend connection.`;
};

const panelsFor = (text) => {
  const t = text.toLowerCase();
  if (t.includes('weather') || t.includes('mausam')) {
    return [{ tag: 'Weather', title: 'Pune, IN', text: '28°C, Clear skies with mild breeze.' }];
  }
  if (t.includes('time') || t.includes('samay')) {
    return [{ tag: 'Clock', title: new Date().toLocaleTimeString(), text: new Date().toDateString() }];
  }
  if (t.includes('movie')) {
    return [
      { tag: 'Sci-fi', title: 'Interstellar', text: 'Relativity and the unknown boundaries of space.' },
      { tag: 'Thriller', title: 'Oppenheimer', text: 'Tense exploration of science and power.' },
      { tag: 'Drama', title: 'The Social Network', text: 'Calculated narrative of code and ambition.' }
    ];
  }
  if (t.includes('news')) {
    return [
      { tag: 'Tech', title: 'Quantum Advancements', text: 'Fault-tolerant quantum architecture announced.' },
      { tag: 'Business', title: 'Global Markets', text: 'Semiconductor indexes experience steady growth.' }
    ];
  }
  if (t.includes('code')) {
    return [
      { tag: 'Snippet', title: 'JARVIS Kernel', text: 'const jarvis = async () => await neuralLink.sync();' }
    ];
  }
  return [];
};

export default function ChatBox({
  onState,
  onClose,
  onPanel,
  operatingMode = 'voice-chat',
  continuousMode = false,
  onToggleContinuous,
  onLatestUtterance,
}) {
  const [messages, setMessages] = useState([
    { role: 'jarvis', text: "Greetings. I am JARVIS. How may I assist you?" }
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [micError, setMicError] = useState(null);
  const listRef = useRef(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, busy]);

  useEffect(() => {
    return () => {
      voiceService.stopListening();
      voiceService.stopSpeaking();
    };
  }, []);

  const handleSendText = async (textToSend) => {
    const text = (textToSend || input).trim();
    if (!text || busy) return;

    voiceService.stopSpeaking();
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setInput('');
    setBusy(true);
    onState('thinking');

    let data;
    try {
      data = await sendChatMessage(text);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'jarvis', text: `Sorry, I could not reach the server. (${err.message})` },
      ]);
      onState('idle');
      setBusy(false);
      return;
    }

    const { reply, mood = 'neutral', panels = [] } = data;
    const speakState = mood === 'happy' || mood === 'alert' ? mood : 'speaking';

    const stamp = Date.now();
    onPanel?.(panels.map((c, i) => ({ ...c, id: `${stamp}-${i}` })));

    setMessages((prev) => [...prev, { role: 'jarvis', text: reply }]);
    onLatestUtterance?.(reply);
    onState(speakState);

    await voiceService.speak({
      text: reply,
      onStart: () => onState(speakState),
      onEnd: () => {
        onState('idle');
        setBusy(false);
        if (continuousMode) startMicrophoneCapture();
      },
      onError: () => {
        onState('idle');
        setBusy(false);
      }
    });
  };

  const startMicrophoneCapture = () => {
    setMicError(null);
    setIsListening(true);
    onState('listening');

    voiceService.startListening({
      lang: 'en-IN',
      onTranscript: ({ final }) => {
        if (final && final.trim()) {
          setIsListening(false);
          voiceService.stopListening();
          handleSendText(final);
        }
      },
      onError: (err) => {
        setIsListening(false);
        onState('idle');
        setMicError(err.message || 'Microphone access denied or timed out.');
      },
      onEnd: () => {
        setIsListening(false);
        if (!busy) onState('idle');
      }
    });
  };

  const toggleMic = () => {
    if (busy) return;
    if (isListening) {
      voiceService.stopListening();
      setIsListening(false);
      onState('idle');
    } else {
      startMicrophoneCapture();
    }
  };

  const resetChat = () => {
    voiceService.stopListening();
    voiceService.stopSpeaking();
    setMessages([{ role: 'jarvis', text: "Greetings. I am JARVIS. How may I assist you?" }]);
    setInput('');
    setBusy(false);
    setIsListening(false);
    onState('idle');
    onPanel?.([]);
  };

  return (
    /* Larger (max-w-2xl) and Transparent Glassmorphic Frame */
    <div className="w-full max-w-2xl rounded-2xl border border-white/10 bg-black/25 backdrop-blur-xl p-5 font-sans shadow-[0_8px_32px_0_rgba(0,0,0,0.37)] transition-all">
      
      {/* Console Header */}
      <div className="flex items-center justify-between pb-3.5 mb-3.5 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-[#E5484D] animate-pulse"></span>
          <span className="text-xs font-semibold uppercase tracking-widest text-[#F5F5F5]">
            JARVIS Console
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleContinuous}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-all ${
              continuousMode
                ? 'bg-[#E5484D]/20 text-[#E5484D] border-[#E5484D]/50 shadow-[0_0_12px_rgba(229,72,77,0.3)]'
                : 'bg-white/5 text-[#A3A3A3] border-white/10 hover:text-white hover:bg-white/10'
            }`}
          >
            {continuousMode ? 'Loop: Active' : 'Loop: Off'}
          </button>

          <button
            type="button"
            onClick={resetChat}
            className="px-3 py-1 rounded-full text-xs text-[#A3A3A3] hover:text-white bg-white/5 border border-white/10 hover:bg-white/10 transition-colors"
          >
            New Chat
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-[#737373] hover:text-white rounded-lg transition-colors"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Messages Stream: Roomy h-64 with transparent message pills */}
      {operatingMode === 'voice-chat' ? (
        <div ref={listRef} className="mb-4 flex h-64 flex-col gap-3 overflow-y-auto pr-1.5 scrollbar-thin scrollbar-thumb-white/10">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed backdrop-blur-md transition-all ${
                m.role === 'user'
                  ? 'self-end bg-[#E5484D]/25 border border-[#E5484D]/40 text-[#F5F5F5]'
                  : 'self-start bg-white/5 border border-white/10 text-[#E5E5E5]'
              }`}
            >
              {m.text}
            </div>
          ))}

          {busy && (
            <div className="flex gap-1.5 self-start rounded-2xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur-md">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#E5484D]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#E5484D] [animation-delay:150ms]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#E5484D] [animation-delay:300ms]" />
            </div>
          )}
        </div>
      ) : (
        /* Voice-only Mode Waveform Display */
        <div className="py-10 flex flex-col items-center justify-center text-center space-y-4">
          <div className="flex items-center gap-2 h-10">
            <span className={`w-1.5 rounded-full bg-[#E5484D] transition-all duration-300 ${isListening ? 'h-8 animate-pulse' : 'h-2'}`}></span>
            <span className={`w-1.5 rounded-full bg-[#E5484D] transition-all duration-300 ${isListening ? 'h-12 animate-pulse [animation-delay:100ms]' : 'h-4'}`}></span>
            <span className={`w-1.5 rounded-full bg-[#E5484D] transition-all duration-300 ${isListening ? 'h-6 animate-pulse [animation-delay:200ms]' : 'h-2'}`}></span>
          </div>
          <p className="text-xs sm:text-sm text-[#A3A3A3] max-w-md px-4">
            {isListening
              ? 'Listening for speech input in English, Hindi, or Hinglish...'
              : busy
              ? 'Synthesizing intelligence response...'
              : 'Voice-Only mode active. Click the microphone to speak.'}
          </p>
        </div>
      )}

      {micError && (
        <div className="mb-3 p-2.5 rounded-xl bg-[#2A1415]/80 border border-[#5A2326] text-xs text-[#F05B60]">
          {micError}
        </div>
      )}

      {/* Input Row: Transparent pill input & larger tactile buttons */}
      <div className="flex items-center gap-2.5 pt-3 border-t border-white/10">
        <button
          type="button"
          onClick={toggleMic}
          disabled={busy}
          aria-label="Toggle Microphone"
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium border transition-all ${
            isListening
              ? 'bg-[#E5484D] text-white border-[#E5484D] shadow-[0_0_20px_rgba(229,72,77,0.5)] animate-pulse'
              : 'bg-white/5 text-[#A3A3A3] border-white/10 hover:border-white/20 hover:text-white hover:bg-white/10'
          }`}
        >
          {isListening ? '● Stop' : '🎤 Mic'}
        </button>

        {operatingMode === 'voice-chat' && (
          <>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendText()}
              placeholder={busy ? 'Processing query...' : isListening ? 'Listening...' : 'Message JARVIS (English, Hindi, Hinglish)...'}
              className="flex-1 bg-white/5 border border-white/10 focus:border-white/25 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-[#F5F5F5] placeholder-[#737373] outline-none transition-all backdrop-blur-md"
            />
            <button
              type="button"
              onClick={() => handleSendText()}
              disabled={busy || !input.trim()}
              className="px-5 py-2.5 rounded-xl bg-[#E5484D] hover:bg-[#F05B60] text-xs sm:text-sm font-medium text-white transition-all disabled:opacity-30 shadow-[0_0_15px_rgba(229,72,77,0.35)]"
            >
              Send
            </button>
          </>
        )}
      </div>
    </div>
  );
}