import {
  ArrowDownLeft,
  ArrowDownRight,
  ArrowUpLeft,
  ArrowUpRight,
  GripHorizontal,
  Minimize2,
  RotateCcw,
  Unlock,
  X,
} from "lucide-react";
import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { BeginnerWordLookup } from "../data/beginnerStarterData";
import type { ResonantExampleItem } from "../hooks/useGrammarSelection";
import { useI18n } from "../i18n/I18nContext";
import {
  getRevealTargetLanguages,
  getVisibleTargetLanguages,
  type GrammarAnnotation,
} from "../types/linguistics";
import type {
  FloatingCorner,
  InspectorPosition,
} from "../utils/userPreferences";
import { GrammarMarginPanel } from "./margin/GrammarMarginPanel";
import { MarginEmptyState } from "./margin/MarginEmptyState";
import { MobileNoteSummaryBar } from "./margin/MobileNoteSummaryBar";
import { WordLookupMarginPanel } from "./margin/WordLookupMarginPanel";

interface LinguisticMarginRailProps {
  sentenceId?: string | null;
  activeAnnotation: GrammarAnnotation | null;
  activeWordLookup?: BeginnerWordLookup | null;
  scopeCssClass?: string;
  showTranslations: boolean;
  isLocked: boolean;
  resonantExamples?: ReadonlyArray<ResonantExampleItem>;
  onJumpToSpan?: (sentenceId: string, spanId: string) => void;
  onClearLock: () => void;
  onDismiss?: () => void;
  isSpeechSupported?: boolean;
  speakingKey?: string | null;
  onToggleSpeak?: (key: string, text: string) => void;
  positionMode?: InspectorPosition;
  floatingCorner?: FloatingCorner;
  onChangeFloatingCorner?: (corner: FloatingCorner) => void;
  isAnnotationSaved?: boolean;
  onToggleSaveAnnotation?: () => void;
  isWordLookupSaved?: boolean;
  onToggleSaveWordLookup?: () => void;
}

const CORNER_ANCHOR_CLASS: Record<FloatingCorner, string> = {
  "bottom-right": "lg:bottom-6 lg:right-6",
  "top-right": "lg:top-20 lg:right-6",
  "bottom-left": "lg:bottom-6 lg:left-6",
  "top-left": "lg:top-20 lg:left-6",
};

export function LinguisticMarginRail({
  sentenceId,
  activeAnnotation,
  activeWordLookup = null,
  scopeCssClass,
  showTranslations,
  isLocked,
  resonantExamples = [],
  onJumpToSpan,
  onClearLock,
  onDismiss,
  isSpeechSupported = false,
  speakingKey = null,
  onToggleSpeak,
  positionMode = "right",
  floatingCorner = "bottom-right",
  onChangeFloatingCorner,
  isAnnotationSaved = false,
  onToggleSaveAnnotation,
  isWordLookupSaved = false,
  onToggleSaveWordLookup,
}: LinguisticMarginRailProps) {
  const { locale, messages } = useI18n();
  const [revealInFiMode, setRevealInFiMode] = useState(false);
  const [isMobileNoteExpanded, setIsMobileNoteExpanded] = useState(false);
  const [isFloatingMinimized, setIsFloatingMinimized] = useState(false);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const cardScrollRef = useRef<HTMLDivElement | null>(null);
  const mobileNoteContentId = useId();

  const hasAnyActiveContent = Boolean(activeAnnotation || activeWordLookup);
  const isFloatingMode = positionMode === "floating";
  const isFocusMode = positionMode === "focus";
  const isOverlayDesktopMode = isFloatingMode || isFocusMode;

  useEffect(() => {
    setRevealInFiMode(false);
  }, [
    sentenceId,
    activeAnnotation?.spanId,
    activeAnnotation?.finnishFeature,
    activeWordLookup?.surface,
    showTranslations,
    locale,
  ]);

  useEffect(() => {
    if (!hasAnyActiveContent) {
      setIsMobileNoteExpanded(false);
    } else if (isFloatingMinimized) {
      setIsFloatingMinimized(false);
    }
  }, [hasAnyActiveContent, activeAnnotation?.spanId, activeWordLookup?.surface]);

  useEffect(() => {
    setDragOffset({ x: 0, y: 0 });
  }, [floatingCorner, positionMode]);

  // Isolate mouse-wheel scrolling inside the grammar note block on desktop
  useEffect(() => {
    const el = cardScrollRef.current;
    if (!el) return;

    const handleWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return;
      if (
        typeof window !== "undefined" &&
        !window.matchMedia("(min-width: 1024px)").matches
      ) {
        return;
      }
      if (event.deltaY === 0) return;

      let current = event.target as HTMLElement | null;
      while (current && current !== el) {
        const style = window.getComputedStyle(current);
        const overflowY = style.overflowY;
        const isScrollable =
          (overflowY === "auto" || overflowY === "scroll") &&
          current.scrollHeight > current.clientHeight + 1;
        if (isScrollable) {
          const atTop = current.scrollTop <= 0;
          const atBottom =
            current.scrollTop + current.clientHeight >= current.scrollHeight - 1;
          if ((event.deltaY < 0 && !atTop) || (event.deltaY > 0 && !atBottom)) {
            return;
          }
        }
        current = current.parentElement;
      }

      const canScrollEl = el.scrollHeight > el.clientHeight + 1;
      if (!canScrollEl) {
        event.preventDefault();
        return;
      }

      const atTop = el.scrollTop <= 0;
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;

      if ((event.deltaY < 0 && atTop) || (event.deltaY > 0 && atBottom)) {
        event.preventDefault();
        return;
      }

      if (
        (event.deltaY > 0 &&
          el.scrollTop + el.clientHeight + event.deltaY >= el.scrollHeight) ||
        (event.deltaY < 0 && el.scrollTop + event.deltaY <= 0)
      ) {
        event.preventDefault();
        el.scrollTop = Math.max(
          0,
          Math.min(el.scrollHeight - el.clientHeight, el.scrollTop + event.deltaY)
        );
      }
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [isFloatingMinimized, isFocusMode, hasAnyActiveContent]);

  useEffect(() => {
    if (!hasAnyActiveContent) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (isMobileNoteExpanded) {
        setIsMobileNoteExpanded(false);
      } else if (isLocked || activeWordLookup || isFocusMode) {
        (onDismiss ?? onClearLock)();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    hasAnyActiveContent,
    isMobileNoteExpanded,
    isLocked,
    activeWordLookup,
    isFocusMode,
    onDismiss,
    onClearLock,
  ]);

  const handleDragPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!isFloatingMode) return;
    if ((event.target as HTMLElement).closest("button")) return;
    event.preventDefault();
    const targetEl = event.currentTarget;
    targetEl.setPointerCapture(event.pointerId);
    dragStateRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      originX: dragOffset.x,
      originY: dragOffset.y,
    };
  };

  const handleDragPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current) return;
    const dx = event.clientX - dragStateRef.current.startX;
    const dy = event.clientY - dragStateRef.current.startY;
    const maxOffset = 480;
    setDragOffset({
      x: Math.max(-maxOffset, Math.min(maxOffset, dragStateRef.current.originX + dx)),
      y: Math.max(-maxOffset, Math.min(maxOffset, dragStateRef.current.originY + dy)),
    });
  };

  const handleDragPointerUp = () => {
    dragStateRef.current = null;
  };

  const baseLangs = getVisibleTargetLanguages(locale, showTranslations);
  const isFiOnly = baseLangs.length === 0;
  const visibleLangs = isFiOnly
    ? revealInFiMode
      ? getRevealTargetLanguages(locale)
      : []
    : baseLangs;

  const mobileMapping =
    visibleLangs.length > 0
      ? activeAnnotation
        ? activeAnnotation.mappings[visibleLangs[0]]
        : activeWordLookup?.glosses[visibleLangs[0]]
      : undefined;

  if (isFocusMode && !hasAnyActiveContent) {
    return null;
  }

  if (isFloatingMode && isFloatingMinimized) {
    return (
      <div
        className={`hidden lg:block lg:fixed lg:z-40 ${CORNER_ANCHOR_CLASS[floatingCorner]}`}
      >
        <button
          type="button"
          onClick={() => setIsFloatingMinimized(false)}
          className="nordic-popover-enter studio-corner-frame inline-flex items-center gap-2 rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)]/95 px-3.5 py-2 text-xs font-medium text-[var(--ink-primary)] shadow-[0_8px_24px_-6px_rgba(15,23,42,0.16)] backdrop-blur-sm hover:border-[var(--accent-lapis)]/50 hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
        >
          <span className="font-mono-code text-[11px] font-semibold text-[var(--accent-lapis)]">
            {messages.marginRail.title}
          </span>
          {activeAnnotation && (
            <>
              <span aria-hidden="true" className="text-[var(--ink-muted)]">
                ·
              </span>
              <span className="font-serif-editorial truncate max-w-[160px]">
                {activeAnnotation.finnishFeature}
              </span>
            </>
          )}
        </button>
      </div>
    );
  }

  const desktopVisibilityClass = isFocusMode
    ? hasAnyActiveContent
      ? "fixed inset-x-0 bottom-0 z-40 sm:px-4 lg:inset-auto lg:w-[400px] xl:w-[420px] lg:p-0 " +
        CORNER_ANCHOR_CLASS[floatingCorner]
      : "hidden"
    : isFloatingMode
      ? hasAnyActiveContent
        ? "fixed inset-x-0 bottom-0 z-40 sm:px-4 lg:inset-auto lg:w-[400px] xl:w-[420px] lg:p-0 " +
          CORNER_ANCHOR_CLASS[floatingCorner]
        : "hidden lg:block lg:fixed lg:z-40 lg:w-[390px] xl:w-[410px] " +
          CORNER_ANCHOR_CLASS[floatingCorner]
      : hasAnyActiveContent
        ? "fixed inset-x-0 bottom-0 z-40 sm:px-4 lg:static lg:z-auto lg:p-0"
        : "hidden lg:block";

  const hasCustomOffset = dragOffset.x !== 0 || dragOffset.y !== 0;

  return (
    <aside
      style={
        isFloatingMode && hasCustomOffset
          ? {
              transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`,
            }
          : undefined
      }
      className={`space-y-6 ${desktopVisibilityClass}`}
    >
      <div
        ref={cardScrollRef}
        className={`mx-auto max-w-[800px] overflow-hidden rounded-t-xl border border-b-0 border-[var(--hairline)] bg-[var(--bg-card)] shadow-[0_-8px_24px_rgba(15,23,42,0.12)] lg:max-w-none lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:overscroll-contain lg:rounded-lg lg:border-b lg:p-6 ${
          isOverlayDesktopMode
            ? "nordic-popover-enter studio-corner-frame lg:shadow-[0_16px_40px_-10px_rgba(15,23,42,0.18)]"
            : "studio-corner-frame lg:shadow-none"
        }`}
      >
        <div
          onPointerDown={handleDragPointerDown}
          onPointerMove={handleDragPointerMove}
          onPointerUp={handleDragPointerUp}
          onPointerCancel={handleDragPointerUp}
          className={`hidden items-center justify-between gap-2 border-b border-[var(--hairline)] pb-3 lg:flex ${
            isFloatingMode ? "cursor-grab active:cursor-grabbing select-none" : ""
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {isFloatingMode && (
              <GripHorizontal
                className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0"
                aria-label={messages.workspace.dragHandleAria}
              />
            )}
            <h2 className="text-xs font-semibold tracking-wide text-[var(--ink-secondary)] uppercase truncate">
              {activeAnnotation || !activeWordLookup
                ? messages.marginRail.title
                : messages.marginRail.wordGuideTitle}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isFloatingMode && onChangeFloatingCorner && (
              <div
                role="group"
                aria-label={messages.workspace.snapCornerLabel}
                className="flex items-center gap-0.5 rounded bg-[var(--bg-surface)] p-0.5 mr-1"
              >
                {(
                  [
                    { id: "top-left" as const, Icon: ArrowUpLeft, label: "Top left" },
                    { id: "top-right" as const, Icon: ArrowUpRight, label: "Top right" },
                    { id: "bottom-left" as const, Icon: ArrowDownLeft, label: "Bottom left" },
                    { id: "bottom-right" as const, Icon: ArrowDownRight, label: "Bottom right" },
                  ] as const
                ).map(({ id, Icon, label }) => (
                  <button
                    key={id}
                    type="button"
                    aria-label={label}
                    aria-pressed={floatingCorner === id && !hasCustomOffset}
                    onClick={() => {
                      setDragOffset({ x: 0, y: 0 });
                      onChangeFloatingCorner(id);
                    }}
                    className={`rounded p-1 transition-colors cursor-pointer ${
                      floatingCorner === id && !hasCustomOffset
                        ? "bg-[var(--bg-card)] text-[var(--accent-lapis)] shadow-xs"
                        : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    <Icon className="h-3 w-3" aria-hidden="true" />
                  </button>
                ))}
                {hasCustomOffset && (
                  <button
                    type="button"
                    aria-label={messages.workspace.resetPositionAria}
                    title={messages.workspace.resetPositionAria}
                    onClick={() => setDragOffset({ x: 0, y: 0 })}
                    className="rounded p-1 text-[var(--accent-lapis)] hover:bg-[var(--bg-card)] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            {(isLocked || (!activeAnnotation && activeWordLookup) || isFocusMode) && (
              <button
                type="button"
                onClick={
                  activeAnnotation && !isFocusMode
                    ? onClearLock
                    : (onDismiss ?? onClearLock)
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-lapis)] hover:underline cursor-pointer whitespace-nowrap shrink-0"
              >
                {activeAnnotation && !isFocusMode ? (
                  <>
                    <Unlock className="h-3 w-3" aria-hidden="true" />
                    <span>{messages.marginRail.unlock}</span>
                  </>
                ) : (
                  <>
                    <X className="h-3 w-3" aria-hidden="true" />
                    <span>{messages.marginRail.closeNoteAria}</span>
                  </>
                )}
              </button>
            )}

            {isFloatingMode && (
              <button
                type="button"
                onClick={() => setIsFloatingMinimized(true)}
                aria-label="Minimize floating inspector"
                className="rounded p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
              >
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {(activeAnnotation || activeWordLookup) && (
          <MobileNoteSummaryBar
            kicker={
              activeAnnotation
                ? activeAnnotation.label
                : `${messages.marginRail.wordGuideTitle} · ${activeWordLookup!.partOfSpeech}`
            }
            headline={
              activeAnnotation
                ? activeAnnotation.finnishFeature
                : activeWordLookup!.syllables
            }
            mapping={mobileMapping}
            isExpanded={isMobileNoteExpanded}
            contentId={mobileNoteContentId}
            isSaved={activeAnnotation ? isAnnotationSaved : isWordLookupSaved}
            onToggleSave={
              activeAnnotation ? onToggleSaveAnnotation : onToggleSaveWordLookup
            }
            onToggleExpand={() => setIsMobileNoteExpanded((expanded) => !expanded)}
            onClose={() => {
              setIsMobileNoteExpanded(false);
              (onDismiss ?? onClearLock)();
            }}
          />
        )}

        {activeAnnotation || activeWordLookup ? (
          <div
            id={mobileNoteContentId}
            className={`max-h-[70dvh] space-y-4 overflow-y-auto overscroll-contain px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+1rem)] lg:mt-4 lg:max-h-none lg:overflow-visible lg:p-0 ${
              isMobileNoteExpanded ? "" : "hidden"
            } lg:block`}
          >
            {activeAnnotation ? (
              <GrammarMarginPanel
                sentenceId={sentenceId}
                activeAnnotation={activeAnnotation}
                scopeCssClass={scopeCssClass}
                showTranslations={showTranslations}
                isFiOnly={isFiOnly}
                visibleLangs={visibleLangs}
                revealInFiMode={revealInFiMode}
                onToggleRevealInFiMode={() => setRevealInFiMode((prev) => !prev)}
                onRevealInFiMode={() => setRevealInFiMode(true)}
                resonantExamples={resonantExamples}
                onJumpToSpan={onJumpToSpan}
                isSpeechSupported={isSpeechSupported}
                speakingKey={speakingKey}
                onToggleSpeak={onToggleSpeak}
                isSaved={isAnnotationSaved}
                onToggleSave={onToggleSaveAnnotation}
              />
            ) : (
              <WordLookupMarginPanel
                lookup={activeWordLookup!}
                isFiOnly={isFiOnly}
                visibleLangs={visibleLangs}
                revealInFiMode={revealInFiMode}
                onToggleRevealInFiMode={() => setRevealInFiMode((prev) => !prev)}
                isSpeechSupported={isSpeechSupported}
                speakingKey={speakingKey}
                onToggleSpeak={onToggleSpeak}
                isSaved={isWordLookupSaved}
                onToggleSave={onToggleSaveWordLookup}
              />
            )}
          </div>
        ) : (
          <MarginEmptyState isFiOnly={isFiOnly} />
        )}
      </div>
    </aside>
  );
}
