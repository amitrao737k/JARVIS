import { useState, useRef, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import HoloPanel from '../component/HoloPanel';
import SpatialCardDeck from '../component/SpatialCardDeck';
import CornerChatDrawer from '../component/CornerChatDrawer';
import Sections from '../component/Sections';
import { voiceEngine, GREETINGS } from '../services/voiceEngine';
import { streamChatMessage } from '../services/chatService';
import { historyService } from '../services/historyService';
import { memoryService } from '../services/memoryService';
import {
  fetchHostCapabilities,
  tryUniversalBrowserAction,
  executeClientAction,
} from '../services/clientActionService';
import { inferShapeFromPrompt } from '../constants/shapes';

// [HUD-POLISH]: Two-Stage Home — Stage 1 Scroll Editorial Landing -> Stage 2 Arc-Reactor Spatial AI Cockpit
// [JARVIS-V2-FINAL]: Visible Amber/Obsidian Top Header, Ultra-Transparent Command Dock + Inline Input, Default Hindi Male Voice (hi-IN-MadhurNeural) with English Screen Text, and Universal Cross-Device Actions
function stripMarkdownForCaption(raw = '') {
  return String(raw || '')
    .replace(/```[\s\S]*?```/g, '[code snippet]')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^(?:-{3,}|\*{3,}|_{3,})\s*$/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export default function Home({
  isLoggedIn = false,
  user = null,
  preferences = { theme: 'dark', language: 'en', voice_enabled: true, save_history: true },
  aiMode = false,
  setAiMode,
  assistantState = 'idle',
  setAssistantState,
  setAutoShapeHint,
  setAudioLevel,
}) {
  const location = useLocation();
  const navigate = useNavigate();

  const [restoredConversation, setRestoredConversation] = useState(() => {
    if (location.state?.conversation) return location.state.conversation;
    const targetId = location.state?.conversationId;
    if (targetId) return historyService.getConversationById(targetId);
    return !isLoggedIn ? memoryService.loadGuestActiveSession() : null;
  });

  const [voiceLang, setVoiceLang] = useState(() => voiceEngine.getVoiceLang()); // Defaults strictly to 'hi'
  const [textLang, setTextLang] = useState(() => voiceEngine.getTextLang()); // Defaults strictly to 'en'
  const [voiceMuted, setVoiceMuted] = useState(() => !(preferences?.voice_enabled ?? true));
  const [speechSupported] = useState(() => voiceEngine.isSpeechRecognitionSupported());
  const [memories, setMemories] = useState(() => memoryService.getMemories());
  const [sessionSummary, setSessionSummary] = useState(() => memoryService.getSessionSummary());
  const [activeArtifact, setActiveArtifact] = useState(() => memoryService.getActiveArtifact());
  const [recenterVersion, setRecenterVersion] = useState(0);

  const [conversationId, setConversationId] = useState(
    () => restoredConversation?.id || `conv-${Date.now()}`
  );
  const [messages, setMessages] = useState(() => {
    if (restoredConversation?.messages?.length > 0) {
      return restoredConversation.messages;
    }
    return [{ role: 'jarvis', text: GREETINGS[voiceEngine.getTextLang()] }];
  });
  const [panels, setPanels] = useState(() => restoredConversation?.cards || []);
  const [expandedCard, setExpandedCard] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const [inlineDraft, setInlineDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [streamingReply, setStreamingReply] = useState('');
  const [streamingTier, setStreamingTier] = useState('GEMINI');
  const [caption, setCaption] = useState(null); // { speaker: 'YOU' | 'JARVIS', text: string }
  const [micError, setMicError] = useState('');
  const [pendingPrompt, setPendingPrompt] = useState('');
  const [isLocalHost] = useState(() => {
    if (typeof window === 'undefined') return false;
    const host = window.location.hostname;
    return host === 'localhost' || host === '127.0.0.1';
  });
  const [isMacHost, setIsMacHost] = useState(() => {
    if (typeof window === 'undefined') return false;
    const host = window.location.hostname;
    return host === 'localhost' || host === '127.0.0.1';
  });

  const parallaxLeftRef = useRef(null);
  const parallaxRightRef = useRef(null);
  const heroTitleRef = useRef(null);
  const inlineInputRef = useRef(null);
  const captionTimerRef = useRef(null);
  const bootTimerRef = useRef(null);

  const voiceLangRef = useRef(voiceLang);
  const textLangRef = useRef(textLang);
  const voiceMutedRef = useRef(voiceMuted);
  const drawerOpenRef = useRef(drawerOpen);
  const messagesRef = useRef(messages);
  const panelsRef = useRef(panels);
  const streamingTierRef = useRef(streamingTier);
  const suppressAutoListenRef = useRef(false);
  const startListeningRef = useRef(null);
  const sendPromptRef = useRef(null);

  const userScopeId = historyService.getScopeId(user, isLoggedIn);
  const saveHistory = preferences?.save_history ?? true;
  const isLight = preferences?.theme === 'light';

  useEffect(() => {
    voiceLangRef.current = voiceLang;
  }, [voiceLang]);

  useEffect(() => {
    textLangRef.current = textLang;
  }, [textLang]);

  useEffect(() => {
    voiceMutedRef.current = voiceMuted;
    voiceEngine.setMuted(voiceMuted);
  }, [voiceMuted]);

  useEffect(() => {
    drawerOpenRef.current = drawerOpen;
  }, [drawerOpen]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    panelsRef.current = panels;
  }, [panels]);

  useEffect(() => {
    streamingTierRef.current = streamingTier;
  }, [streamingTier]);

  // [JARVIS-V2-FINAL-DEPLOY]: Probe /api/health so remote Vercel / Windows / mobile visitors auto-enable browser-native actions
  useEffect(() => {
    let cancelled = false;
    fetchHostCapabilities().then((cap) => {
      if (!cancelled && cap.ok) {
        setIsMacHost(Boolean(cap.macHost) && isLocalHost);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isLocalHost]);

  // [JARVIS-V2-MEMORY-EDGE]: Persist active guest session across page reloads when logged out
  useEffect(() => {
    if (!isLoggedIn && saveHistory && messages.length > 0) {
      memoryService.saveGuestActiveSession({
        id: conversationId,
        messages,
        cards: panels,
      });
    }
  }, [isLoggedIn, saveHistory, conversationId, messages, panels]);

  // Auto-focus inline command bar if browser lacks SpeechRecognition (e.g., Firefox)
  useEffect(() => {
    if (aiMode && !speechSupported) {
      inlineInputRef.current?.focus();
    }
  }, [aiMode, speechSupported]);

  const showFloatingCaption = useCallback((speaker, text, autoFadeMs = 0) => {
    if (captionTimerRef.current) clearTimeout(captionTimerRef.current);
    if (!text) {
      setCaption(null);
      return;
    }
    setCaption({ speaker, text });
    if (autoFadeMs > 0) {
      captionTimerRef.current = setTimeout(() => {
        setCaption(null);
      }, autoFadeMs);
    }
  }, []);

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
            setConversationId(conv.id);
            setMessages(conv.messages || []);
            setPanels(conv.cards || []);
            setAiMode?.(true);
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

  // [JARVIS-V2-COCKPIT]: Instant <10ms STOP Kill-Switch (halting stream, TTS fetches, Web Audio, speechSynthesis & mic)
  const handleStopAll = useCallback(() => {
    suppressAutoListenRef.current = true;
    if (bootTimerRef.current) clearTimeout(bootTimerRef.current);
    if (captionTimerRef.current) clearTimeout(captionTimerRef.current);
    voiceEngine.stopAll();
    setBusy(false);
    setIsSpeaking(false);
    setIsListening(false);
    setStreamingReply('');
    setAudioLevel?.(0);
    setAssistantState?.('STANDBY');
    setCaption(null);
  }, [setAssistantState, setAudioLevel]);

  // [JARVIS-V2-FINAL]: Start hands-free SpeechRecognition with 1150ms auto-silence submission
  const startMicCapture = useCallback(
    (langOverride) => {
      if (voiceEngine.isSpeaking) {
        voiceEngine.stopAudioOnly();
      }
      suppressAutoListenRef.current = false;
      setMicError('');

      const activeLang = langOverride || voiceLangRef.current;
      const started = voiceEngine.startListening({
        lang: activeLang,
        onTranscript: ({ interim, final }) => {
          const liveText = `${final || ''} ${interim || ''}`.trim();
          if (liveText) {
            showFloatingCaption('YOU', liveText, 0);
          }
        },
        onError: (evt) => {
          setIsListening(false);
          setAssistantState?.('STANDBY');
          if (evt?.error === 'not-allowed') {
            setMicError('Microphone permission denied');
          } else if (evt?.error === 'not-supported') {
            setMicError('SpeechRecognition unsupported in this browser');
          }
        },
        onEnd: (finalTranscript) => {
          setIsListening(false);
          const trimmedFinal = String(finalTranscript || '').trim();
          if (trimmedFinal) {
            sendPromptRef.current?.(trimmedFinal);
          } else if (!voiceEngine.isSpeaking) {
            setAssistantState?.('STANDBY');
            showFloatingCaption(null, '', 0);
          }
        },
      });

      if (started) {
        setIsListening(true);
        setAssistantState?.('LISTENING');
      }
    },
    [setAssistantState, showFloatingCaption]
  );

  useEffect(() => {
    startListeningRef.current = startMicCapture;
  }, [startMicCapture]);

  // Wire voiceEngine callbacks for real-time audio amplitude, spoken captions, STOP & hands-free loop
  useEffect(() => {
    if (!aiMode) return undefined;

    voiceEngine.setCallbacks({
      onAudioLevel: (lvl) => setAudioLevel?.(lvl),
      onSpeakingStart: () => {
        setIsSpeaking(true);
        setAssistantState?.('SPEAKING');
      },
      onSentenceStart: (sentence) => {
        showFloatingCaption('JARVIS', sentence, 0);
      },
      onQueueComplete: () => {
        setIsSpeaking(false);
        setAudioLevel?.(0);
        setCaption((prev) => {
          if (prev?.text) {
            if (captionTimerRef.current) clearTimeout(captionTimerRef.current);
            captionTimerRef.current = setTimeout(() => setCaption(null), 3200);
          }
          return prev;
        });
        if (!suppressAutoListenRef.current) {
          setTimeout(() => {
            if (!suppressAutoListenRef.current && !voiceEngine.isSpeaking) {
              startListeningRef.current?.();
            }
          }, 180);
        } else {
          setAssistantState?.('STANDBY');
        }
      },
      onCancel: () => {
        setIsSpeaking(false);
        setIsListening(false);
        setAudioLevel?.(0);
        setAssistantState?.('STANDBY');
      },
    });

    return () => {
      voiceEngine.setCallbacks({
        onAudioLevel: null,
        onSentenceStart: null,
        onSpeakingStart: null,
        onQueueComplete: null,
        onCancel: null,
      });
    };
  }, [aiMode, setAssistantState, setAudioLevel, showFloatingCaption]);

  // Bind Escape key globally in Cockpit for instant <10ms STOP when no modal is open
  useEffect(() => {
    if (!aiMode) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !expandedCard) {
        handleStopAll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [aiMode, expandedCard, handleStopAll]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (bootTimerRef.current) clearTimeout(bootTimerRef.current);
      if (captionTimerRef.current) clearTimeout(captionTimerRef.current);
      voiceEngine.stopAll();
    };
  }, []);

  // [JARVIS-V2-FINAL]: Universal browser client fallback for battery/device telemetry or remote Vercel clients
  // [JARVIS-V2-FINAL-DEPLOY]: Delegates full remote browser deep links, calendar .ics, and telemetry cleanly via tryUniversalBrowserAction
  const tryClientActionFastPath = useCallback(
    async (text) => {
      return tryUniversalBrowserAction(text, { macHostAvailable: isMacHost });
    },
    [isMacHost]
  );

  // [JARVIS-V2-COCKPIT]: Primary streaming send handler (Universal Client / Zero-API / Single-Pass Tools / SSE tokens + decoupled Hindi voice)
  const handleSendPrompt = useCallback(
    async (rawText) => {
      const text = String(rawText || '').trim();
      if (!text || busy) return;

      suppressAutoListenRef.current = false;
      voiceEngine.stopListening();
      voiceEngine.stopAudioOnly();
      await voiceEngine.unlockAudio();

      const activeVoiceLang = voiceLangRef.current;
      const activeTextLang = textLangRef.current;
      const sameLanguage = activeVoiceLang === activeTextLang;

      const promptShape = inferShapeFromPrompt(text);
      setAutoShapeHint?.(promptShape);

      // [JARVIS-V2-MEMORY-EDGE]: Handle explicit "remember that ..." / "forget ..." memory triggers locally (0 Gemini calls)
      const memDirective = memoryService.processExplicitMemoryCommand(text);
      if (memDirective) {
        const nextUserMessages = [
          ...messagesRef.current,
          { id: `msg-u-${Date.now()}`, role: 'user', text },
        ];
        let confirmEn;
        let confirmHi;
        if (memDirective.action === 'remember') {
          if (memDirective.blocked || !memDirective.ok) {
            confirmEn = memDirective.error || 'I blocked saving sensitive credentials into memory.';
            confirmHi = 'माफ़ कीजिए, पासवर्ड या एपीआई की मेमोरी में सेव नहीं किया जा सकता।';
          } else {
            confirmEn = `Understood. I will remember: "${memDirective.entry.fact}".`;
            confirmHi = 'ठीक है, मैंने इसे आपकी मेमोरी में याद रख लिया है।';
            setMemories(memoryService.getMemories());
            memoryService.syncMemoriesToSupabase({ userId: userScopeId, isLoggedIn });
          }
        } else {
          setMemories(memDirective.memories);
          memoryService.syncMemoriesToSupabase({ userId: userScopeId, isLoggedIn });
          confirmEn =
            memDirective.removedCount > 0
              ? `Done. Removed ${memDirective.removedCount} matching memory ${memDirective.removedCount === 1 ? 'entry' : 'entries'}.`
              : `No saved memory matched "${memDirective.query}".`;
          confirmHi =
            memDirective.removedCount > 0
              ? 'ठीक है, मैंने वह जानकारी मेमोरी से हटा दी है।'
              : 'उससे जुड़ी कोई मेमोरी नहीं मिली।';
        }

        const displayReply = activeTextLang === 'hi' ? confirmHi : confirmEn;
        const spokenReply = activeVoiceLang === 'hi' ? confirmHi : confirmEn;
        const finalMsgs = [
          ...nextUserMessages,
          { id: `msg-j-${Date.now()}`, role: 'jarvis', text: displayReply, tier: 'MEMORY' },
        ];
        setMessages(finalMsgs);
        showFloatingCaption('JARVIS', displayReply, voiceMutedRef.current ? 3500 : 0);
        if (!voiceMutedRef.current) {
          voiceEngine.speakFullText(spokenReply, activeVoiceLang, { emitCaption: sameLanguage });
        } else {
          setAssistantState?.('STANDBY');
        }
        return;
      }

      // Lightweight automatic extraction from natural user statements
      const extracted = memoryService.extractImplicitMemories(text);
      if (extracted.length > 0) {
        setMemories(memoryService.getMemories());
        memoryService.syncMemoriesToSupabase({ userId: userScopeId, isLoggedIn });
      }

      // Tier 1: 8-message rolling verbatim window + 4-bullet summary of earlier turns
      const { rollingWindow, sessionSummary: nextSummary } =
        memoryService.buildRollingWindowAndSummary(messagesRef.current, conversationId);
      setSessionSummary(nextSummary);

      // Tier 2 & 3 context
      const currentMemories = memoryService.getMemories();
      const currentArtifact = memoryService.getActiveArtifact();

      const nextUserMessages = [
        ...messagesRef.current,
        { id: `msg-u-${Date.now()}`, role: 'user', text },
      ];
      setMessages(nextUserMessages);
      setBusy(true);
      setStreamingReply('');
      setStreamingTier('GEMINI');
      setAssistantState?.('THINKING');
      showFloatingCaption('YOU', text, 0);

      historyService.saveConversation({
        id: conversationId,
        messages: nextUserMessages,
        cards: panelsRef.current,
        userId: userScopeId,
        isLoggedIn,
        saveHistory,
      });

      // Universal client device/battery telemetry & remote browser fast path
      const clientFastResult = await tryClientActionFastPath(text);
      if (clientFastResult) {
        const updatedPanels = [clientFastResult.card, ...panelsRef.current].slice(0, 4);
        setPanels(updatedPanels);
        const finalMsgs = [
          ...nextUserMessages,
          { id: `msg-j-${Date.now()}`, role: 'jarvis', text: clientFastResult.reply, tier: 'LOCAL 0ms' },
        ];
        setMessages(finalMsgs);
        setBusy(false);
        showFloatingCaption('JARVIS', clientFastResult.reply, voiceMutedRef.current ? 3500 : 0);

        if (!voiceMutedRef.current) {
          const spoken =
            activeVoiceLang === 'hi'
              ? 'डिवाइस बैटरी और नेटवर्क की जानकारी आपकी स्क्रीन पर दिखा दी गई है।'
              : clientFastResult.reply;
          voiceEngine.speakFullText(spoken, activeVoiceLang, { emitCaption: sameLanguage });
        } else {
          setAssistantState?.('STANDBY');
        }
        return;
      }

      const sseController = new AbortController();
      voiceEngine.registerStreamAbort(sseController);

      let accumulatedReply = '';
      let streamMood = 'neutral';
      let latestPanels = panelsRef.current;

      try {
        await streamChatMessage({
          message: text,
          history: rollingWindow,
          memories: currentMemories,
          sessionSummary: nextSummary,
          lastGeneratedArtifact: currentArtifact,
          voiceLang: activeVoiceLang,
          textLang: activeTextLang,
          sessionId: conversationId,
          signal: sseController.signal,
          onMeta: (meta) => {
            if (!sseController.signal.aborted) {
              const modeUpper = String(meta?.mode || '').toUpperCase();
              const nextTier = modeUpper.includes('ZERO-API') || modeUpper.includes('LOCAL') ? 'LOCAL 0ms' : 'GEMINI';
              setStreamingTier(nextTier);
              streamingTierRef.current = nextTier;
              setAssistantState?.('THINKING');
            }
          },
          onToken: (tokenText) => {
            if (sseController.signal.aborted || !tokenText) return;
            accumulatedReply += tokenText;
            setStreamingReply(accumulatedReply);
            showFloatingCaption('JARVIS', accumulatedReply, 0);

            // When spoken voice & screen text share language, stream TTS tokens live (<400ms)
            if (sameLanguage && !voiceMutedRef.current) {
              voiceEngine.enqueueTokens(tokenText, activeVoiceLang, true);
            }
          },
          onCards: ({ panels: incomingPanels = [], mood = 'neutral' }) => {
            if (sseController.signal.aborted) return;
            streamMood = mood;
            if (Array.isArray(incomingPanels) && incomingPanels.length > 0) {
              const incomingTitles = new Set(
                incomingPanels.map((c) => (c.title || '').trim().toLowerCase()).filter(Boolean)
              );
              const incomingIds = new Set(incomingPanels.map((c) => c.id).filter(Boolean));
              const retained = panelsRef.current.filter(
                (c) => !incomingIds.has(c.id) && !incomingTitles.has((c.title || '').trim().toLowerCase())
              );
              latestPanels = [...incomingPanels, ...retained].slice(0, 4);
              setPanels(latestPanels);

              // Auto-execute client_action card payloads on cross-device browser clients
              incomingPanels.forEach((p) => {
                if (p?.category === 'client_action' && p?.clientAction) {
                  executeClientAction(p.clientAction).catch(() => {});
                }
              });
            }
          },
          onDone: ({ fullReply, speechText, mood, mode }) => {
            if (sseController.signal.aborted) return;
            const resolvedReply = (accumulatedReply || fullReply || 'All systems nominal.').trim();
            const resolvedMood = mood || streamMood || 'neutral';
            const modeUpper = String(mode || '').toUpperCase();
            const resolvedTier =
              modeUpper.includes('ZERO-API') || modeUpper.includes('LOCAL')
                ? 'LOCAL 0ms'
                : streamingTierRef.current || 'GEMINI';

            if (!voiceMutedRef.current) {
              if (sameLanguage) {
                voiceEngine.flushQueue(activeVoiceLang, true);
              } else {
                const spokenPayload = (speechText || resolvedReply).trim();
                showFloatingCaption('JARVIS', resolvedReply, 0);
                voiceEngine.speakFullText(spokenPayload, activeVoiceLang, { emitCaption: false });
              }
            } else {
              showFloatingCaption('JARVIS', resolvedReply, 3500);
              setAssistantState?.(
                resolvedMood === 'happy' || resolvedMood === 'alert' ? resolvedMood : 'STANDBY'
              );
            }

            const refinedShape = inferShapeFromPrompt(text, resolvedReply, resolvedMood);
            if (refinedShape) setAutoShapeHint?.(refinedShape);

            // Track Tier-3 active artifact whenever JARVIS outputs code or a workspace file
            const extractedArtifact = memoryService.extractArtifactFromTurn(
              resolvedReply,
              latestPanels,
              text
            );
            if (extractedArtifact) {
              setActiveArtifact(extractedArtifact);
            }

            const finalMessages = [
              ...nextUserMessages,
              { id: `msg-j-${Date.now()}`, role: 'jarvis', text: resolvedReply, tier: resolvedTier },
            ];
            setMessages(finalMessages);
            setStreamingReply('');
            setBusy(false);

            if (!drawerOpenRef.current) {
              setUnreadCount((c) => c + 1);
            }

            historyService.saveConversation({
              id: conversationId,
              messages: finalMessages,
              cards: latestPanels,
              userId: userScopeId,
              isLoggedIn,
              saveHistory,
            });
          },
          onError: (streamErr) => {
            throw streamErr;
          },
        });
      } catch (err) {
        if (sseController.signal.aborted || err?.name === 'AbortError') {
          setBusy(false);
          setStreamingReply('');
          return;
        }
        const errText = err?.message || 'Unable to reach JARVIS backend.';
        const errMessages = [
          ...nextUserMessages,
          { id: `msg-err-${Date.now()}`, role: 'jarvis', text: errText },
        ];
        setMessages(errMessages);
        setStreamingReply('');
        setBusy(false);
        setAssistantState?.('alert');
        showFloatingCaption('JARVIS', errText, 4000);
        setTimeout(() => {
          if (!voiceEngine.isSpeaking) setAssistantState?.('STANDBY');
        }, 1800);
      } finally {
        voiceEngine.registerStreamAbort(null);
      }
    },
    [
      busy,
      conversationId,
      isLoggedIn,
      saveHistory,
      setAssistantState,
      setAutoShapeHint,
      showFloatingCaption,
      tryClientActionFastPath,
      userScopeId,
    ]
  );

  useEffect(() => {
    sendPromptRef.current = handleSendPrompt;
  }, [handleSendPrompt]);

  // Execute quick directive from Stage 1 Landing cards once aiMode mounts
  useEffect(() => {
    if (aiMode && pendingPrompt) {
      const promptToRun = pendingPrompt;
      const timer = setTimeout(() => {
        setPendingPrompt('');
        handleSendPrompt(promptToRun);
      }, 150);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [aiMode, pendingPrompt, handleSendPrompt]);

  // [JARVIS-V2-FINAL]: Boot pulse + English screen greeting with default authoritative Hindi male voice -> auto-listen
  const handleStartAiMode = async () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    suppressAutoListenRef.current = false;
    setAiMode?.(true);
    await voiceEngine.unlockAudio();

    const activeVoice = voiceEngine.getVoiceLang();
    const activeText = voiceEngine.getTextLang();
    const screenGreeting = GREETINGS[activeText] || GREETINGS.en;
    const spokenGreeting = GREETINGS[activeVoice] || GREETINGS.hi;

    setAssistantState?.('BOOTING');
    showFloatingCaption('JARVIS', screenGreeting, 0);

    if (bootTimerRef.current) clearTimeout(bootTimerRef.current);
    bootTimerRef.current = setTimeout(() => {
      if (!voiceMutedRef.current) {
        voiceEngine.speakFullText(spokenGreeting, activeVoice, {
          emitCaption: activeVoice === activeText,
        });
      } else {
        setAssistantState?.('STANDBY');
        showFloatingCaption('JARVIS', screenGreeting, 3200);
      }
    }, 650);
  };

  const handleExitAiMode = useCallback(() => {
    handleStopAll();
    setAiMode?.(false);
    setPanels([]);
    setExpandedCard(null);
    setDrawerOpen(false);
    setUnreadCount(0);
    setRestoredConversation(null);
    setPendingPrompt('');
    setAutoShapeHint?.(null);
    setAssistantState?.('idle');
  }, [handleStopAll, setAiMode, setAssistantState, setAutoShapeHint]);

  const handleNewChat = () => {
    handleStopAll();
    const nextId = `conv-${Date.now()}`;
    setConversationId(nextId);
    setMessages([{ role: 'jarvis', text: GREETINGS[textLangRef.current] }]);
    setPanels([]);
    setUnreadCount(0);
    memoryService.clearSessionSummary();
    setSessionSummary('');
    if (!isLoggedIn) {
      memoryService.clearGuestActiveSession();
    }
  };

  const handleAddMemoryItem = ({ category, fact }) => {
    const res = memoryService.addMemory({ category, fact });
    if (res.ok) {
      setMemories(memoryService.getMemories());
      memoryService.syncMemoriesToSupabase({ userId: userScopeId, isLoggedIn });
    }
    return res;
  };

  const handleDeleteMemoryItem = (id) => {
    const next = memoryService.deleteMemory(id);
    setMemories(next);
    memoryService.syncMemoriesToSupabase({ userId: userScopeId, isLoggedIn });
  };

  const handleClearMemoryItems = () => {
    memoryService.clearMemories();
    setMemories([]);
    memoryService.syncMemoriesToSupabase({ userId: userScopeId, isLoggedIn });
  };

  const handleToggleMic = async () => {
    if (!speechSupported) {
      inlineInputRef.current?.focus();
      return;
    }
    await voiceEngine.unlockAudio();
    if (isListening) {
      suppressAutoListenRef.current = true;
      voiceEngine.stopListening();
      setIsListening(false);
      setAssistantState?.('STANDBY');
      showFloatingCaption(null, '', 0);
      return;
    }
    if (busy || isSpeaking) {
      handleStopAll();
    }
    startMicCapture(voiceLang);
  };

  const handleToggleMute = () => {
    const nextMuted = !voiceMuted;
    setVoiceMuted(nextMuted);
    voiceEngine.setMuted(nextMuted);
    if (nextMuted) {
      setIsSpeaking(false);
      if (!busy && !isListening) setAssistantState?.('STANDBY');
    }
  };

  const handleToggleVoiceLanguage = async () => {
    const nextLang = voiceLang === 'hi' ? 'en' : 'hi';
    setVoiceLang(nextLang);
    voiceEngine.setVoiceLang(nextLang);

    const wasListening = isListening;
    voiceEngine.stopAudioOnly();
    voiceEngine.stopListening();
    setIsSpeaking(false);
    setIsListening(false);

    if (wasListening) {
      startMicCapture(nextLang);
    } else if (!voiceMutedRef.current) {
      await voiceEngine.unlockAudio();
      const screenNotice =
        textLang === 'hi'
          ? nextLang === 'hi'
            ? 'हिंदी आवाज़ सक्रिय है।'
            : 'अंग्रेजी आवाज़ सक्रिय है।'
          : nextLang === 'hi'
          ? 'Hindi neural voice active.'
          : 'British English voice active.';
      const spokenNotice =
        nextLang === 'hi'
          ? 'हिंदी आवाज़ सक्रिय है। बताइए, क्या मदद करूँ?'
          : 'British English voice active. Standing by.';
      showFloatingCaption('JARVIS', screenNotice, 3000);
      voiceEngine.speakFullText(spokenNotice, nextLang, { emitCaption: false });
    }
  };

  const handleToggleTextLang = () => {
    const nextText = textLang === 'en' ? 'hi' : 'en';
    setTextLang(nextText);
    voiceEngine.setTextLang(nextText);
  };

  const handleInlineSubmit = (e) => {
    e.preventDefault();
    const trimmed = inlineDraft.trim();
    if (!trimmed || busy) return;
    setInlineDraft('');
    handleSendPrompt(trimmed);
  };

  const handleQuickDirective = async (prompt) => {
    if (!prompt) return;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    await voiceEngine.unlockAudio();
    if (aiMode) {
      handleSendPrompt(prompt);
    } else {
      setPendingPrompt(prompt);
      setAiMode?.(true);
    }
  };

  const handleDismissCard = (cardToDismiss) => {
    setPanels((prev) =>
      prev.filter(
        (c) =>
          (c.id && c.id !== cardToDismiss.id) ||
          (!c.id && c.title !== cardToDismiss.title)
      )
    );
  };

  const handleDrawerToggle = (open) => {
    setDrawerOpen(open);
    if (open) setUnreadCount(0);
  };

  const handleScrollToFeatures = () => {
    const target = document.getElementById('features-showcase');
    target?.scrollIntoView({ behavior: 'smooth' });
  };

  const stopEnabled = busy || isSpeaking || Boolean(streamingReply);

  const normalizedUpperState = String(assistantState || 'STANDBY').toUpperCase();
  const displayStatus =
    normalizedUpperState === 'IDLE' ? 'STANDBY' : normalizedUpperState;
  const statusDotClass =
    displayStatus === 'LISTENING'
      ? 'bg-sky-300'
      : displayStatus === 'SPEAKING' || displayStatus === 'BOOTING'
      ? 'bg-amber-400'
      : displayStatus === 'THINKING'
      ? 'bg-amber-200'
      : displayStatus === 'ALERT'
      ? 'bg-rose-400'
      : 'bg-emerald-400';

  // =========================================================================
  // STAGE 2: ARC-REACTOR SPATIAL HOLOGRAPHIC COCKPIT
  // =========================================================================
  if (aiMode) {
    return (
      <div className="relative h-screen w-screen overflow-hidden font-sans select-none">
        {/* 1. [JARVIS-V2-FINAL]: Sleek Ultra-Sheer Top Main HUD Header */}
        <header
          className={`fixed top-0 inset-x-0 z-30 h-14 px-4 sm:px-6 flex items-center justify-between backdrop-blur-xl border-b ${
            isLight
              ? 'bg-white/60 border-amber-500/20 text-neutral-900'
              : 'bg-black/20 border-amber-400/15 text-slate-100'
          }`}
        >
          {/* Left Brand Identity */}
          <div className="flex flex-col">
            <span
              className={`font-display tracking-[0.28em] font-semibold text-xs sm:text-sm ${
                isLight ? 'text-amber-700' : 'text-amber-300/95'
              }`}
            >
              J.A.R.V.I.S.
            </span>
            <span className="text-[9px] font-mono tracking-[0.2em] text-cyan-300/75 uppercase hidden sm:block">
              MARK II • SPATIAL OS v2.0
            </span>
          </div>

          {/* Center Holographic Status & Execution Mode Pills */}
          <div className="flex items-center gap-2">
            <div
              className={`flex items-center gap-2 rounded-full px-3 py-1 border text-[10px] font-mono tracking-wider uppercase ${
                isLight
                  ? 'bg-white/70 border-amber-500/25 text-neutral-800'
                  : 'bg-[#070b14]/50 border-amber-400/25 text-slate-200'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${statusDotClass}`} />
              <span>ONLINE • {displayStatus}</span>
            </div>

            <span
              className={`hidden md:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 border text-[10px] font-mono tracking-wider uppercase ${
                isMacHost
                  ? 'border-amber-400/30 bg-amber-400/10 text-amber-200'
                  : 'border-cyan-400/30 bg-cyan-500/10 text-cyan-200'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isMacHost ? 'bg-amber-400' : 'bg-cyan-400'
                }`}
              />
              {isMacHost ? 'LOCAL MAC HOST' : 'CLOUD / UNIVERSAL'}
            </span>
          </div>

          {/* Right Minimal Utility Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {panels.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setRecenterVersion((v) => v + 1)}
                  title="Recenter floating 3D cards into perimeter slots"
                  className="px-2.5 py-1 rounded-xl border border-amber-400/20 bg-[#070b14]/30 hover:border-amber-400/45 text-[10px] font-mono uppercase tracking-wider text-amber-200 transition-colors cursor-pointer"
                >
                  Recenter
                </button>
                <button
                  type="button"
                  onClick={() => setPanels([])}
                  title="Clear floating holo-cards"
                  className="px-2.5 py-1 rounded-xl border border-amber-400/20 bg-[#070b14]/30 hover:border-amber-400/45 text-[10px] font-mono uppercase tracking-wider text-slate-200 transition-colors cursor-pointer"
                >
                  Clear ({panels.length})
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={voiceMuted ? 'Unmute voice' : 'Mute voice'}
              title={voiceMuted ? 'Unmute voice' : 'Mute voice'}
              className="w-8 h-8 rounded-xl border border-amber-400/20 bg-[#070b14]/30 hover:border-amber-400/45 flex items-center justify-center text-xs text-slate-200 transition-colors cursor-pointer"
            >
              {voiceMuted ? '🔇' : '🔊'}
            </button>

            <button
              type="button"
              onClick={handleExitAiMode}
              title="Exit cockpit & view navigation"
              className="flex items-center gap-1.5 rounded-xl border border-amber-400/20 bg-[#070b14]/30 hover:border-amber-400/45 px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-slate-200 transition-colors cursor-pointer"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-300/90" />
              <span className="hidden sm:inline">{isLoggedIn && user?.name ? user.name : 'GUEST'}</span>
              <span className="text-slate-400">×</span>
            </button>
          </div>
        </header>

        {/* 2. Mid-Air Translucent 3D Holographic Cards (4 Perimeter Slots) */}
        <SpatialCardDeck
          cards={panels}
          recenterVersion={recenterVersion}
          onExpand={setExpandedCard}
          onFollowUp={(p) => handleSendPrompt(p)}
          onDismissCard={handleDismissCard}
          theme={isLight ? 'light' : 'dark'}
        />

        {/* Shared Rich Card Reader Modal */}
        <HoloPanel
          panels={panels}
          showWings={false}
          externalExpandedCard={expandedCard}
          onCloseExternal={() => setExpandedCard(null)}
          onFollowUp={(p) => handleSendPrompt(p)}
        />

        {/* 3. Subtle Floating Subtitle Caption Beneath Centered Arc-Reactor Core */}
        {(caption?.text || micError) && (
          <div className="pointer-events-none fixed bottom-24 left-1/2 -translate-x-1/2 z-20 w-[calc(100vw-2rem)] max-w-xl text-center">
            <div
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs sm:text-sm backdrop-blur-2xl border shadow-lg ${
                isLight
                  ? 'bg-white/75 border-amber-500/25 text-neutral-900'
                  : 'bg-[#070b14]/32 border-amber-400/20 text-slate-100'
              }`}
            >
              {micError ? (
                <span className="text-rose-300 font-mono text-xs">{micError}</span>
              ) : (
                <>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-amber-300 font-semibold shrink-0">
                    {caption.speaker}
                  </span>
                  <span className="line-clamp-2 leading-snug">
                    {stripMarkdownForCaption(caption.text)}
                  </span>
                </>
              )}
            </div>
          </div>
        )}

        {/* 4. [JARVIS-V2-FINAL]: Unified Ultra-Transparent Bottom Command & Chat Dock */}
        <div className="fixed bottom-5 inset-x-0 z-30 flex flex-col sm:flex-row items-center sm:items-end justify-between gap-2.5 px-4 sm:px-6 pointer-events-none">
          {/* Left Spacer balancing Corner Drawer so Command Dock sits dead-center on desktop */}
          <div className="hidden lg:block w-36 shrink-0" />

          {/* Center Floating Command Dock with Gradient Prismatic Border & Focus Ring */}
          <div
            className={`pointer-events-auto rounded-2xl p-[1px] max-w-full transition-all duration-200 ${
              isListening
                ? 'bg-gradient-to-r from-amber-400/60 via-cyan-400/60 to-amber-400/60 shadow-[0_0_28px_rgba(34,211,238,0.22)]'
                : 'bg-gradient-to-r from-amber-400/25 via-cyan-400/25 to-amber-400/25 focus-within:from-amber-400/55 focus-within:via-cyan-400/55 focus-within:to-amber-400/55 focus-within:shadow-[0_0_28px_rgba(245,158,11,0.2)]'
            }`}
          >
            <form
              onSubmit={handleInlineSubmit}
              className={`flex items-center gap-1.5 sm:gap-2 rounded-2xl px-2.5 sm:px-3 py-2 backdrop-blur-2xl shadow-[0_8px_32px_rgba(0,0,0,0.45)] max-w-full ${
                isLight
                  ? 'bg-white/85 text-neutral-900'
                  : 'bg-[#060913]/80 text-slate-100'
              }`}
            >
              {/* Mic / Hands-Free Button */}
              <button
                type="button"
                onClick={handleToggleMic}
                disabled={!speechSupported}
                title={
                  !speechSupported
                    ? 'Voice input unsupported in this browser'
                    : isListening
                    ? 'Stop Listening'
                    : 'Speak (Hands-Free)'
                }
                aria-label="Toggle microphone"
                className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all shrink-0 ${
                  !speechSupported
                    ? 'border-white/10 bg-white/5 text-slate-500 opacity-45 cursor-not-allowed'
                    : isListening
                    ? 'border-cyan-400/75 bg-cyan-400/15 text-cyan-300 ring-2 ring-cyan-400/40 animate-pulse cursor-pointer'
                    : 'border-amber-400/25 bg-white/5 hover:border-cyan-400/45 text-slate-200 cursor-pointer'
                }`}
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.8}
                    d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"
                  />
                </svg>
              </button>

              {/* Quick Inline Command Input */}
              <input
                ref={inlineInputRef}
                type="text"
                value={inlineDraft}
                onChange={(e) => {
                  setInlineDraft(e.target.value);
                  if (voiceEngine.isSpeaking) {
                    voiceEngine.stopAudioOnly();
                    setIsSpeaking(false);
                  }
                }}
                placeholder={speechSupported ? 'Ask JARVIS or speak...' : 'Voice input unsupported — type command...'}
                className={`font-sans bg-transparent text-sm w-40 sm:w-56 md:w-72 focus:outline-none ${
                  isLight
                    ? 'text-neutral-900 placeholder-neutral-500'
                    : 'text-slate-100 placeholder-slate-400/65'
                }`}
              />

              {/* Subtle Send (↵) Icon */}
              <button
                type="submit"
                disabled={!inlineDraft.trim() || busy}
                title="Send command"
                aria-label="Send inline command"
                className="w-8 h-8 rounded-xl border border-amber-400/25 bg-gradient-to-br from-amber-500/20 to-cyan-500/15 hover:from-amber-500/30 hover:to-cyan-500/25 disabled:opacity-35 text-amber-200 text-xs font-mono flex items-center justify-center transition-all shrink-0 cursor-pointer"
              >
                ↵
              </button>

              {/* Minimal STOP Kill-Switch (<10ms, bound to Esc) */}
              <button
                type="button"
                onClick={handleStopAll}
                disabled={!stopEnabled}
                title="Stop streaming & speech immediately (Esc)"
                className={`border border-rose-400/35 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20 rounded-xl px-3 py-1.5 text-xs font-mono flex items-center gap-1.5 transition-all shrink-0 ${
                  stopEnabled ? 'opacity-100 cursor-pointer' : 'opacity-40 cursor-not-allowed'
                }`}
              >
                <span className="w-2 h-2 rounded-xs bg-rose-300" />
                <span className="hidden sm:inline">STOP</span>
              </button>

              {/* Voice Mute Toggle */}
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={voiceMuted ? 'Unmute audio' : 'Mute audio'}
                title={voiceMuted ? 'Unmute audio' : 'Mute audio'}
                className="w-9 h-9 rounded-xl border border-amber-400/20 bg-white/5 hover:border-cyan-400/45 flex items-center justify-center text-sm transition-colors shrink-0 cursor-pointer"
              >
                {voiceMuted ? '🔇' : '🔊'}
              </button>

              {/* Voice Language Pill (Default VOICE: HI) */}
              <button
                type="button"
                onClick={handleToggleVoiceLanguage}
                title="Switch spoken voice language (Hindi Male / British English)"
                className="px-2.5 py-1.5 rounded-xl border border-amber-400/25 bg-amber-400/10 hover:bg-amber-400/20 text-[11px] font-mono text-amber-200 transition-colors shrink-0 cursor-pointer"
              >
                VOICE: {voiceLang === 'hi' ? 'HI' : 'EN'}
              </button>
            </form>
          </div>

          {/* Bottom-Right Corner Chat History Drawer */}
          <CornerChatDrawer
            messages={messages}
            streamingReply={streamingReply}
            streamingTier={streamingTier}
            unreadCount={unreadCount}
            busy={busy}
            textLang={textLang}
            onToggleTextLang={handleToggleTextLang}
            isOpen={drawerOpen}
            onToggleOpen={handleDrawerToggle}
            onSendMessage={handleSendPrompt}
            onInputInterrupt={() => {
              if (voiceEngine.isSpeaking) {
                voiceEngine.stopAudioOnly();
                setIsSpeaking(false);
              }
            }}
            onNewChat={handleNewChat}
            onExitAiMode={handleExitAiMode}
            memories={memories}
            sessionSummary={sessionSummary}
            activeArtifact={activeArtifact}
            onAddMemory={handleAddMemoryItem}
            onDeleteMemory={handleDeleteMemoryItem}
            onClearMemories={handleClearMemoryItems}
            theme={isLight ? 'light' : 'dark'}
          />
        </div>
      </div>
    );
  }

  // [HUD-POLISH]: Explicit high-contrast surface classes for the 4 Stage 1 perimeter parallax cards
  const parallaxCardClass = isLight
    ? 'rounded-2xl border border-neutral-200/80 bg-white/85 backdrop-blur-xl p-4 shadow-lg'
    : 'rounded-2xl border border-amber-400/20 bg-[#070b14]/55 backdrop-blur-xl p-4 shadow-xl';

  const parallaxTitleClass = isLight
    ? 'text-xs font-semibold text-neutral-900 mt-1'
    : 'text-xs font-semibold text-slate-100 mt-1';

  const parallaxDescClass = isLight
    ? 'text-[11px] text-neutral-600 mt-1 leading-relaxed'
    : 'text-[11px] text-slate-400 mt-1 leading-relaxed';

  // =========================================================================
  // STAGE 1: SCROLL-DRIVEN EDITORIAL LANDING PAGE
  // =========================================================================
  return (
    <div className="relative w-full font-sans">
      <section className="relative min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center px-4 py-16 overflow-hidden">
        {/* Perimeter Floating HUD Cards (Left) */}
        <div
          ref={parallaxLeftRef}
          className="hidden lg:flex flex-col gap-4 absolute left-8 top-28 z-10 w-64 pointer-events-none"
        >
          <div className={`${parallaxCardClass} animate-float-slow`}>
            <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400 font-semibold">
              Neural Voice
            </span>
            <p className={parallaxTitleClass}>Hindi Male • English Text</p>
            <p className={parallaxDescClass}>
              hi-IN-MadhurNeural authoritative voice with crisp English HUD telemetry.
            </p>
          </div>
          <div className={`${parallaxCardClass} ml-6`}>
            <span
              className={`text-[10px] font-mono uppercase tracking-wider font-semibold ${
                isLight ? 'text-sky-700' : 'text-sky-300'
              }`}
            >
              3D Spatial Core
            </span>
            <p className={parallaxTitleClass}>28 Audio-Synced Formations</p>
          </div>
        </div>

        {/* Perimeter Floating HUD Cards (Right) */}
        <div
          ref={parallaxRightRef}
          className="hidden lg:flex flex-col gap-4 absolute right-8 bottom-24 z-10 w-64 pointer-events-none"
        >
          <div className={`${parallaxCardClass} mr-6`}>
            <span
              className={`text-[10px] font-mono uppercase tracking-wider font-semibold ${
                isLight ? 'text-emerald-700' : 'text-emerald-400'
              }`}
            >
              Cross-Device PWA
            </span>
            <p className={parallaxTitleClass}>Mac Host + Universal Client</p>
          </div>
          <div className={`${parallaxCardClass} animate-float-slow`}>
            <span
              className={`text-[10px] font-mono uppercase tracking-wider font-semibold ${
                isLight ? 'text-amber-700' : 'text-amber-300'
              }`}
            >
              Spatial Holo-Deck
            </span>
            <p className={parallaxTitleClass}>Draggable 3D Glass Cards</p>
            <p className={parallaxDescClass}>
              macOS inside-app actions, code blocks, cinema posters &amp; live search readers.
            </p>
          </div>
        </div>

        {/* Center Hero Typography + Prominent START AI MODE Button */}
        <div ref={heroTitleRef} className="relative z-20 max-w-3xl text-center">
          <div
            className={`inline-flex items-center gap-2 rounded-full border backdrop-blur-xl px-4 py-1.5 text-[11px] font-mono uppercase tracking-widest mb-6 ${
              isLight
                ? 'border-neutral-200/90 bg-white/85 text-neutral-700 shadow-sm'
                : 'border-amber-400/20 bg-[#070b14]/60 text-slate-300'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
            <span>
              {isLoggedIn && user?.name
                ? `Welcome, ${user.name} • Systems Online`
                : 'Personal AI Assistant • Guest & Cloud Ready'}
            </span>
          </div>

          <h1
            className={`text-4xl sm:text-6xl md:text-7xl font-bold tracking-tight leading-[1.05] ${
              isLight ? 'text-neutral-900' : 'text-slate-100'
            }`}
          >
            {isLoggedIn && user?.name ? (
              <>
                Welcome, <span className="text-amber-400">{user.name}</span>
              </>
            ) : (
              <>
                J.A.R.V.I.S. <span className="text-amber-400">SPATIAL OS</span>
              </>
            )}
          </h1>

          <p
            className={`mt-5 text-sm sm:text-base max-w-xl mx-auto leading-relaxed ${
              isLight ? 'text-neutral-600' : 'text-slate-400'
            }`}
          >
            An Arc-Reactor Spatial AI Cockpit powered by real-time SSE streaming, authoritative Hindi &amp; English neural voice, draggable holographic cards, and universal cross-device actions.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleStartAiMode}
              className="rounded-full border border-amber-400/45 bg-amber-400/15 hover:bg-amber-400/25 px-9 py-3.5 text-xs sm:text-sm font-semibold uppercase tracking-widest text-amber-200 shadow-[0_0_30px_rgba(245,158,11,0.22)] hover:scale-[1.02] transition-all cursor-pointer backdrop-blur-xl"
            >
              Start AI Mode
            </button>

            <button
              type="button"
              onClick={handleScrollToFeatures}
              className={`rounded-full border backdrop-blur-xl px-6 py-3.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                isLight
                  ? 'border-neutral-300 bg-white/85 text-neutral-900 hover:border-neutral-400 shadow-sm'
                  : 'border-white/15 bg-[#070b14]/60 text-slate-100 hover:border-amber-400/40'
              }`}
            >
              Explore Features ↓
            </button>
          </div>
        </div>

        {/* Scroll Indicator */}
        <div
          className={`absolute bottom-6 left-1/2 -translate-x-1/2 text-[10px] font-mono uppercase tracking-widest ${
            isLight ? 'text-neutral-500' : 'text-slate-500'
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
