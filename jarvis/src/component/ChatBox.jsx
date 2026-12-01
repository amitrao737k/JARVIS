import { useState, useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import { voiceService } from '../services/voiceService';
import { sendChatMessage } from '../services/chatService';
import { historyService } from '../services/historyService';

function mapPrefLangToSpeech(lang) {
  if (lang === 'hi') return 'hi-IN';
  if (lang === 'mr') return 'mr-IN';
  return 'en-IN';
}

// [FULLSTACK-WIRE]: ChatBox wired to cloud/guest historyService, save_history preference, voice_enabled, and preferredLanguage
const ChatBox = forwardRef(function ChatBox({
  onState,
  onClose,
  onPanel,
  operatingMode = 'voice-chat',
  continuousMode = false,
  onToggleContinuous,
  onLatestUtterance,
  latestCaption = '',
  initialConversation = null,
  pendingPrompt = '',
  onPendingPromptHandled,
  userId = 'guest',
  isLoggedIn = false,
  saveHistory = true,
  voiceEnabled = true,
  preferredLanguage = 'en',
}, ref) {
  const [conversationId, setConversationId] = useState(
    () => initialConversation?.id || `conv-${Date.now()}`
  );

  const [messages, setMessages] = useState(() => {
    if (initialConversation?.messages && initialConversation.messages.length > 0) {
      return initialConversation.messages;
    }
    return [{ role: 'jarvis', text: "Greetings. I am JARVIS. How may I assist you?" }];
  });

  const [currentCards, setCurrentCards] = useState(() => initialConversation?.cards || []);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [isListening, setIsListening] = useState(false);
  // [FULLSTACK-WIRE]: Sync speech recognition language default with user's saved language preference
  const [speechLangOverride, setSpeechLangOverride] = useState(null);
  const speechLang = speechLangOverride || mapPrefLangToSpeech(preferredLanguage);
  const [micError, setMicError] = useState(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useImperativeHandle(ref, () => ({
    sendPrompt: (text) => {
      handleSendText(text);
    },
    focusInput: () => {
      inputRef.current?.focus();
    },
  }));

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, busy]);

  useEffect(() => {
    return () => {
      voiceService.stopListening();
      voiceService.stopSpeaking();
      onState?.('idle');
    };
  }, [onState]);

  const handleInputChange = (e) => {
    setInput(e.target.value);
    if (voiceService.isSpeaking || (typeof window !== 'undefined' && window.speechSynthesis?.speaking)) {
      voiceService.stopSpeaking();
      setBusy(false);
      onState?.('idle');
    }
  };

  const handleClose = () => {
    voiceService.stopListening();
    voiceService.stopSpeaking();
    setBusy(false);
    setIsListening(false);
    onState?.('idle');
    onClose?.();
  };

  const handleSendText = async (textToSend) => {
    const text = (textToSend || input).trim();
    if (!text || busy) return;

    voiceService.stopSpeaking();

    const history = messages.slice(-8);
    const updatedUserMessages = [...messages, { role: 'user', text }];
    setMessages(updatedUserMessages);
    setInput('');
    setBusy(true);
    onState('thinking');

    // [FULLSTACK-WIRE]: Save user turn to Supabase (when logged in & saveHistory) or guest localStorage
    historyService.saveConversation({
      id: conversationId,
      messages: updatedUserMessages,
      cards: currentCards,
      userId,
      isLoggedIn,
      saveHistory,
    });

    let data;
    try {
      data = await sendChatMessage(text, history);
    } catch (err) {
      const errMessages = [
        ...updatedUserMessages,
        { role: 'jarvis', text: `Sorry, I could not reach the server. (${err.message})` },
      ];
      setMessages(errMessages);
      onState('idle');
      setBusy(false);

      historyService.saveConversation({
        id: conversationId,
        messages: errMessages,
        cards: currentCards,
        userId,
        isLoggedIn,
        saveHistory,
      });
      return;
    }

    const { reply, mood = 'neutral', panels = [] } = data;
    const speakState = mood === 'happy' || mood === 'alert' ? mood : 'speaking';

    const newTitles = new Set(panels.map((c) => (c.title || '').trim().toLowerCase()).filter(Boolean));
    const newIds = new Set(panels.map((c) => c.id).filter(Boolean));
    const retainedCards = currentCards.filter(
      (c) => !newIds.has(c.id) && !newTitles.has((c.title || '').trim().toLowerCase())
    );
    const mergedCards = panels.length > 0 ? [...panels, ...retainedCards] : currentCards;

    setCurrentCards(mergedCards);
    onPanel?.(mergedCards);

    const finalMessages = [...updatedUserMessages, { role: 'jarvis', text: reply }];
    setMessages(finalMessages);
    onLatestUtterance?.(reply);

    // [FULLSTACK-WIRE]: Persist completed dialogue turn respecting saveHistory preference
    historyService.saveConversation({
      id: conversationId,
      messages: finalMessages,
      cards: mergedCards,
      userId,
      isLoggedIn,
      saveHistory,
    });

    // [FULLSTACK-WIRE]: Respect user's voice_enabled preference
    if (!voiceEnabled) {
      onState('idle');
      setBusy(false);
      return;
    }

    onState(speakState);

    await voiceService.speak({
      text: reply,
      preferredLang: preferredLanguage,
      onStart: () => onState(speakState),
      onEnd: () => {
        onState('idle');
        setBusy(false);
        if (continuousMode) startMicrophoneCapture();
      },
      onCancel: () => {
        onState('idle');
        setBusy(false);
      },
      onError: () => {
        onState('idle');
        setBusy(false);
      },
    });
  };

  const handleSendRef = useRef(handleSendText);
  handleSendRef.current = handleSendText;

  useEffect(() => {
    if (pendingPrompt) {
      const promptToRun = pendingPrompt;
      onPendingPromptHandled?.();
      handleSendRef.current(promptToRun);
    }
  }, [pendingPrompt, onPendingPromptHandled]);

  const startMicrophoneCapture = () => {
    setMicError(null);
    setIsListening(true);
    onState('listening');

    voiceService.startListening({
      lang: speechLang,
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
      },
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

  const cycleSpeechLang = () => {
    setSpeechLangOverride((prev) => {
      const current = prev || speechLang;
      if (current === 'en-IN') return 'hi-IN';
      if (current === 'hi-IN') return 'mr-IN';
      return 'en-IN';
    });
  };

  const resetChat = () => {
    voiceService.stopListening();
    voiceService.stopSpeaking();

    if (messages.length > 1) {
      historyService.saveConversation({
        id: conversationId,
        messages,
        cards: currentCards,
        userId,
        isLoggedIn,
        saveHistory,
      });
    }

    const nextId = `conv-${Date.now()}`;
    setConversationId(nextId);
    setMessages([{ role: 'jarvis', text: "Greetings. I am JARVIS. How may I assist you?" }]);
    setCurrentCards([]);
    setInput('');
    setBusy(false);
    setIsListening(false);
    onLatestUtterance?.('');
    onState?.('idle');
    onPanel?.([]);
  };

  return (
    <div className="w-full max-w-2xl rounded-2xl border border-white/10 bg-black/35 backdrop-blur-xl p-5 font-sans shadow-[0_8px_32px_0_rgba(0,0,0,0.45)] transition-all">
      
      {/* Console Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 mb-3.5 border-b border-white/10">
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
            onClick={handleClose}
            aria-label="Close"
            className="p-1.5 text-[#737373] hover:text-white rounded-lg transition-colors"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Messages Stream */}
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
        <div className="py-8 flex flex-col items-center justify-center text-center space-y-4">
          <div className="flex items-center gap-2 h-10">
            <span className={`w-1.5 rounded-full bg-[#E5484D] transition-all duration-300 ${isListening ? 'h-8 animate-pulse' : 'h-2'}`}></span>
            <span className={`w-1.5 rounded-full bg-[#E5484D] transition-all duration-300 ${isListening ? 'h-12 animate-pulse [animation-delay:100ms]' : 'h-4'}`}></span>
            <span className={`w-1.5 rounded-full bg-[#E5484D] transition-all duration-300 ${isListening ? 'h-6 animate-pulse [animation-delay:200ms]' : 'h-2'}`}></span>
          </div>
          <p className="text-xs sm:text-sm text-[#A3A3A3] max-w-md px-4">
            {isListening
              ? `Listening (${speechLang === 'hi-IN' ? 'Hindi' : speechLang === 'mr-IN' ? 'Marathi' : 'English / Hinglish'})...`
              : busy
              ? 'Synthesizing intelligence response...'
              : 'Voice-Only mode active. Click the microphone to speak.'}
          </p>
          {latestCaption && (
            <div className="w-full max-w-lg rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs sm:text-sm text-[#E5E5E5] leading-relaxed backdrop-blur-md">
              {latestCaption}
            </div>
          )}
        </div>
      )}

      {micError && (
        <div className="mb-3 p-2.5 rounded-xl bg-[#2A1415]/80 border border-[#5A2326] text-xs text-[#F05B60]">
          {micError}
        </div>
      )}

      {/* Input Row */}
      <div className="flex items-center gap-2 pt-3 border-t border-white/10">
        <button
          type="button"
          onClick={toggleMic}
          disabled={busy}
          aria-label="Toggle Microphone"
          className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium border transition-all shrink-0 ${
            isListening
              ? 'bg-[#E5484D] text-white border-[#E5484D] shadow-[0_0_20px_rgba(229,72,77,0.5)] animate-pulse'
              : 'bg-white/5 text-[#A3A3A3] border-white/10 hover:border-white/20 hover:text-white hover:bg-white/10'
          }`}
        >
          {isListening ? '● Stop' : '🎤 Mic'}
        </button>

        <button
          type="button"
          onClick={cycleSpeechLang}
          disabled={busy || isListening}
          title="Switch microphone speech recognition language (EN / HI / MR)"
          className="px-2.5 py-2.5 rounded-xl text-[11px] font-mono font-medium bg-white/5 text-[#A3A3A3] border border-white/10 hover:border-white/20 hover:text-white transition-colors shrink-0 disabled:opacity-40"
        >
          {speechLang === 'hi-IN' ? 'HI' : speechLang === 'mr-IN' ? 'MR' : 'EN'}
        </button>

        {operatingMode === 'voice-chat' && (
          <>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={handleInputChange}
              onKeyDown={(e) => e.key === 'Enter' && handleSendText()}
              placeholder={busy ? 'Processing query...' : isListening ? 'Listening...' : 'Message JARVIS (English, Hindi, Hinglish)...'}
              className="flex-1 min-w-0 bg-white/5 border border-white/10 focus:border-white/25 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-[#F5F5F5] placeholder-[#737373] outline-none transition-all backdrop-blur-md"
            />
            <button
              type="button"
              onClick={() => handleSendText()}
              disabled={busy || !input.trim()}
              className="px-4 sm:px-5 py-2.5 rounded-xl bg-[#E5484D] hover:bg-[#F05B60] text-xs sm:text-sm font-medium text-white transition-all disabled:opacity-30 shadow-[0_0_15px_rgba(229,72,77,0.35)] shrink-0"
            >
              Send
            </button>
          </>
        )}
      </div>
    </div>
  );
});

export default ChatBox;
