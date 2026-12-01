import { useState, useRef, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ParticleField from '../component/ParticleField';
import ChatBox from '../component/ChatBox';
import HoloPanel from '../component/HoloPanel';
import Sections from '../component/Sections';
import { voiceService } from '../services/voiceService';
import { historyService } from '../services/historyService';

const glowColor = {
  idle: 'bg-orange-500/10',
  listening: 'bg-cyan-400/15',
  thinking: 'bg-purple-500/10',
  speaking: 'bg-amber-400/10',
  happy: 'bg-emerald-400/10',
  alert: 'bg-red-500/15',
};

// [FULLSTACK-WIRE]: Home wired to AuthContext user/preferences, cloud/local restoration, and voice preferences
export default function Home({
  isLoggedIn = false,
  user = null,
  preferences = { language: 'en', voice_enabled: true, save_history: true },
}) {
  const location = useLocation();
  const navigate = useNavigate();

  const [restoredConversation, setRestoredConversation] = useState(() => {
    if (location.state?.conversation) return location.state.conversation;
    const targetId = location.state?.conversationId;
    return targetId ? historyService.getConversationById(targetId) : null;
  });
  const [state, setState] = useState('idle');
  const [started, setStarted] = useState(() =>
    Boolean(location.state?.conversation || location.state?.conversationId)
  );
  const [panels, setPanels] = useState(() => restoredConversation?.cards || []);
  const [operatingMode, setOperatingMode] = useState('voice-chat');
  const [continuousMode, setContinuousMode] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [latestCaption, setLatestCaption] = useState('');
  const [pendingPrompt, setPendingPrompt] = useState('');
  const titleRef = useRef(null);
  const greetingSpokenRef = useRef(false);
  const chatBoxRef = useRef(null);

  const userScopeId = historyService.getScopeId(user, isLoggedIn);
  const voiceEnabled = preferences?.voice_enabled ?? true;
  const saveHistory = preferences?.save_history ?? true;
  const preferredLanguage = preferences?.language || 'en';

  // [FULLSTACK-WIRE]: Clear router location.state (and fetch from Supabase if only conversationId was passed)
  useEffect(() => {
    const targetId = location.state?.conversationId;
    const passedConv = location.state?.conversation;
    if (!targetId && !passedConv) return;

    if (!passedConv && targetId) {
      historyService
        .fetchConversationById(targetId, { userId: userScopeId, isLoggedIn })
        .then((conv) => {
          if (conv) {
            setRestoredConversation(conv);
            setStarted(true);
            setPanels(conv.cards || []);
          }
        });
    }
    navigate('/', { replace: true, state: null });
  }, [location.state, navigate, userScopeId, isLoggedIn]);

  // Parallax on scroll
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      if (titleRef.current) {
        titleRef.current.style.opacity = Math.max(0, 1 - y / 350);
        titleRef.current.style.transform = `translateY(${y * 0.3}px)`;
      }
    };
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const triggerGreeting = async () => {
    if (greetingSpokenRef.current) return;
    setAutoplayBlocked(false);

    const greetingText = isLoggedIn && user?.name
      ? `Good day, ${user.name}. All systems are standing by. How may I assist you today?`
      : `Hello. I am JARVIS, made by amit rao. your personal AI assistant. You can converse with me as a guest, or sign in to access your saved records.`;

    setLatestCaption(greetingText);

    if (!voiceEnabled) {
      greetingSpokenRef.current = true;
      setState('idle');
      return;
    }

    setState('speaking');

    await voiceService.speak({
      text: greetingText,
      preferredLang: preferredLanguage,
      onStart: () => {
        greetingSpokenRef.current = true;
        setState('speaking');
      },
      onEnd: () => setState('idle'),
      onCancel: () => setState('idle'),
      onError: () => {
        greetingSpokenRef.current = false;
        setState('idle');
        setAutoplayBlocked(true);
      }
    });
  };

  const handleStart = async () => {
    setStarted(true);
    await voiceService.unlockAudio();
    triggerGreeting();
  };

  const handleConsoleClose = useCallback(() => {
    setStarted(false);
    setPanels([]);
    setRestoredConversation(null);
    setLatestCaption('');
    setPendingPrompt('');
    setState('idle');
  }, []);

  const handleFollowUp = (prompt) => {
    if (chatBoxRef.current?.sendPrompt) {
      chatBoxRef.current.sendPrompt(prompt);
    }
  };

  const handleQuickDirective = async (prompt) => {
    if (!prompt) return;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    await voiceService.unlockAudio();
    if (started && chatBoxRef.current?.sendPrompt) {
      chatBoxRef.current.sendPrompt(prompt);
    } else {
      greetingSpokenRef.current = true;
      setPendingPrompt(prompt);
      setStarted(true);
    }
  };

  const handlePendingPromptHandled = useCallback(() => {
    setPendingPrompt('');
  }, []);

  const statusLabel = state === 'happy' || state === 'alert' ? `speaking • ${state}` : state;

  return (
    <div className="flex-1 bg-[#080808] text-[#F5F5F5] font-sans">
      <main className="relative flex min-h-[88vh] flex-col items-center justify-between overflow-hidden py-8">
        
        {/* Layer 1: Three.js ambient aura */}
        <div
          className={`absolute left-1/2 top-[38%] h-[26rem] w-[44rem] max-w-full -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl transition-colors duration-1000 ${glowColor[state]}`}
        />

        {/* Layer 2: PROTECTED THREE.JS PARTICLE CANVAS */}
        <div className="absolute inset-0 pointer-events-none">
          <ParticleField state={state} />
        </div>

        {/* Mode Selector & Status Ribbon */}
        <div className="relative z-20 flex items-center gap-3 px-4">
          <div className="flex items-center gap-1 bg-[#101010] border border-[#292929] rounded-full p-1 text-xs">
            <button
              type="button"
              onClick={() => setOperatingMode('voice-chat')}
              className={`px-3 py-1 rounded-full font-medium transition-colors ${
                operatingMode === 'voice-chat'
                  ? 'bg-[#141414] text-[#F5F5F5] border border-[#383838]'
                  : 'text-[#737373] hover:text-[#A3A3A3]'
              }`}
            >
              Voice + Chat
            </button>
            <button
              type="button"
              onClick={() => setOperatingMode('voice-only')}
              className={`px-3 py-1 rounded-full font-medium transition-colors ${
                operatingMode === 'voice-only'
                  ? 'bg-[#141414] text-[#F5F5F5] border border-[#383838]'
                  : 'text-[#737373] hover:text-[#A3A3A3]'
              }`}
            >
              Voice Only
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#101010] border border-[#292929] text-[11px] text-[#A3A3A3]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E5484D] animate-pulse"></span>
            <span className="uppercase tracking-wider font-mono">{statusLabel}</span>
          </div>
        </div>

        {/* Desktop Side Bento HUD */}
        <div className="absolute bottom-10 right-4 top-24 z-20 hidden w-[27rem] overflow-y-auto lg:block lg:right-6 xl:right-8 xl:w-[32rem]">
          <HoloPanel panels={panels} onFollowUp={handleFollowUp} />
        </div>

        {/* Layer 4: Title & Subtitle */}
        <div ref={titleRef} className="relative z-10 px-4 text-center mt-4">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl text-[#F5F5F5]">
            {isLoggedIn && user?.name ? `Welcome, ${user.name}` : "Hello, I'm JARVIS"}
          </h1>
          <p className="mt-2 text-xs text-[#A3A3A3] sm:text-sm tracking-wide">
            {isLoggedIn
              ? 'Authorized Intelligence Console • Systems Online'
              : 'Guest Mode Active • Sign in to save dialogues'}
          </p>

          {/* Autoplay Unblock Banner */}
          {autoplayBlocked && (
            <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#2A1415] border border-[#5A2326] text-xs text-[#F05B60]">
              <span>Audio autoplay blocked by browser policy.</span>
              <button
                type="button"
                onClick={triggerGreeting}
                className="underline font-semibold hover:text-white"
              >
                Enable Voice
              </button>
            </div>
          )}
        </div>

        {/* Layer 5: Interactive Assistant Console */}
        <div
          className={`relative z-20 flex w-full flex-col items-center gap-4 px-4 transition-[padding] duration-500 ${
            panels.length > 0 ? 'lg:pr-[29rem] xl:pr-[34rem]' : ''
          }`}
        >
          {started ? (
            <div className="flex w-full justify-center">
              <ChatBox
                key={restoredConversation?.id || 'live'}
                ref={chatBoxRef}
                onState={setState}
                onClose={handleConsoleClose}
                onPanel={setPanels}
                operatingMode={operatingMode}
                continuousMode={continuousMode}
                onToggleContinuous={() => setContinuousMode(!continuousMode)}
                onLatestUtterance={setLatestCaption}
                latestCaption={latestCaption}
                initialConversation={restoredConversation}
                pendingPrompt={pendingPrompt}
                onPendingPromptHandled={handlePendingPromptHandled}
                userId={userScopeId}
                isLoggedIn={isLoggedIn}
                saveHistory={saveHistory}
                voiceEnabled={voiceEnabled}
                preferredLanguage={preferredLanguage}
              />
            </div>
          ) : (
            <button
              onClick={handleStart}
              className="rounded-full border border-[#292929] bg-[#141414] px-10 py-3 text-sm font-semibold tracking-wider text-[#F5F5F5] hover:border-[#E5484D] hover:shadow-[0_0_20px_rgba(229,72,77,0.25)] transition-all"
            >
              Initialize Assistant
            </button>
          )}

          {/* Mobile & Tablet Results Panel */}
          {panels.length > 0 && (
            <div className="w-full max-w-2xl lg:hidden mt-2">
              <HoloPanel panels={panels} onFollowUp={handleFollowUp} />
            </div>
          )}
        </div>
      </main>

      {/* Supporting Lower Page */}
      <Sections isLoggedIn={isLoggedIn} onSelectPrompt={handleQuickDirective} />
    </div>
  );
}
