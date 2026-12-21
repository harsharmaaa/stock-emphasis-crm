"use client";

import {
  Children,
  Fragment,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/src/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  options?: readonly (string | SelectOption)[];
  value?: string | number | readonly string[];
  defaultValue?: string | number | readonly string[];
  onChange?: (e: ChangeEvent<HTMLSelectElement>) => void;
  placeholder?: string;
  error?: boolean | string;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  id?: string;
  title?: string;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
}

function getNodeText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") {
    return "";
  }
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(getNodeText).join("");
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return getNodeText(node.props.children);
  }
  return "";
}

function extractOptionsFromChildren(children: ReactNode): SelectOption[] {
  const result: SelectOption[] = [];

  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;

    if (child.type === Fragment) {
      const frag = child as ReactElement<{ children?: ReactNode }>;
      result.push(...extractOptionsFromChildren(frag.props.children));
      return;
    }

    if (child.type === "optgroup") {
      const group = child as ReactElement<{ children?: ReactNode }>;
      result.push(...extractOptionsFromChildren(group.props.children));
      return;
    }

    if (child.type === "option") {
      const opt = child as ReactElement<{
        value?: string | number;
        disabled?: boolean;
        children?: ReactNode;
      }>;
      const label = getNodeText(opt.props.children).trim();
      const value =
        opt.props.value !== undefined ? String(opt.props.value) : label;
      result.push({
        value,
        label: label || value,
        disabled: Boolean(opt.props.disabled),
      });
    }
  });

  return result;
}

function normalizeValue(val: string | number | readonly string[] | undefined): string {
  if (val === undefined || val === null) return "";
  if (Array.isArray(val)) return val.length > 0 ? String(val[0]) : "";
  return String(val);
}

/**
 * Glassmorphic Custom Select Listbox — Stock Emphasis CRM UI Kit.
 * Drop-in replacement for native <select> with .glass.glass-pop popover,
 * Light & Dark mode support, keyboard navigation, and portal rendering above modals.
 */
export function Select({
  options,
  value,
  defaultValue,
  onChange,
  placeholder,
  error,
  disabled = false,
  required,
  name,
  id,
  title,
  className,
  style,
  children,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
}: SelectProps) {
  const generatedId = useId();
  const controlId = id || generatedId;
  const listboxId = `${controlId}-listbox`;

  const isControlled = value !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState<string>(() =>
    normalizeValue(defaultValue)
  );
  const currentValue = isControlled
    ? normalizeValue(value)
    : uncontrolledValue;

  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [focusReturnTick, setFocusReturnTick] = useState(0);
  const [menuPosition, setMenuPosition] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    maxWidth: number;
  } | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const hasError = Boolean(error);

  const normalizedOptions = useMemo<SelectOption[]>(() => {
    const list: SelectOption[] = [];

    if (options) {
      for (const opt of options) {
        if (typeof opt === "string") {
          list.push({ value: opt, label: opt });
        } else {
          list.push(opt);
        }
      }
    } else if (children) {
      list.push(...extractOptionsFromChildren(children));
    }

    if (placeholder && !list.some((o) => o.value === "")) {
      list.unshift({ value: "", label: placeholder, disabled: true });
    }

    return list;
  }, [options, children, placeholder]);

  const selectedOption = useMemo(
    () => normalizedOptions.find((o) => o.value === currentValue),
    [normalizedOptions, currentValue]
  );

  const displayLabel = selectedOption
    ? selectedOption.label
    : placeholder || normalizedOptions[0]?.label || "Select...";

  const isPlaceholderShown =
    (!selectedOption && Boolean(placeholder)) ||
    (currentValue === "" &&
      (selectedOption?.disabled ||
        selectedOption?.value === "" ||
        !selectedOption));

  const updateMenuPosition = useCallback(() => {
    if (!triggerRef.current || typeof window === "undefined") return;
    const rect = triggerRef.current.getBoundingClientRect();
    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;
    const estimatedHeight = Math.min(264, normalizedOptions.length * 36 + 16);
    const spaceBelow = viewportH - rect.bottom;
    const spaceAbove = rect.top;
    const openUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;

    const maxWidth = Math.min(viewportW - 16, Math.max(rect.width, 280));
    const clampedLeft = Math.max(
      8,
      Math.min(rect.left, viewportW - rect.width - 8)
    );

    if (openUpward) {
      setMenuPosition({
        bottom: viewportH - rect.top + 6,
        left: clampedLeft,
        width: rect.width,
        maxWidth,
      });
    } else {
      setMenuPosition({
        top: rect.bottom + 6,
        left: clampedLeft,
        width: rect.width,
        maxWidth,
      });
    }
  }, [normalizedOptions.length]);

  const openMenu = useCallback(() => {
    if (disabled) return;
    updateMenuPosition();
    const selectedIdx = normalizedOptions.findIndex(
      (o) => o.value === currentValue && !o.disabled
    );
    const firstEnabledIdx = normalizedOptions.findIndex((o) => !o.disabled);
    setActiveIndex(selectedIdx >= 0 ? selectedIdx : firstEnabledIdx);
    setIsOpen(true);
  }, [disabled, updateMenuPosition, normalizedOptions, currentValue]);

  const closeMenu = useCallback((restoreFocus = false) => {
    setIsOpen(false);
    setActiveIndex(-1);
    if (restoreFocus) {
      setFocusReturnTick((t) => t + 1);
    }
  }, []);

  useEffect(() => {
    if (focusReturnTick > 0) {
      triggerRef.current?.focus();
    }
  }, [focusReturnTick]);

  const selectOption = useCallback(
    (opt: SelectOption) => {
      if (opt.disabled) return;
      if (!isControlled) {
        setUncontrolledValue(opt.value);
      }
      if (onChange) {
        const syntheticEvent = {
          target: { value: opt.value, name: name || "", id: controlId },
          currentTarget: { value: opt.value, name: name || "", id: controlId },
        } as unknown as ChangeEvent<HTMLSelectElement>;
        onChange(syntheticEvent);
      }
      closeMenu(true);
    },
    [isControlled, onChange, name, controlId, closeMenu]
  );

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      closeMenu(false);
    };

    const handleEscapeCapture = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeMenu(true);
      }
    };

    const handleScrollOrResize = () => {
      updateMenuPosition();
    };

    document.addEventListener("mousedown", handleOutsideMouseDown);
    document.addEventListener("keydown", handleEscapeCapture, true);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);

    return () => {
      document.removeEventListener("mousedown", handleOutsideMouseDown);
      document.removeEventListener("keydown", handleEscapeCapture, true);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
    };
  }, [isOpen, closeMenu, updateMenuPosition]);

  // Keep active item scrolled into view
  useEffect(() => {
    if (!isOpen || activeIndex < 0 || !menuRef.current) return;
    const itemEl = menuRef.current.querySelector<HTMLElement>(
      `[data-option-index="${activeIndex}"]`
    );
    itemEl?.scrollIntoView({ block: "nearest" });
  }, [isOpen, activeIndex]);

  const moveActiveIndex = (direction: 1 | -1) => {
    if (normalizedOptions.length === 0) return;
    const total = normalizedOptions.length;
    let next = activeIndex;
    for (let i = 0; i < total; i++) {
      next = (next + direction + total) % total;
      if (!normalizedOptions[next]?.disabled) {
        setActiveIndex(next);
        return;
      }
    }
  };

  const handleTriggerKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;

    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!isOpen) {
        openMenu();
      } else {
        moveActiveIndex(e.key === "ArrowDown" ? 1 : -1);
      }
      return;
    }

    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!isOpen) {
        openMenu();
      } else if (activeIndex >= 0 && normalizedOptions[activeIndex]) {
        selectOption(normalizedOptions[activeIndex]);
      } else {
        closeMenu(true);
      }
      return;
    }

    if (e.key === "Tab" && isOpen) {
      closeMenu(false);
    }
  };

  return (
    <>
      {name && (
        <input
          type="hidden"
          name={name}
          value={currentValue}
          required={required}
          disabled={disabled}
        />
      )}

      <button
        ref={triggerRef}
        type="button"
        id={controlId}
        title={title}
        disabled={disabled}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listboxId : undefined}
        aria-invalid={hasError || undefined}
        aria-required={required || undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        onClick={() => (isOpen ? closeMenu(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
        style={style}
        className={cn(
          "inp inp-btn select-none",
          hasError && "!border-[var(--err)] focus:!ring-[var(--err)]",
          disabled && "opacity-55 cursor-not-allowed",
          className
        )}
      >
        <span
          className={cn(
            "truncate flex-1 text-left",
            isPlaceholderShown && "text-[var(--field-placeholder)]"
          )}
        >
          {displayLabel}
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-[var(--muted-foreground)] transition-transform duration-150",
            isOpen && "rotate-180 text-[var(--brand)]"
          )}
          aria-hidden="true"
        />
      </button>

      {isOpen &&
        menuPosition &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-labelledby={ariaLabelledBy || controlId}
            className="glass glass-pop fixed z-[70] rounded-xl p-1.5 shadow-xl border border-[var(--field-border)] max-h-64 overflow-y-auto animate-in fade-in zoom-in-95 duration-100"
            style={{
              top: menuPosition.top,
              bottom: menuPosition.bottom,
              left: menuPosition.left,
              minWidth: menuPosition.width,
              maxWidth: menuPosition.maxWidth,
            }}
          >
            {normalizedOptions.length === 0 ? (
              <div className="px-3 py-2 text-xs text-[var(--muted-foreground)]">
                No options available
              </div>
            ) : (
              normalizedOptions.map((opt, idx) => {
                const isSelected = opt.value === currentValue;
                const isHighlighted = idx === activeIndex;
                return (
                  <button
                    key={`${opt.value}-${idx}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    data-option-index={idx}
                    onMouseEnter={() => {
                      if (!opt.disabled) setActiveIndex(idx);
                    }}
                    onClick={() => selectOption(opt)}
                    className={cn(
                      "w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left text-xs sm:text-sm font-medium transition-colors",
                      opt.disabled
                        ? "opacity-45 cursor-not-allowed text-[var(--muted-foreground)]"
                        : "cursor-pointer",
                      isSelected
                        ? "bg-[var(--brand)]/15 text-[var(--brand)] font-semibold"
                        : isHighlighted
                          ? "bg-slate-900/5 dark:bg-white/10 text-[var(--text)]"
                          : "text-[var(--text)] hover:bg-slate-900/5 dark:hover:bg-white/10"
                    )}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && (
                      <Check
                        className="size-3.5 shrink-0 text-[var(--brand)]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>,
          document.body
        )}
    </>
  );
}
