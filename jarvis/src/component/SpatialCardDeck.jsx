import { useState, useRef, useEffect, useCallback } from 'react';
import AdaptiveResultCard from './AdaptiveResultCard';

// [JARVIS-V2-COCKPIT]: Four perimeter spatial slots keeping centered 3D Core, Top Header (h-14), and Bottom Dock unobstructed
// [JARVIS-V2-FINAL]: Harmonized glass accents to Amber-Gold + Platinum-Cyan
// [JARVIS-V2-MEMORY-EDGE]: Added strict viewport coordinate clamping on pointer release & resize + Recenter slot reset
const SLOT_POSITIONS = [
  { id: 'top-left', label: 'TL', style: { top: '4.5rem', left: '1.25rem' } },
  { id: 'top-right', label: 'TR', style: { top: '4.5rem', right: '1.25rem' } },
  { id: 'bottom-left', label: 'BL', style: { bottom: '6rem', left: '1.25rem' } },
  { id: 'bottom-right', label: 'BR', style: { bottom: '6rem', right: '1.25rem' } },
];

function getCardKey(card, idx) {
  return card?.id || `${card?.title || 'card'}-${idx}`;
}

function clampCoordinateDelta(rect, currentDx = 0, currentDy = 0, viewport = { width: 1280, height: 800 }) {
  if (!rect) return { dx: currentDx, dy: currentDy };
  const minX = 16;
  const maxX = Math.max(minX, viewport.width - rect.width - 16);
  const minY = 68;
  const maxY = Math.max(minY, viewport.height - rect.height - 88);

  const clampedLeft = Math.min(Math.max(rect.left, minX), maxX);
  const clampedTop = Math.min(Math.max(rect.top, minY), maxY);

  return {
    dx: Math.round(currentDx + (clampedLeft - rect.left)),
    dy: Math.round(currentDy + (clampedTop - rect.top)),
  };
}

export default function SpatialCardDeck({
  cards = [],
  onExpand,
  onFollowUp,
  onDismissCard,
  recenterVersion = 0,
  theme = 'dark',
}) {
  const isLight = theme === 'light';
  const [layoutMap, setLayoutMap] = useState({});
  const [topZ, setTopZ] = useState(25);
  const [tiltState, setTiltState] = useState({ key: null, rx: 0, ry: 0 });
  const [draggingKey, setDraggingKey] = useState(null);
  const dragSessionRef = useRef(null);
  const cardElRefs = useRef({});

  const visibleCards = Array.isArray(cards) ? cards.slice(0, 4) : [];

  const getOffset = useCallback(
    (key) => {
      const entry = layoutMap[key];
      const stale = entry?.recenterVersion !== recenterVersion;
      return {
        dx: stale ? 0 : entry?.dx || 0,
        dy: stale ? 0 : entry?.dy || 0,
        zIndex: entry?.zIndex || 22,
      };
    },
    [layoutMap, recenterVersion]
  );

  // Re-clamp cards inside viewport bounds whenever window resizes
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onResize = () => {
      setLayoutMap((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const [cardKey, el] of Object.entries(cardElRefs.current)) {
          if (!el) continue;
          const entry = prev[cardKey];
          if (!entry || entry.recenterVersion !== recenterVersion) continue;
          const rect = el.getBoundingClientRect();
          const clamped = clampCoordinateDelta(rect, entry.dx || 0, entry.dy || 0, {
            width: window.innerWidth,
            height: window.innerHeight,
          });
          if (clamped.dx !== (entry.dx || 0) || clamped.dy !== (entry.dy || 0)) {
            changed = true;
            next[cardKey] = { ...entry, dx: clamped.dx, dy: clamped.dy };
          }
        }
        return changed ? next : prev;
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [recenterVersion]);

  if (!Array.isArray(cards) || cards.length === 0) return null;

  const getSlotIndex = (key, fallbackIdx) => {
    const entry = layoutMap[key];
    if (!entry || entry.recenterVersion !== recenterVersion) {
      return fallbackIdx % 4;
    }
    return typeof entry.slotIndex === 'number' ? entry.slotIndex : fallbackIdx % 4;
  };

  const bringToFront = (key, fallbackIdx) => {
    const nextZ = topZ + 1;
    setTopZ(nextZ);
    const currentOffset = getOffset(key);
    setLayoutMap((prev) => ({
      ...prev,
      [key]: {
        slotIndex: getSlotIndex(key, fallbackIdx),
        recenterVersion,
        dx: currentOffset.dx,
        dy: currentOffset.dy,
        zIndex: nextZ,
      },
    }));
    return nextZ;
  };

  const handleSwapSlot = (e, cardKey, fallbackIdx) => {
    e.stopPropagation();
    const currentSlot = getSlotIndex(cardKey, fallbackIdx);
    const targetSlot = (currentSlot + 1) % 4;
    const nextZ = topZ + 1;
    setTopZ(nextZ);

    setLayoutMap((prev) => {
      const next = { ...prev };
      visibleCards.forEach((otherCard, otherIdx) => {
        const otherKey = getCardKey(otherCard, otherIdx);
        if (otherKey === cardKey) return;
        const otherEntry = prev[otherKey];
        const otherSlot =
          otherEntry && otherEntry.recenterVersion === recenterVersion && typeof otherEntry.slotIndex === 'number'
            ? otherEntry.slotIndex
            : otherIdx % 4;
        if (otherSlot === targetSlot) {
          next[otherKey] = {
            ...(otherEntry || {}),
            recenterVersion,
            slotIndex: currentSlot,
            dx: 0,
            dy: 0,
          };
        }
      });

      next[cardKey] = {
        ...(prev[cardKey] || {}),
        recenterVersion,
        slotIndex: targetSlot,
        dx: 0,
        dy: 0,
        zIndex: nextZ,
      };
      return next;
    });
  };

  const handlePointerDown = (e, cardKey, fallbackIdx) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest('button, a, input, textarea, pre, code')) return;

    const currentOffset = getOffset(cardKey);
    bringToFront(cardKey, fallbackIdx);
    setDraggingKey(cardKey);

    dragSessionRef.current = {
      key: cardKey,
      fallbackIdx,
      startX: e.clientX,
      startY: e.clientY,
      originDx: currentOffset.dx,
      originDy: currentOffset.dy,
    };

    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore synthetic pointer events
    }
  };

  const handlePointerMove = (e, cardKey) => {
    const drag = dragSessionRef.current;
    if (drag && drag.key === cardKey) {
      const nextDx = drag.originDx + (e.clientX - drag.startX);
      const nextDy = drag.originDy + (e.clientY - drag.startY);
      setLayoutMap((prev) => ({
        ...prev,
        [cardKey]: {
          slotIndex: prev[cardKey]?.recenterVersion === recenterVersion && typeof prev[cardKey]?.slotIndex === 'number'
            ? prev[cardKey].slotIndex
            : drag.fallbackIdx % 4,
          recenterVersion,
          zIndex: prev[cardKey]?.zIndex || 30,
          dx: nextDx,
          dy: nextDy,
        },
      }));
      return;
    }

    // Subtle 3D perspective tilt on pointer hover
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = (e.clientY - rect.top) / rect.height - 0.5;
    setTiltState({
      key: cardKey,
      rx: Number((-relY * 8).toFixed(2)),
      ry: Number((relX * 8).toFixed(2)),
    });
  };

  const handlePointerUp = (e, cardKey, fallbackIdx) => {
    if (dragSessionRef.current?.key === cardKey) {
      dragSessionRef.current = null;
      setDraggingKey(null);
      try {
        e.currentTarget.releasePointerCapture?.(e.pointerId);
      } catch {
        // Ignore release errors
      }

      // Clamp card strictly inside [16, innerWidth - width - 16] x [68, innerHeight - height - 88]
      const el = cardElRefs.current[cardKey] || e.currentTarget;
      const rect = el?.getBoundingClientRect?.();
      if (rect && typeof window !== 'undefined') {
        setLayoutMap((prev) => {
          const entry = prev[cardKey] || {};
          const curDx = entry.recenterVersion === recenterVersion ? entry.dx || 0 : 0;
          const curDy = entry.recenterVersion === recenterVersion ? entry.dy || 0 : 0;
          const clamped = clampCoordinateDelta(rect, curDx, curDy, {
            width: window.innerWidth,
            height: window.innerHeight,
          });
          return {
            ...prev,
            [cardKey]: {
              ...entry,
              slotIndex:
                entry.recenterVersion === recenterVersion && typeof entry.slotIndex === 'number'
                  ? entry.slotIndex
                  : fallbackIdx % 4,
              recenterVersion,
              dx: clamped.dx,
              dy: clamped.dy,
            },
          };
        });
      }
    }
  };

  const handlePointerLeave = (cardKey) => {
    if (tiltState.key === cardKey) {
      setTiltState({ key: null, rx: 0, ry: 0 });
    }
  };

  return (
    <>
      {/* Desktop: Four Perimeter 3D Draggable Translucent Holo-Cards */}
      <div className="hidden lg:block pointer-events-none fixed inset-0 z-20 font-sans">
        {visibleCards.map((card, idx) => {
          const cardKey = getCardKey(card, idx);
          const slotIdx = getSlotIndex(cardKey, idx);
          const slot = SLOT_POSITIONS[slotIdx] || SLOT_POSITIONS[0];
          const offset = getOffset(cardKey);
          const isTilted = tiltState.key === cardKey && draggingKey !== cardKey;
          const rx = isTilted ? tiltState.rx : 0;
          const ry = isTilted ? tiltState.ry : 0;

          return (
            <div
              key={cardKey}
              ref={(el) => {
                if (el) cardElRefs.current[cardKey] = el;
                else delete cardElRefs.current[cardKey];
              }}
              onPointerDown={(e) => handlePointerDown(e, cardKey, idx)}
              onPointerMove={(e) => handlePointerMove(e, cardKey)}
              onPointerUp={(e) => handlePointerUp(e, cardKey, idx)}
              onPointerCancel={(e) => handlePointerUp(e, cardKey, idx)}
              onPointerLeave={() => handlePointerLeave(cardKey)}
              style={{
                ...slot.style,
                zIndex: offset.zIndex,
                background: isLight ? 'rgba(255, 255, 255, 0.52)' : 'rgba(5, 8, 15, 0.24)',
                backdropFilter: 'blur(22px)',
                WebkitBackdropFilter: 'blur(22px)',
                border: '1px solid rgba(251, 191, 36, 0.24)',
                boxShadow:
                  '0 12px 36px rgba(0, 0, 0, 0.42), 0 0 22px rgba(245, 158, 11, 0.08)',
                transform: `translate3d(${offset.dx}px, ${offset.dy}px, 0) perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg)`,
                transition:
                  draggingKey === cardKey
                    ? 'none'
                    : 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease',
              }}
              className="pointer-events-auto fixed w-72 xl:w-80 rounded-2xl p-3.5 cursor-grab active:cursor-grabbing select-none"
            >
              {/* Compact Translucent Holo Card Header (Drag Handle + Swap + Expand + Close) */}
              <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-amber-400/15">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
                  <span
                    className={`text-[10px] font-mono uppercase tracking-wider truncate ${
                      isLight ? 'text-amber-800 font-semibold' : 'text-amber-200/90'
                    }`}
                  >
                    {slot.label} • {card.tag || card.category || 'HOLO'}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => handleSwapSlot(e, cardKey, idx)}
                    title="Swap screen corner slot"
                    aria-label="Swap card slot"
                    className="w-6 h-6 rounded-lg border border-amber-400/25 bg-amber-400/10 hover:bg-amber-400/20 text-amber-200 text-xs flex items-center justify-center transition-colors"
                  >
                    ⇄
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onExpand?.(card);
                    }}
                    title="Expand full reader"
                    aria-label="Expand card reader"
                    className="w-6 h-6 rounded-lg border border-sky-300/25 bg-sky-300/10 hover:bg-sky-300/20 text-sky-200 text-[11px] flex items-center justify-center transition-colors"
                  >
                    ⤢
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDismissCard?.(card);
                    }}
                    title="Dismiss card"
                    aria-label="Dismiss card"
                    className="w-6 h-6 rounded-lg border border-white/15 bg-black/25 hover:border-rose-400/40 hover:bg-rose-500/20 text-slate-300 hover:text-rose-200 text-xs flex items-center justify-center transition-colors"
                  >
                    ×
                  </button>
                </div>
              </div>

              <div className="max-h-[29vh] overflow-y-auto pr-0.5 jarvis-scroll">
                <AdaptiveResultCard
                  card={card}
                  variant="holo"
                  compactActionBar
                  onSelect={() => onExpand?.(card)}
                  onFollowUp={onFollowUp}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Mobile / Tablet: Non-blocking Horizontal Translucent Rail cleanly above Bottom Command Dock */}
      <div className="lg:hidden fixed bottom-24 left-3 right-3 z-20 pointer-events-none font-sans">
        <div className="pointer-events-auto flex gap-3 overflow-x-auto pb-1 scrollbar-thin">
          {visibleCards.map((card, idx) => {
            const cardKey = getCardKey(card, idx);
            return (
              <div
                key={`mob-${cardKey}`}
                style={{
                  background: isLight ? 'rgba(255, 255, 255, 0.52)' : 'rgba(5, 8, 15, 0.28)',
                  backdropFilter: 'blur(22px)',
                  WebkitBackdropFilter: 'blur(22px)',
                  border: '1px solid rgba(251, 191, 36, 0.24)',
                }}
                className="w-72 shrink-0 rounded-2xl p-3 shadow-xl"
              >
                <div className="flex items-center justify-between gap-2 pb-1.5 mb-2 border-b border-amber-400/15">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-amber-200/90 truncate">
                    {card.tag || card.category || 'HOLO'}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onExpand?.(card)}
                      className="px-1.5 py-0.5 rounded border border-sky-300/25 bg-sky-300/10 text-sky-200 text-[10px]"
                    >
                      ⤢
                    </button>
                    <button
                      type="button"
                      onClick={() => onDismissCard?.(card)}
                      className="px-1.5 py-0.5 rounded border border-white/15 text-slate-300 hover:text-rose-200 text-[11px]"
                    >
                      ×
                    </button>
                  </div>
                </div>
                <AdaptiveResultCard
                  card={card}
                  variant="holo"
                  compactActionBar
                  onSelect={() => onExpand?.(card)}
                  onFollowUp={onFollowUp}
                />
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
