import React, { useState, useRef, useEffect } from 'react';
import ParticleField from '../component/ParticleField';
import ChatBox from '../component/ChatBox';
import HoloPanel from '../component/HoloPanel';
import Sections from '../component/Sections';
import { voiceService } from '../services/voiceService';

const glowColor = {
  idle: 'bg-orange-500/10',
  listening: 'bg-[#E5484D]/15',
  thinking: 'bg-purple-500/10',
  speaking: 'bg-amber-400/10',
  happy: 'bg-emerald-400/10',
  alert: 'bg-red-500/15',
};

export default function Home({ isLoggedIn = false, user = null }) {
  const [state, setState] = useState('idle');
  const [started, setStarted] = useState(false);
  const [panels, setPanels] = useState([]);
  const [operatingMode, setOperatingMode] = useState('voice-chat'); // 'voice-chat' | 'voice-only'
  const [continuousMode, setContinuousMode] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [latestCaption, setLatestCaption] = useState('');
  const titleRef = useRef(null);
  const greetingSpokenRef = useRef(false);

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

  // Personalized voice greeting triggered once on mount or initial user interaction
  const triggerGreeting = async () => {
    if (greetingSpokenRef.current) return;
    greetingSpokenRef.current = true;
    setAutoplayBlocked(false);

    const greetingText = isLoggedIn && user?.name
      ? `Good day, ${user.name}. All systems are standing by. How may I assist you today?`
      : `Hello. I am JARVIS, made by amit rao.  your personal AI assistant. You can converse with me as a guest, or sign in to access your saved records.`;

    setLatestCaption(greetingText);
    setState('speaking');

    await voiceService.speak({
      text: greetingText,
      onStart: () => setState('speaking'),
      onEnd: () => setState('idle'),
      onError: () => {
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
            <span className="uppercase tracking-wider font-mono">{state}</span>
          </div>
        </div>

        {/* Layer 3: Results Sidebar Area */}
        <div className="absolute bottom-10 right-4 top-24 z-20 hidden w-[22rem] overflow-y-auto md:block lg:right-10 lg:w-[26rem]">
          <HoloPanel panels={panels} />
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
            panels.length > 0 ? 'md:pr-[24rem] lg:pr-[28rem]' : ''
          }`}
        >
          {started ? (
            <div className="flex w-full justify-center">
              <ChatBox
                onState={setState}
                onClose={() => setStarted(false)}
                onPanel={setPanels}
                operatingMode={operatingMode}
                continuousMode={continuousMode}
                onToggleContinuous={() => setContinuousMode(!continuousMode)}
                onLatestUtterance={setLatestCaption}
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

          {/* Mobile Results Panel */}
          {panels.length > 0 && (
            <div className="w-full max-w-xl md:hidden mt-2">
              <HoloPanel panels={panels} />
            </div>
          )}
        </div>
      </main>

      {/* Supporting Lower Page */}
      <Sections isLoggedIn={isLoggedIn} />
    </div>
  );
}