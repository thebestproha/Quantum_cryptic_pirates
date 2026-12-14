import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type PropsWithChildren,
  type ReactNode,
} from "react";

export interface TooltipProps extends PropsWithChildren {
  readonly content: ReactNode;
}

export function Tooltip({ children, content }: TooltipProps) {
  const id = useId();
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tooltipRef = useRef<HTMLSpanElement>(null);
  const [isPointerOver, setIsPointerOver] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const isActive = isPointerOver || isFocused;

  useLayoutEffect(() => {
    if (!isActive) {
      return;
    }

    const updatePosition = () => {
      const trigger = triggerRef.current;
      const tooltip = tooltipRef.current;
      if (!trigger || !tooltip) {
        return;
      }

      const triggerRect = trigger.getBoundingClientRect();
      const tooltipRect = tooltip.getBoundingClientRect();
      const gutter = 8;
      const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
      const viewportHeight =
        document.documentElement.clientHeight || window.innerHeight;
      const maxLeft = Math.max(gutter, viewportWidth - tooltipRect.width - gutter);
      const desiredLeft =
        triggerRect.left + (triggerRect.width - tooltipRect.width) / 2;
      const topAbove = triggerRect.top - tooltipRect.height - 7;
      const maxTop = Math.max(gutter, viewportHeight - tooltipRect.height - gutter);
      const desiredTop = topAbove >= gutter ? topAbove : triggerRect.bottom + 7;

      setPosition({
        left: Math.min(Math.max(desiredLeft, gutter), maxLeft),
        top: Math.min(Math.max(desiredTop, gutter), maxTop),
      });
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [content, isActive]);

  const handleBlur = (event: FocusEvent<HTMLSpanElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsFocused(false);
    }
  };

  return (
    <span
      className="ui-tooltip"
      onBlurCapture={handleBlur}
      onFocusCapture={() => setIsFocused(true)}
      onPointerEnter={() => setIsPointerOver(true)}
      onPointerLeave={() => setIsPointerOver(false)}
    >
      <span
        aria-describedby={id}
        className="ui-tooltip-trigger"
        ref={triggerRef}
        tabIndex={0}
      >
        {children}
      </span>
      <span
        className="ui-tooltip-content"
        id={id}
        ref={tooltipRef}
        role="tooltip"
        style={
          isActive && position
            ? { left: `${position.left}px`, top: `${position.top}px` }
            : undefined
        }
      >
        {content}
      </span>
    </span>
  );
}
