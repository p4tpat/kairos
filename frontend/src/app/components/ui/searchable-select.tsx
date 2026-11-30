import React, {
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { Check, ChevronsUpDown, Search, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { cn } from "./utils";

export interface SearchableSelectOption {
  value: string;
  label: string;
  code?: string;
  meta?: string;
  keywords?: string;
}

interface IndexedOption extends SearchableSelectOption {
  searchText: string;
}

interface SearchableSelectProps {
  options: SearchableSelectOption[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
  contentClassName?: string;
}

const INITIAL_VISIBLE_COUNT = 40;
const LOAD_MORE_STEP = 40;

interface SearchableSelectPanelProps {
  indexedOptions: IndexedOption[];
  value: string;
  listboxId: string;
  searchPlaceholder: string;
  emptyText: string;
  onSelect: (value: string) => void;
  onClose: () => void;
}

/**
 * Mounted only while the popover is open so large lists add zero background DOM or filter cost.
 */
function SearchableSelectPanel({
  indexedOptions,
  value,
  listboxId,
  searchPlaceholder,
  emptyText,
  onSelect,
  onClose,
}: SearchableSelectPanelProps) {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const filteredOptions = useMemo(() => {
    const trimmed = deferredQuery.trim().toLowerCase();
    if (!trimmed) return indexedOptions;
    const tokens = trimmed.split(/\s+/);
    return indexedOptions.filter((opt) =>
      tokens.every((token) => opt.searchText.includes(token)),
    );
  }, [indexedOptions, deferredQuery]);

  useEffect(() => {
    const currentIdx = filteredOptions.findIndex((o) => o.value === value);
    setVisibleCount(
      currentIdx >= INITIAL_VISIBLE_COUNT
        ? currentIdx + 10
        : INITIAL_VISIBLE_COUNT,
    );
    setHighlightedIndex(currentIdx >= 0 ? currentIdx : 0);
  }, [deferredQuery, filteredOptions, value]);

  const visibleOptions = useMemo(
    () => filteredOptions.slice(0, visibleCount),
    [filteredOptions, visibleCount],
  );

  const hasMore = visibleOptions.length < filteredOptions.length;

  useEffect(() => {
    if (highlightedIndex < 0) return;
    const container = listRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(
      `[data-option-index="${highlightedIndex}"]`,
    );
    target?.scrollIntoView({ block: "nearest" });
  }, [highlightedIndex]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (!hasMore) return;
    const el = e.currentTarget;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 48) {
      setVisibleCount((prev) =>
        Math.min(filteredOptions.length, prev + LOAD_MORE_STEP),
      );
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
      return;
    }
    if (filteredOptions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = Math.min(filteredOptions.length - 1, highlightedIndex + 1);
      if (next >= visibleCount) {
        setVisibleCount((prev) => Math.max(prev, next + LOAD_MORE_STEP));
      }
      setHighlightedIndex(next);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.max(0, prev - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const picked = filteredOptions[highlightedIndex];
      if (picked) {
        onSelect(picked.value);
      }
    }
  };

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-[#1E2E4A] px-3 py-2">
        <Search className="size-3.5 shrink-0 text-slate-400" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          aria-controls={listboxId}
          aria-autocomplete="list"
          className="flex-1 min-w-0 bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="cursor-pointer rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#1E2E4A] dark:hover:text-slate-200"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      <div
        ref={listRef}
        id={listboxId}
        role="listbox"
        onScroll={handleScroll}
        className="kairos-scroll max-h-64 overflow-y-auto p-1.5 space-y-0.5"
      >
        {visibleOptions.length === 0 ? (
          <div className="py-6 px-3 text-center text-xs text-slate-500 dark:text-slate-400">
            {emptyText}
          </div>
        ) : (
          visibleOptions.map((opt, idx) => {
            const isSelected = opt.value === value;
            const isHighlighted = idx === highlightedIndex;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-option-index={idx}
                onMouseEnter={() => setHighlightedIndex(idx)}
                onClick={() => onSelect(opt.value)}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors",
                  isHighlighted
                    ? "bg-blue-50 text-slate-900 dark:bg-[#16233B] dark:text-slate-100"
                    : "text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-[#0B1220]",
                  isSelected && "font-semibold",
                )}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  {opt.code && (
                    <span className="shrink-0 whitespace-nowrap rounded px-1.5 py-0.5 font-mono text-[11px] font-bold bg-blue-50 text-[#155DFC] dark:bg-blue-950/70 dark:text-[#38BDF8]">
                      {opt.code}
                    </span>
                  )}
                  <span className="truncate min-w-0" title={opt.label}>
                    {opt.label}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                  {opt.meta && (
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">
                      {opt.meta}
                    </span>
                  )}
                  <Check
                    className={cn(
                      "size-3.5 text-[#155DFC] dark:text-[#38BDF8]",
                      isSelected ? "opacity-100" : "opacity-0",
                    )}
                  />
                </div>
              </button>
            );
          })
        )}

        {hasMore && (
          <button
            type="button"
            onClick={() =>
              setVisibleCount((prev) =>
                Math.min(filteredOptions.length, prev + LOAD_MORE_STEP),
              )
            }
            className="w-full cursor-pointer rounded-lg py-1.5 text-center text-[11px] font-medium text-[#155DFC] hover:bg-blue-50 dark:text-[#38BDF8] dark:hover:bg-[#16233B]"
          >
            Load more ({filteredOptions.length - visibleOptions.length} remaining)
          </button>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-slate-200 dark:border-[#1E2E4A] px-3 py-1.5 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="truncate">
          {filteredOptions.length === indexedOptions.length
            ? `${indexedOptions.length} options`
            : `${filteredOptions.length} of ${indexedOptions.length} matches`}
        </span>
        {hasMore && (
          <span className="shrink-0 whitespace-nowrap">
            Showing {visibleOptions.length}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Lightweight searchable dropdown backed by Radix Popover and batched option rendering.
 */
export function SearchableSelect({
  options,
  value,
  onValueChange,
  placeholder = "Select an option...",
  searchPlaceholder = "Search by code or name...",
  emptyText = "No matching items.",
  disabled = false,
  ariaLabel,
  className,
  contentClassName,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const listboxId = useId();

  const indexedOptions = useMemo<IndexedOption[]>(
    () =>
      options.map((opt) => ({
        ...opt,
        searchText: `${opt.code ?? ""} ${opt.label} ${opt.meta ?? ""} ${opt.keywords ?? ""}`.toLowerCase(),
      })),
    [options],
  );

  const optionByValue = useMemo(() => {
    const map = new Map<string, SearchableSelectOption>();
    for (const opt of options) {
      map.set(opt.value, opt);
    }
    return map;
  }, [options]);

  const selectedOption = optionByValue.get(value);
  const triggerTitle = selectedOption
    ? selectedOption.code
      ? `${selectedOption.code} - ${selectedOption.label}`
      : selectedOption.label
    : placeholder;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-controls={open ? listboxId : undefined}
          aria-label={ariaLabel || placeholder}
          disabled={disabled}
          title={triggerTitle}
          className={cn(
            "flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155DFC] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 dark:hover:border-slate-700",
            className,
          )}
        >
          {selectedOption ? (
            <span className="flex items-center gap-2 min-w-0 flex-1 text-left">
              {selectedOption.code && (
                <span className="shrink-0 whitespace-nowrap rounded px-1.5 py-0.5 font-mono text-[11px] font-bold bg-blue-50 text-[#155DFC] dark:bg-blue-950/60 dark:text-[#38BDF8]">
                  {selectedOption.code}
                </span>
              )}
              <span className="truncate min-w-0">{selectedOption.label}</span>
            </span>
          ) : (
            <span className="truncate min-w-0 flex-1 text-left text-slate-400 dark:text-slate-500">
              {placeholder}
            </span>
          )}
          <ChevronsUpDown className="size-3.5 shrink-0 text-slate-400" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        collisionPadding={12}
        className={cn(
          "w-[clamp(20rem,var(--radix-popover-trigger-width),30rem)] max-w-[calc(100vw-1.5rem)] rounded-xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl dark:border-[#1E2E4A] dark:bg-[#111A2E] dark:text-slate-100",
          contentClassName,
        )}
      >
        {open && (
          <SearchableSelectPanel
            indexedOptions={indexedOptions}
            value={value}
            listboxId={listboxId}
            searchPlaceholder={searchPlaceholder}
            emptyText={emptyText}
            onSelect={(nextValue) => {
              onValueChange(nextValue);
              setOpen(false);
            }}
            onClose={() => setOpen(false)}
          />
        )}
      </PopoverContent>
    </Popover>
  );
}
