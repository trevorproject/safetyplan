import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { BUBBLE_MAX_DRIFT, BUBBLE_MORPH_MS, BUBBLE_SHAPES } from './calmBubbleShapes';
import { useWizardContent } from '../../data/wizardContent';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function prefersReducedMotion() {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(REDUCED_MOTION_QUERY).matches
    : false;
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(prefersReducedMotion);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia(REDUCED_MOTION_QUERY);
    const update = () => setReduced(query.matches);
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);

  return reduced;
}

const clamp = (value: number) => Math.max(-1, Math.min(1, value));

interface CalmBubbleProps {
  /** Classes for the link as a whole: where it sits and, without a caption, its size. */
  className?: string;
  /** Size of the bubble itself. Defaults to filling the link, for the bubble without a caption. */
  bubbleClassName?: string;
  /** Short visible text under the bubble, for touch screens, where there is no hover tooltip. */
  caption?: string;
}

/**
 * A bright purple blob that links to The Trevor Project's breathing exercise
 * (in a new tab, so the plan in progress stays open). At rest it breathes: it
 * swells and settles very slowly (the `animate-calm-breathe` animation in
 * index.css). When the pointer passes over it, it drifts slowly away from the
 * pointer and keeps changing its wobbly outline, then floats back and settles
 * into its resting shape once the pointer leaves. People who ask their system
 * for reduced motion get a still bubble: no breathing, drifting or reshaping.
 *
 * Having no visible text, it is named by `aria-label`, and `title` tells mouse
 * users where it leads. On touch screens a `caption` says it out loud instead.
 *
 * The outer element is the hit area and never moves, so the drift is worked
 * out against a fixed center and the bubble cannot run away from the pointer.
 */
export function CalmBubble({ className = '', bubbleClassName = 'size-full', caption }: CalmBubbleProps) {
  const areaRef = useRef<HTMLSpanElement>(null);
  const { calmBubbleContent } = useWizardContent();
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [hovering, setHovering] = useState(false);
  const [shapeIndex, setShapeIndex] = useState(0);
  const reducedMotion = usePrefersReducedMotion();

  const moving = hovering && !reducedMotion;

  // While hovered, flow through the outlines (never back to the resting one, so it keeps moving).
  useEffect(() => {
    if (!moving) return;
    const timer = window.setInterval(() => {
      setShapeIndex((index) => (index % (BUBBLE_SHAPES.length - 1)) + 1);
    }, BUBBLE_MORPH_MS);
    return () => window.clearInterval(timer);
  }, [moving]);

  const handlePointerMove = (event: PointerEvent<HTMLAnchorElement>) => {
    if (reducedMotion || event.pointerType === 'touch') return;
    const rect = areaRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const fromCenterX = clamp((event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2));
    const fromCenterY = clamp((event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2));
    if (!hovering) {
      setHovering(true);
      setShapeIndex(1);
    }
    setOffset({ x: -fromCenterX * BUBBLE_MAX_DRIFT, y: -fromCenterY * BUBBLE_MAX_DRIFT });
  };

  const handlePointerLeave = () => {
    setHovering(false);
    setOffset({ x: 0, y: 0 });
    setShapeIndex(0);
  };

  const drift = moving ? offset : { x: 0, y: 0 };
  const shape = BUBBLE_SHAPES[moving ? shapeIndex : 0];

  return (
    <a
      href={calmBubbleContent.to}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={calmBubbleContent.label}
      title={calmBubbleContent.label}
      data-testid="calm-bubble"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`pointer-events-auto cursor-pointer rounded-full select-none focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-brand-purple-dark dark:focus-visible:outline-brand-purple-light print:hidden ${className}`}
    >
      {/* The bubble's own box: it never moves, so the drift is measured from a fixed center. */}
      <span ref={areaRef} data-testid="calm-bubble-hit" className={`block ${bubbleClassName}`}>
      {/* Drift layer: moves away from the pointer. Slow, soft easing; the way back is slower still. */}
      <div
        data-testid="calm-bubble-drift"
        className="size-full"
        style={{
          transform: `translate(${drift.x}px, ${drift.y}px) scale(${moving ? 1.04 : 1})`,
          transition: `transform ${moving ? 1600 : 2400}ms cubic-bezier(0.22, 1, 0.36, 1)`,
          willChange: 'transform',
        }}
      >
        {/* Breathing layer: its own transform, so it never fights the drift. */}
        <div
          data-testid="calm-bubble-breath"
          className={`size-full ${reducedMotion ? '' : 'animate-calm-breathe motion-reduce:animate-none'}`}
        >
          <div
            data-testid="calm-bubble-body"
            className="size-full border-2 border-white/70 shadow-[0_0_40px_rgba(155,136,255,0.7)] dark:border-brand-purple-light dark:shadow-[0_0_48px_rgba(155,136,255,0.6)]"
            style={{
              borderRadius: shape,
              background:
                'radial-gradient(circle at 32% 28%, rgba(255, 255, 255, 0.95) 0%, rgba(201, 191, 255, 0.92) 20%, rgba(155, 136, 255, 0.9) 52%, rgba(113, 85, 255, 0.88) 100%)',
              transition: `border-radius ${BUBBLE_MORPH_MS}ms ease-in-out`,
            }}
          />
        </div>
      </div>
      </span>
      {caption && (
        <span className="text-sm font-medium text-brand-purple-dark dark:text-brand-purple-light">{caption}</span>
      )}
    </a>
  );
}
