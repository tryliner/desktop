import {
  useRef,
  useState,
  useLayoutEffect,
  useCallback,
  useEffect,
  useMemo,
  type CSSProperties,
} from "react";

export interface ScrollableTextProps {
  text: string;
  className?: string;
  style?: CSSProperties;
  isParentHovered?: boolean;
  fadeColorClass?: string;
}

// scrolls horizontally on hover when text overflows container with adaptive alpha mask fading
export default function ScrollableText({
  text,
  className = "",
  style,
  isParentHovered = false,
}: ScrollableTextProps) {
  const outerRef = useRef<HTMLSpanElement>(null);
  const innerRef = useRef<HTMLSpanElement>(null);
  const [delta, setDelta] = useState(0);
  const [selfHovered, setSelfHovered] = useState(false);
  const [atEnd, setAtEnd] = useState(false);

  const measure = useCallback(() => {
    if (!outerRef.current || !innerRef.current) return;
    const diff = innerRef.current.scrollWidth - outerRef.current.clientWidth;
    setDelta(Math.max(0, diff));
  }, []);

  useLayoutEffect(() => {
    measure();
  }, [text, measure]);

  useEffect(() => {
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);

  const isHovered = isParentHovered || selfHovered;

  useEffect(() => {
    if (!isHovered) setAtEnd(false);
  }, [isHovered]);

  // the fade widths are registered custom properties (see globals.css), so
  // the gradient stops animate; swapping whole gradients would snap
  const maskStyle = useMemo<CSSProperties>(() => {
    if (delta <= 0) return {};
    const gradient =
      "linear-gradient(to right, transparent 0px, black var(--fade-l), black calc(100% - var(--fade-r)), transparent 100%)";
    return {
      maskImage: gradient,
      WebkitMaskImage: gradient,
      "--fade-l": isHovered ? "14px" : "0px",
      "--fade-r": isHovered && atEnd ? "0px" : "14px",
      transition: "--fade-l 220ms ease, --fade-r 220ms ease",
    } as CSSProperties;
  }, [delta, isHovered, atEnd]);
  return (
    <span
      ref={outerRef}
      className={`relative block min-w-0 overflow-hidden text-left ${className}`}
      style={{ ...style, ...maskStyle }}
      onMouseEnter={() => {
        measure();
        setSelfHovered(true);
      }}
      onMouseLeave={() => setSelfHovered(false)}
    >
      <span
        ref={innerRef}
        className="inline-block whitespace-nowrap"
        onTransitionEnd={(e) => {
          if (e.target === e.currentTarget && e.propertyName === "transform")
            setAtEnd(isHovered && delta > 0);
        }}
        style={{
          transform:
            isHovered && delta > 0
              ? `translateX(-${delta + 4}px)`
              : "translateX(0)",
          transition: isHovered
            ? `transform ${Math.max(1000, delta * 18)}ms linear`
            : "transform 300ms ease",
        }}
      >
        {text}
      </span>
    </span>
  );
}

export { ScrollableText };
