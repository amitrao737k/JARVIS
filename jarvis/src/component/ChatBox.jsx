import { useState, useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import { voiceService } from '../services/voiceService';
import { sendChatMessage } from '../services/chatService';
import { historyService } from '../services/historyService';
import { inferShapeFromPrompt } from '../constants/shapes';

function mapPrefLangToSpeech(lang) {
  if (lang === 'hi') return 'hi-IN';
  if (lang === 'mr') return 'mr-IN';
  return 'en-IN';
}

const SUGGESTION_PILLS = [
  { label: 'Recommend 3 Sci-Fi Movies', prompt: 'Recommend 3 mind-bending sci-fi movies with short reasons' },
  { label: 'Live Weather Briefing', prompt: 'Give me a weather briefing format and check live status' },
  { label: 'Python Async Snippet', prompt: 'Show a clean Python asyncio gather example with a code card' },
  { label: 'Daily Focus Plan', prompt: 'Build a 3-step deep work daily focus plan for today' },
];

// [HUD-POLISH]: Wider (max-w-4xl) Ultra-Sleek Frosted Glass Bottom Command Dock with single Log (N) drawer & unified multimodal flow
const ChatBox = forwardRef(function ChatBox({
  onState,
  onPanel,
  continuousMode = false,
  initialConversation = null,
  pendingPrompt = '',
  onPendingPromptHandled,
  onShapeHint,
  userId = 'guest',
  isLoggedIn = false,
  saveHistory = true,
  voiceEnabled = true,
  preferredLanguage = 'en',
  theme = 'dark',
}, ref) {
  const isLight = theme === 'light';

  const [conversationId, setConversationId] = useState(
    () => initialConversation?.id || `conv-${Date.now()}`
  );

  const [messages, setMessages] = useState(() => {
    if (initialConversation?.messages && initialConversation.messages.length > 0) {
      return initialConversation.messages;
    }
    return [{ role: 'jarvis', text: "Greetings. I am JARVIS. How may I assist you?" }];
  });

  const [actionLog, setActionLog] = useState(() => [
    {
      id: 'init',
      text: initialConversation
        ? `Restored session "${initialConversation.title}"`
        : 'Initialized AI Workspace',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const [showLog, setShowLog] = useState(false);
  const [drawerTab, setDrawerTab] = useState('chat'); // 'chat' | 'timeline'
  const [currentCards, setCurrentCards] = useState(() => initialConversation?.cards || []);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [speechLangOverride, setSpeechLangOverride] = useState(null);
  const speechLang = speechLangOverride || mapPrefLangToSpeech(preferredLanguage);
  const [micError, setMicError] = useState(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  const appendTimeline = (text) => {
    setActionLog((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        text,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, busy, showLog, drawerTab]);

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

  const handleSendText = async (textToSend) => {
    const text = (textToSend || input).trim();
    if (!text || busy) return;

    voiceService.stopSpeaking();

    // [HUD-POLISH]: Immediately infer 3D shape from user prompt keywords
    const promptShape = inferShapeFromPrompt(text);
    onShapeHint?.(promptShape);

    // [LIVE-ENGINE]: Pass last 10 turns for rich multi-turn Gemini context
    const history = messages.slice(-10);
    const updatedUserMessages = [...messages, { role: 'user', text }];
    setMessages(updatedUserMessages);
    setInput('');
    setBusy(true);
    onState('thinking');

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
      appendTimeline(`Server error on query: "${text.slice(0, 32)}"`);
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

    // [HUD-POLISH]: Refine 3D shape using prompt + AI response + mood
    const refinedShape = inferShapeFromPrompt(text, reply, mood);
    if (refinedShape) {
      onShapeHint?.(refinedShape);
    }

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

    appendTimeline(
      panels.length > 0
        ? `Answered "${text.slice(0, 28)}..." & rendered ${panels.length} spatial card${panels.length > 1 ? 's' : ''}`
        : `Responded to "${text.slice(0, 36)}..."`
    );

    historyService.saveConversation({
      id: conversationId,
      messages: finalMessages,
      cards: mergedCards,
      userId,
      isLoggedIn,
      saveHistory,
    });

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
    setActionLog([
      {
        id: `reset-${Date.now()}`,
        text: 'Started fresh conversation thread',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setCurrentCards([]);
    setInput('');
    setBusy(false);
    setIsListening(false);
    onShapeHint?.(null);
    onState?.('idle');
    onPanel?.([]);
  };

  useImperativeHandle(ref, () => ({
    sendPrompt: (text) => {
      handleSendText(text);
    },
    resetChat: () => {
      resetChat();
    },
    focusInput: () => {
      inputRef.current?.focus();
    },
  }));

  // [HUD-POLISH]: Frosted glass theme classes allowing large 3D particle dots to glow cleanly behind the dock
  const glassDockSurface = isLight
    ? 'border-black/10 bg-white/60 text-neutral-900 shadow-[0_20px_50px_rgba(0,0,0,0.1)]'
    : 'border-white/15 bg-[#0a0a0a]/45 text-[#F5F5F5] shadow-[0_20px_50px_rgba(0,0,0,0.55)]';

  const glassDrawerSurface = isLight
    ? 'border-black/10 bg-white/70 text-neutral-900 shadow-[0_20px_50px_rgba(0,0,0,0.12)]'
    : 'border-white/15 bg-[#0a0a0a]/55 text-[#F5F5F5] shadow-[0_20px_50px_rgba(0,0,0,0.6)]';

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30 w-[calc(100vw-2rem)] max-w-4xl flex flex-col gap-2.5 font-sans">
      
      {/* [HUD-POLISH]: Translucent Frosted Session Log & "What's Done So Far" Drawer */}
      {showLog && (
        <div className={`rounded-2xl border backdrop-blur-2xl p-5 animate-fade-in ${glassDrawerSurface}`}>
          <div className="flex items-center justify-between pb-3 mb-3.5 border-b border-[#292929]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDrawerTab('chat')}
                className={`px-3.5 py-1 rounded-full text-xs font-medium transition-colors ${
                  drawerTab === 'chat'
                    ? 'bg-[#E5484D] text-white shadow-sm'
                    : isLight
                    ? 'bg-black/5 text-neutral-600 hover:text-neutral-900'
                    : 'bg-white/5 text-[#A3A3A3] hover:text-white'
                }`}
              >
                Conversation ({messages.length})
              </button>
              <button
                type="button"
                onClick={() => setDrawerTab('timeline')}
                className={`px-3.5 py-1 rounded-full text-xs font-medium transition-colors ${
                  drawerTab === 'timeline'
                    ? 'bg-[#E5484D] text-white shadow-sm'
                    : isLight
                    ? 'bg-black/5 text-neutral-600 hover:text-neutral-900'
                    : 'bg-white/5 text-[#A3A3A3] hover:text-white'
                }`}
              >
                What&apos;s Done So Far ({actionLog.length})
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowLog(false)}
              className="text-xs text-[#737373] hover:text-[#F5F5F5] px-2.5 py-1 rounded-lg transition-colors"
            >
              Hide
            </button>
          </div>

          {drawerTab === 'chat' ? (
            <div ref={listRef} className="flex h-56 flex-col gap-3 overflow-y-auto pr-1.5 scrollbar-thin scrollbar-thumb-white/10">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed backdrop-blur-md ${
                    m.role === 'user'
                      ? 'self-end bg-[#E5484D] text-white shadow-sm'
                      : isLight
                      ? 'self-start bg-white/80 border border-black/10 text-neutral-900'
                      : 'self-start bg-white/10 border border-white/10 text-[#F5F5F5]'
                  }`}
                >
                  {m.text}
                </div>
              ))}
              {busy && (
                <div
                  className={`flex gap-1.5 self-start rounded-2xl border px-4 py-3 ${
                    isLight ? 'border-black/10 bg-white/80' : 'border-white/10 bg-white/10'
                  }`}
                >
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#E5484D]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#E5484D] [animation-delay:150ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#E5484D] [animation-delay:300ms]" />
                </div>
              )}
            </div>
          ) : (
            <ol className="flex h-56 flex-col gap-2.5 overflow-y-auto pr-1.5 scrollbar-thin">
              {actionLog.map((item, idx) => (
                <li
                  key={item.id}
                  className={`flex items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs ${
                    isLight
                      ? 'bg-white/75 border-black/10 text-neutral-900'
                      : 'bg-white/5 border-white/10 text-[#F5F5F5]'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E5484D]/20 text-[10px] font-mono font-semibold text-[#E5484D]">
                      {idx + 1}
                    </span>
                    <span className="leading-snug">{item.text}</span>
                  </div>
                  <span className="text-[10px] font-mono text-[#737373] shrink-0">{item.time}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      {/* Quick-Prompt Suggestion Pills directly above the wide Command Dock */}
      <div className="flex items-center gap-2 overflow-x-auto pb-0.5 scrollbar-none">
        {SUGGESTION_PILLS.map((pill) => (
          <button
            key={pill.label}
            type="button"
            disabled={busy}
            onClick={() => handleSendText(pill.prompt)}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-[11px] font-medium backdrop-blur-xl transition-all disabled:opacity-40 cursor-pointer ${
              isLight
                ? 'border-black/10 bg-white/70 text-neutral-700 hover:text-neutral-900 hover:border-[#E5484D]/50 shadow-sm'
                : 'border-white/15 bg-[#0a0a0a]/50 text-[#A3A3A3] hover:text-white hover:border-[#E5484D]/60'
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {micError && (
        <div className="px-3.5 py-2 rounded-xl bg-[#2A1415]/90 border border-[#5A2326] text-xs text-[#F05B60] backdrop-blur-md">
          {micError}
        </div>
      )}

      {/* [HUD-POLISH]: Wider Frosted Glass Input Dock (Input on top, unified action row below) */}
      <div className={`rounded-2xl border backdrop-blur-2xl p-4 sm:p-4.5 transition-all ${glassDockSurface}`}>
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={handleInputChange}
          onKeyDown={(e) => e.key === 'Enter' && handleSendText()}
          placeholder={
            busy
              ? 'Processing intelligence response...'
              : isListening
              ? 'Listening to your voice...'
              : 'Ask me anything...'
          }
          className={`w-full bg-transparent px-2 py-1.5 text-sm sm:text-base outline-none mb-2.5 ${
            isLight
              ? 'text-neutral-900 placeholder-neutral-500'
              : 'text-[#F5F5F5] placeholder-[#737373]'
          }`}
        />

        <div className={`flex items-center justify-between gap-2 pt-2.5 border-t ${isLight ? 'border-black/10' : 'border-white/10'}`}>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMic}
              disabled={busy}
              aria-label="Toggle Microphone"
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                isListening
                  ? 'bg-[#E5484D] text-white border-[#E5484D] shadow-[0_0_16px_rgba(229,72,77,0.45)] animate-pulse'
                  : isLight
                  ? 'bg-black/5 text-neutral-700 border-black/10 hover:text-neutral-900'
                  : 'bg-white/5 text-[#A3A3A3] border-white/10 hover:text-white'
              }`}
            >
              <span>{isListening ? '● Stop' : '🎤 Voice'}</span>
            </button>

            <button
              type="button"
              onClick={cycleSpeechLang}
              disabled={busy || isListening}
              title="Switch microphone recognition language (EN / HI / MR)"
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-mono font-semibold border transition-colors disabled:opacity-40 cursor-pointer ${
                isLight
                  ? 'bg-black/5 text-neutral-700 border-black/10 hover:text-neutral-900'
                  : 'bg-white/5 text-[#A3A3A3] border-white/10 hover:text-white'
              }`}
            >
              {speechLang === 'hi-IN' ? 'HI' : speechLang === 'mr-IN' ? 'MR' : 'EN'}
            </button>

            {/* Single unified Log (N) drawer toggle */}
            <button
              type="button"
              onClick={() => setShowLog((prev) => !prev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                showLog
                  ? 'bg-[#E5484D]/15 text-[#E5484D] border-[#E5484D]/50'
                  : isLight
                  ? 'bg-black/5 text-neutral-700 border-black/10 hover:text-neutral-900'
                  : 'bg-white/5 text-[#A3A3A3] border-white/10 hover:text-white'
              }`}
            >
              <span>Log</span>
              <span
                className={`px-1.5 py-0.2 rounded-full border text-[10px] font-mono ${
                  isLight ? 'bg-white/80 border-black/10' : 'bg-[#141414] border-white/10'
                }`}
              >
                {messages.length}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleSendText()}
            disabled={busy || !input.trim()}
            className="px-6 py-1.5 rounded-full bg-[#E5484D] hover:bg-[#F05B60] text-xs font-semibold text-white transition-all disabled:opacity-30 shadow-[0_0_15px_rgba(229,72,77,0.35)] cursor-pointer"
          >
            Send ↑
          </button>
        </div>
      </div>
    </div>
  );
});

export default ChatBox;
