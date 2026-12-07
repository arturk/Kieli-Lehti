import {
  Maximize2,
  PanelLeft,
  PanelRight,
  PictureInPicture2,
} from "lucide-react";
import { useI18n } from "../../i18n/I18nContext";
import type {
  InspectorPosition,
  ReadingWidth,
} from "../../utils/userPreferences";
import { InfoPopover } from "../common/InfoPopover";

interface ReaderWorkspaceControlsProps {
  inspectorPosition: InspectorPosition;
  onChangeInspectorPosition: (pos: InspectorPosition) => void;
  readingWidth: ReadingWidth;
  onChangeReadingWidth: (width: ReadingWidth) => void;
}

export function ReaderWorkspaceControls({
  inspectorPosition,
  onChangeInspectorPosition,
  readingWidth,
  onChangeReadingWidth,
}: ReaderWorkspaceControlsProps) {
  const { messages } = useI18n();

  const positionOptions: ReadonlyArray<{
    id: InspectorPosition;
    label: string;
    icon: typeof PanelRight;
  }> = [
    { id: "left", label: messages.workspace.dockLeft, icon: PanelLeft },
    { id: "right", label: messages.workspace.dockRight, icon: PanelRight },
    {
      id: "floating",
      label: messages.workspace.floating,
      icon: PictureInPicture2,
    },
    { id: "focus", label: messages.workspace.focus, icon: Maximize2 },
  ];

  const widthOptions: ReadonlyArray<{ id: ReadingWidth; label: string }> = [
    { id: "narrow", label: messages.workspace.widthNarrow },
    { id: "standard", label: messages.workspace.widthStandard },
    { id: "wide", label: messages.workspace.widthWide },
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] px-3.5 py-2.5">
      <div className="hidden lg:flex flex-wrap items-center gap-3">
        <span className="text-[11px] font-medium text-[var(--ink-muted)] whitespace-nowrap shrink-0">
          {messages.workspace.inspectorPositionLabel}
        </span>

        <div
          role="group"
          aria-label={messages.workspace.inspectorPositionLabel}
          className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-surface)] p-1"
        >
          {positionOptions.map((opt) => {
            const Icon = opt.icon;
            const isActive = inspectorPosition === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => onChangeInspectorPosition(opt.id)}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-lapis)] ${
                  isActive
                    ? "bg-[var(--accent-lapis)] text-white shadow-xs"
                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-card)]/70 hover:text-[var(--ink-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        <div className="h-4 w-px bg-[var(--hairline)]" aria-hidden="true" />

        <span className="text-[11px] font-medium text-[var(--ink-muted)] whitespace-nowrap shrink-0">
          {messages.workspace.columnWidthLabel}
        </span>

        <div
          role="group"
          aria-label={messages.workspace.columnWidthLabel}
          className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-surface)] p-1"
        >
          {widthOptions.map((opt) => {
            const isActive = readingWidth === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => onChangeReadingWidth(opt.id)}
                className={`rounded px-2 py-1 font-mono-code text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-lapis)] ${
                  isActive
                    ? "bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 ml-auto">
        <InfoPopover
          ariaLabel={messages.workspace.grammarLegendAria}
          title={messages.workspace.grammarLegendTitle}
          buttonLabel={messages.workspace.grammarLegendButton}
          align="right"
          widthClass="w-80 sm:w-96"
        >
          <div className="space-y-3">
            <p>{messages.workspace.grammarLegendIntro}</p>
            <ul className="space-y-2 border-t border-[var(--hairline)] pt-2.5">
              {messages.workspace.grammarLegendItems.map((item) => (
                <li
                  key={item.cssClass}
                  className="flex items-baseline justify-between gap-3"
                >
                  <div className="min-w-0">
                    <span
                      className={`grammar-span ${item.cssClass} grammar-swatch font-serif-editorial text-sm font-semibold`}
                    >
                      {item.sampleFi}
                    </span>
                    <span className="ml-2 text-xs text-[var(--ink-primary)]">
                      {item.label}
                    </span>
                  </div>
                  <span className="font-mono-code text-[10px] text-[var(--ink-muted)] whitespace-nowrap shrink-0">
                    {item.strokeNote}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </InfoPopover>

        <div className="hidden lg:inline-flex">
          <InfoPopover
            ariaLabel={messages.workspace.layoutInfoAria}
            title={messages.workspace.layoutInfoTitle}
            align="right"
            widthClass="w-80"
          >
            <p>{messages.workspace.layoutInfoBody}</p>
          </InfoPopover>
        </div>
      </div>
    </div>
  );
}
