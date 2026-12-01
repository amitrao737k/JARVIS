import { useState, useRef, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ChatBox from '../component/ChatBox';
import HoloPanel from '../component/HoloPanel';
import Sections from '../component/Sections';
import { voiceService } from '../services/voiceService';
import { historyService } from '../services/historyService';
import { getShapeLabel } from '../constants/shapes';

// [HUD-POLISH]: Two-Stage Home — Stage 1 Scroll Editorial Landing (Light-mode contrast fixed) -> Stage 2 Clean AI Workspace
export default function Home({
  isLoggedIn = false,
  user = null,
  preferences = { theme: 'dark', language: 'en', voice_enabled: true, save_history: true },
  aiMode = false,
  setAiMode,
  assistantState = 'idle',
  setAssistantState,
  selectedShape = 'auto',
  autoShapeHint = null,
  setAutoShapeHint,
}) {
  const location = useLocation();
  const navigate = useNavigate();

  const [restoredConversation, setRestoredConversation] = useState(() => {
    if (location.state?.conversation) return location.state.conversation;
    const targetId = location.state?.conversationId;
    return targetId ? historyService.getConversationById(targetId) : null;
  });
  const [panels, setPanels] = useState(() => restoredConversation?.cards || []);
  const [continuousMode, setContinuousMode] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState('');

  const parallaxLeftRef = useRef(null);
  const parallaxRightRef = useRef(null);
  const heroTitleRef = useRef(null);
  const greetingSpokenRef = useRef(false);
  const chatBoxRef = useRef(null);

  const userScopeId = historyService.getScopeId(user, isLoggedIn);
  const voiceEnabled = preferences?.voice_enabled ?? true;
  const saveHistory = preferences?.save_history ?? true;
  const preferredLanguage = preferences?.language || 'en';
  const isLight = preferences?.theme === 'light';

  // Restore saved conversation from History navigation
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
            setAiMode?.(true);
            setPanels(conv.cards || []);
          }
        });
    } else if (passedConv) {
      setAiMode?.(true);
    }
    navigate('/', { replace: true, state: null });
  }, [location.state, navigate, userScopeId, isLoggedIn, setAiMode]);

  // Stage 1 Scroll Parallax for hero headline and perimeter preview cards
  useEffect(() => {
    if (aiMode) return undefined;
    const onScroll = () => {
      const y = window.scrollY;
      if (heroTitleRef.current) {
        heroTitleRef.current.style.opacity = Math.max(0, 1 - y / 420);
        heroTitleRef.current.style.transform = `translateY(${y * 0.22}px)`;
      }
      if (parallaxLeftRef.current) {
        parallaxLeftRef.current.style.transform = `translateY(${-y * 0.18}px)`;
      }
      if (parallaxRightRef.current) {
        parallaxRightRef.current.style.transform = `translateY(${y * 0.14}px)`;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [aiMode]);

  const triggerGreeting = async () => {
    if (greetingSpokenRef.current) return;
    setAutoplayBlocked(false);

    const greetingText = isLoggedIn && user?.name
      ? `Good day, ${user.name}. All systems are standing by. How may I assist you today?`
      : `Hello. I am JARVIS, made by amit rao. your personal AI assistant. You can converse with me as a guest, or sign in to access your saved records.`;

    if (!voiceEnabled) {
      greetingSpokenRef.current = true;
      setAssistantState?.('idle');
      return;
    }

    setAssistantState?.('speaking');

    await voiceService.speak({
      text: greetingText,
      preferredLang: preferredLanguage,
      onStart: () => {
        greetingSpokenRef.current = true;
        setAssistantState?.('speaking');
      },
      onEnd: () => setAssistantState?.('idle'),
      onCancel: () => setAssistantState?.('idle'),
      onError: () => {
        greetingSpokenRef.current = false;
        setAssistantState?.('idle');
        setAutoplayBlocked(true);
      },
    });
  };

  // Transition Stage 1 -> Stage 2 AI Workspace
  const handleStartAiMode = async () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setAiMode?.(true);
    await voiceService.unlockAudio();
    triggerGreeting();
  };

  // Exit Stage 2 AI Workspace back to Stage 1 Editorial Landing
  const handleExitAiMode = useCallback(() => {
    voiceService.stopListening();
    voiceService.stopSpeaking();
    setAiMode?.(false);
    setPanels([]);
    setRestoredConversation(null);
    setPendingPrompt('');
    setAutoShapeHint?.(null);
    setAssistantState?.('idle');
  }, [setAiMode, setAutoShapeHint, setAssistantState]);

  const handleFollowUp = (prompt) => {
    if (chatBoxRef.current?.sendPrompt) {
      chatBoxRef.current.sendPrompt(prompt);
    }
  };

  const handleQuickDirective = async (prompt) => {
    if (!prompt) return;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    await voiceService.unlockAudio();
    if (aiMode && chatBoxRef.current?.sendPrompt) {
      chatBoxRef.current.sendPrompt(prompt);
    } else {
      greetingSpokenRef.current = true;
      setPendingPrompt(prompt);
      setAiMode?.(true);
    }
  };

  const handlePendingPromptHandled = useCallback(() => {
    setPendingPrompt('');
  }, []);

  const handleScrollToFeatures = () => {
    const target = document.getElementById('features-showcase');
    target?.scrollIntoView({ behavior: 'smooth' });
  };

  const statusLabel =
    assistantState === 'happy' || assistantState === 'alert'
      ? `speaking • ${assistantState}`
      : assistantState;

  // [HUD-POLISH]: Active detected formation label for the 2nd Sub-Header badge
  const resolvedAutoShapeId =
    assistantState === 'listening'
      ? 'soundwave'
      : assistantState === 'thinking'
      ? autoShapeHint || 'brain'
      : assistantState === 'speaking'
      ? autoShapeHint || 'arc_reactor'
      : assistantState === 'happy'
      ? autoShapeHint || 'supernova'
      : assistantState === 'alert'
      ? 'shield'
      : autoShapeHint || 'flock';

  const formationBadge =
    selectedShape === 'auto'
      ? `Auto → ${getShapeLabel(resolvedAutoShapeId)}`
      : getShapeLabel(selectedShape);

  // =========================================================================
  // STAGE 2: PURE AI WORKSPACE (Decluttered 2nd Sub-Header + Spatial Wings + Wide Frosted Dock)
  // =========================================================================
  if (aiMode) {
    return (
      <div className="relative h-[calc(100vh-3.6rem)] w-full overflow-hidden font-sans">
        
        {/* [HUD-POLISH]: Decluttered 2nd Slim Glass Sub-Header Bar */}
        <div className="relative z-30 mx-auto max-w-7xl px-4 pt-3">
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border backdrop-blur-xl px-4 py-2 shadow-lg ${
              isLight
                ? 'border-black/10 bg-white/75 text-neutral-900'
                : 'border-white/15 bg-[#0a0a0a]/55 text-[#F5F5F5]'
            }`}
          >
            {/* Left: Live Status Indicator + Active 3D Formation Badge */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#101010] border border-[#292929] text-[10px] font-mono uppercase tracking-wider text-[#F5F5F5]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E5484D] animate-pulse" />
                <span>{statusLabel}</span>
              </div>

              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#101010] border border-[#292929] text-[11px] text-[#A3A3A3]">
                <span className="text-[#E5484D]">✦</span>
                <span className="font-mono text-[10px] uppercase tracking-wider">Formation:</span>
                <span className="font-semibold text-[#F5F5F5]">{formationBadge}</span>
              </div>
            </div>

            {/* Right: Loop, New Chat, Exit AI Mode (No Voice-Only or Duplicate Session Log) */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                title="Auto-listen after JARVIS speaks"
                onClick={() => setContinuousMode((prev) => !prev)}
                className={`px-3 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                  continuousMode
                    ? 'bg-[#E5484D]/20 text-[#E5484D] border-[#E5484D]/50'
                    : 'bg-[#101010] text-[#A3A3A3] border-[#292929] hover:text-[#F5F5F5]'
                }`}
              >
                {continuousMode ? 'Loop: On' : 'Loop: Off'}
              </button>

              <button
                type="button"
                onClick={() => chatBoxRef.current?.resetChat?.()}
                className="px-3 py-1 rounded-full text-[11px] font-medium bg-[#101010] text-[#A3A3A3] border border-[#292929] hover:text-[#F5F5F5] transition-colors"
              >
                New Chat
              </button>

              <button
                type="button"
                onClick={handleExitAiMode}
                className="px-3.5 py-1 rounded-full text-[11px] font-semibold bg-[#E5484D] hover:bg-[#F05B60] text-white transition-colors shadow-sm"
              >
                Exit AI Mode
              </button>
            </div>
          </div>

          {autoplayBlocked && (
            <div className="mt-2 mx-auto w-fit flex items-center gap-2 px-3 py-1 rounded-full bg-[#2A1415] border border-[#5A2326] text-[11px] text-[#F05B60]">
              <span>Audio autoplay blocked by browser.</span>
              <button type="button" onClick={triggerGreeting} className="underline font-semibold">
                Enable Voice
              </button>
            </div>
          )}
        </div>

        {/* Non-Overlapping Spatial Left & Right Wings */}
        <HoloPanel panels={panels} onFollowUp={handleFollowUp} />

        {/* Centered Wide Frosted Bottom Command Dock */}
        <ChatBox
          key={restoredConversation?.id || 'live'}
          ref={chatBoxRef}
          onState={setAssistantState}
          onPanel={setPanels}
          continuousMode={continuousMode}
          initialConversation={restoredConversation}
          pendingPrompt={pendingPrompt}
          onPendingPromptHandled={handlePendingPromptHandled}
          onShapeHint={setAutoShapeHint}
          userId={userScopeId}
          isLoggedIn={isLoggedIn}
          saveHistory={saveHistory}
          voiceEnabled={voiceEnabled}
          preferredLanguage={preferredLanguage}
          theme={isLight ? 'light' : 'dark'}
        />
      </div>
    );
  }

  // [HUD-POLISH]: Explicit high-contrast surface classes for the 4 Stage 1 perimeter parallax cards
  const parallaxCardClass = isLight
    ? 'rounded-2xl border border-neutral-200/80 bg-white/85 backdrop-blur-xl p-4 shadow-lg'
    : 'rounded-2xl border border-[#292929] bg-[#141414]/70 backdrop-blur-xl p-4 shadow-xl';

  const parallaxTitleClass = isLight
    ? 'text-xs font-semibold text-neutral-900 mt-1'
    : 'text-xs font-semibold text-[#F5F5F5] mt-1';

  const parallaxDescClass = isLight
    ? 'text-[11px] text-neutral-600 mt-1 leading-relaxed'
    : 'text-[11px] text-[#A3A3A3] mt-1 leading-relaxed';

  // =========================================================================
  // STAGE 1: SCROLL-DRIVEN EDITORIAL LANDING PAGE
  // =========================================================================
  return (
    <div className="relative w-full font-sans">
      
      {/* Full-Viewport Hero with Perimeter Parallax HUD Previews */}
      <section className="relative min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center px-4 py-16 overflow-hidden">
        
        {/* Perimeter Floating HUD Cards (Left) */}
        <div
          ref={parallaxLeftRef}
          className="hidden lg:flex flex-col gap-4 absolute left-8 top-28 z-10 w-64 pointer-events-none"
        >
          <div className={`${parallaxCardClass} animate-float-slow`}>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#E5484D] font-semibold">
              Neural Voice
            </span>
            <p className={parallaxTitleClass}>
              English • हिन्दी • Hinglish
            </p>
            <p className={parallaxDescClass}>
              Script-aware Indian neural inflection with instant speech turn-taking.
            </p>
          </div>
          <div className={`${parallaxCardClass} ml-6`}>
            <span className={`text-[10px] font-mono uppercase tracking-wider font-semibold ${isLight ? 'text-sky-700' : 'text-cyan-400'}`}>
              3D Spatial Core
            </span>
            <p className={parallaxTitleClass}>
              28 Chat-Synced Formations
            </p>
          </div>
        </div>

        {/* Perimeter Floating HUD Cards (Right) */}
        <div
          ref={parallaxRightRef}
          className="hidden lg:flex flex-col gap-4 absolute right-8 bottom-24 z-10 w-64 pointer-events-none"
        >
          <div className={`${parallaxCardClass} mr-6`}>
            <span className={`text-[10px] font-mono uppercase tracking-wider font-semibold ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
              Cloud Persistence
            </span>
            <p className={parallaxTitleClass}>
              Supabase PostgreSQL + RLS
            </p>
          </div>
          <div className={`${parallaxCardClass} animate-float-slow`}>
            <span className={`text-[10px] font-mono uppercase tracking-wider font-semibold ${isLight ? 'text-amber-700' : 'text-amber-400'}`}>
              Telemetry Cards
            </span>
            <p className={parallaxTitleClass}>
              Non-Overlapping Wings
            </p>
            <p className={parallaxDescClass}>
              Code blocks, cinema posters, weather &amp; interactive follow-ups.
            </p>
          </div>
        </div>

        {/* Center Hero Typography + Prominent START AI MODE Button */}
        <div ref={heroTitleRef} className="relative z-20 max-w-3xl text-center">
          <div
            className={`inline-flex items-center gap-2 rounded-full border backdrop-blur-xl px-4 py-1.5 text-[11px] font-mono uppercase tracking-widest mb-6 ${
              isLight
                ? 'border-neutral-200/90 bg-white/85 text-neutral-700 shadow-sm'
                : 'border-[#292929] bg-[#141414]/80 text-[#A3A3A3]'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#E5484D] animate-pulse" />
            <span>
              {isLoggedIn && user?.name
                ? `Welcome, ${user.name} • Systems Online`
                : 'Personal AI Assistant • Guest & Cloud Ready'}
            </span>
          </div>

          <h1
            className={`text-4xl sm:text-6xl md:text-7xl font-bold tracking-tight leading-[1.05] ${
              isLight ? 'text-neutral-900' : 'text-[#F5F5F5]'
            }`}
          >
            {isLoggedIn && user?.name ? (
              <>
                Welcome, <span className="text-[#E5484D]">{user.name}</span>
              </>
            ) : (
              <>
                JARVIS <span className="text-[#E5484D]">INTELLIGENCE</span>
              </>
            )}
          </h1>

          <p
            className={`mt-5 text-sm sm:text-base max-w-xl mx-auto leading-relaxed ${
              isLight ? 'text-neutral-600' : 'text-[#A3A3A3]'
            }`}
          >
            A calm, voice-first intelligence workspace powered by Gemini, 28 context-driven 3D particle formations, and spatial adaptive telemetry.
          </p>

          {/* [HUD-POLISH]: Single bold START AI MODE CTA paired with high-contrast Explore Features scroll button */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleStartAiMode}
              className="rounded-full bg-[#E5484D] hover:bg-[#F05B60] px-9 py-3.5 text-xs sm:text-sm font-semibold uppercase tracking-widest text-white shadow-[0_0_30px_rgba(229,72,77,0.4)] hover:scale-[1.02] transition-all cursor-pointer"
            >
              Start AI Mode
            </button>

            <button
              type="button"
              onClick={handleScrollToFeatures}
              className={`rounded-full border backdrop-blur-xl px-6 py-3.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                isLight
                  ? 'border-neutral-300 bg-white/85 text-neutral-900 hover:border-neutral-400 shadow-sm'
                  : 'border-[#292929] bg-[#141414]/80 text-[#F5F5F5] hover:border-[#E5484D]/50'
              }`}
            >
              Explore Features ↓
            </button>
          </div>
        </div>

        {/* Scroll Indicator */}
        <div
          className={`absolute bottom-6 left-1/2 -translate-x-1/2 text-[10px] font-mono uppercase tracking-widest ${
            isLight ? 'text-neutral-500' : 'text-[#737373]'
          }`}
        >
          Scroll to explore ↓
        </div>
      </section>

      {/* Scroll Showcase Sections Below the Fold */}
      <Sections
        isLoggedIn={isLoggedIn}
        onSelectPrompt={handleQuickDirective}
        onStartAiMode={handleStartAiMode}
      />
    </div>
  );
}
