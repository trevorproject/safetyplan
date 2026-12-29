import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { CalmBubble } from './CalmBubble';
import { calmBubbleContent } from '../../data/wizardContent';
import { LanguageContext } from '../../context/language';
import { BUBBLE_MAX_DRIFT, BUBBLE_MORPH_MS, BUBBLE_SHAPES } from './calmBubbleShapes';

// jsdom has no layout, so the bubble's box gets a fixed 100×100 box at (0, 0): its center is (50, 50).
function renderBubble() {
  render(<CalmBubble className="size-28" />);
  const area = screen.getByTestId('calm-bubble');
  vi.spyOn(screen.getByTestId('calm-bubble-hit'), 'getBoundingClientRect').mockReturnValue({
    left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100, x: 0, y: 0, toJSON: () => ({}),
  } as DOMRect);
  return {
    area,
    drift: screen.getByTestId('calm-bubble-drift'),
    breath: screen.getByTestId('calm-bubble-breath'),
    body: screen.getByTestId('calm-bubble-body'),
  };
}

function mockReducedMotion(reduce: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches: reduce && query.includes('prefers-reduced-motion'),
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList,
  );
}

const hover = (area: HTMLElement, clientX = 0, clientY = 0) =>
  fireEvent.pointerMove(area, { clientX, clientY, pointerType: 'mouse' });

afterEach(() => {
  vi.useRealTimers();
});

describe('CalmBubble', () => {
  it('links to the breathing exercise in a new tab, named for screen readers and mouse users', () => {
    const { area } = renderBubble();
    const link = screen.getByRole('link', { name: calmBubbleContent.label });
    expect(link).toBe(area);
    expect(link).toHaveAttribute('href', 'https://www.thetrevorproject.org/breathing-exercise/');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
    expect(link).toHaveAttribute('title', calmBubbleContent.label);
    expect(link).not.toHaveAttribute('aria-hidden');
  });

  it('can be reached with the keyboard, shows a clear focus ring and is not printed', () => {
    const { area } = renderBubble();
    area.focus();
    expect(area).toHaveFocus();
    expect(area.className).toMatch(/focus-visible:outline/);
    expect(area.className).toMatch(/print:hidden/);
    expect(area.className).toMatch(/size-28/);
  });

  it('is named in Spanish when the site is in Spanish', () => {
    render(
      <LanguageContext.Provider value={{ language: 'es', setLanguage: () => {} }}>
        <CalmBubble />
      </LanguageContext.Provider>,
    );
    expect(screen.getByRole('link', { name: /ejercicio de respiración/ })).toHaveAttribute(
      'href',
      'https://www.thetrevorproject.org/breathing-exercise/',
    );
  });

  it('fills the link and shows no caption unless asked to', () => {
    renderBubble();
    expect(screen.getByTestId('calm-bubble-hit').className).toMatch(/size-full/);
    expect(screen.queryByText(calmBubbleContent.caption)).not.toBeInTheDocument();
  });

  it('shows a visible caption inside the link, for touch screens', () => {
    render(<CalmBubble caption={calmBubbleContent.caption} bubbleClassName="size-20" />);
    const link = screen.getByRole('link', { name: calmBubbleContent.label });
    expect(link).toContainElement(screen.getByText(calmBubbleContent.caption));
    expect(screen.getByTestId('calm-bubble-hit').className).toMatch(/size-20/);
    // The accessible name starts with the visible words, so voice control ("tap Take a breath") finds it.
    expect(calmBubbleContent.label.startsWith(calmBubbleContent.caption)).toBe(true);
  });

  it('keeps its bright, solid brand purples', () => {
    const { body } = renderBubble();
    expect(body.style.background).toMatch(/155, 136, 255, 0\.9/);
    expect(body.style.background).toMatch(/113, 85, 255, 0\.88/);
  });

  it('rests in place as a wobbly blob, not a circle, and breathes slowly', () => {
    const { drift, breath, body } = renderBubble();
    expect(drift.style.transform).toBe('translate(0px, 0px) scale(1)');
    expect(body.style.borderRadius).toBe(BUBBLE_SHAPES[0]);
    expect(body.className).not.toMatch(/rounded-full/);
    expect(breath.className).toMatch(/animate-calm-breathe/);
    expect(breath.className).toMatch(/motion-reduce:animate-none/);
  });

  it('drifts gently away from the pointer, never further than the maximum drift', () => {
    const { area, drift } = renderBubble();
    // Pointer on the right edge, slightly below center: the bubble moves left and a little up.
    hover(area, 100, 75);
    expect(drift.style.transform).toBe(`translate(${-BUBBLE_MAX_DRIFT}px, ${-BUBBLE_MAX_DRIFT / 2}px) scale(1.04)`);

    // Far outside the box still caps at the maximum drift.
    hover(area, -500, 50);
    expect(drift.style.transform).toBe(`translate(${BUBBLE_MAX_DRIFT}px, 0px) scale(1.04)`);
  });

  it('changes shape as soon as it is hovered, and keeps reshaping while the pointer stays', () => {
    vi.useFakeTimers();
    const { area, body } = renderBubble();
    hover(area);
    expect(body.style.borderRadius).toBe(BUBBLE_SHAPES[1]);

    const seen = new Set<string>([body.style.borderRadius]);
    for (let i = 0; i < BUBBLE_SHAPES.length * 2; i += 1) {
      act(() => {
        vi.advanceTimersByTime(BUBBLE_MORPH_MS);
      });
      seen.add(body.style.borderRadius);
      // It never settles back into the resting shape while hovered.
      expect(body.style.borderRadius).not.toBe(BUBBLE_SHAPES[0]);
    }
    expect([...seen].sort()).toEqual([...BUBBLE_SHAPES.slice(1)].sort());
  });

  it('floats back and settles into its resting shape, slowly, when the pointer leaves', () => {
    vi.useFakeTimers();
    const { area, drift, body } = renderBubble();
    hover(area);
    act(() => {
      vi.advanceTimersByTime(BUBBLE_MORPH_MS);
    });
    expect(drift.style.transition).toMatch(/1600ms/);

    fireEvent.pointerLeave(area);
    expect(drift.style.transform).toBe('translate(0px, 0px) scale(1)');
    expect(drift.style.transition).toMatch(/2400ms/);
    expect(body.style.borderRadius).toBe(BUBBLE_SHAPES[0]);

    // And stays settled: no more reshaping once the pointer is gone.
    act(() => {
      vi.advanceTimersByTime(BUBBLE_MORPH_MS * 3);
    });
    expect(body.style.borderRadius).toBe(BUBBLE_SHAPES[0]);
  });

  it('ignores touches, so it does not jump while someone scrolls on a tablet', () => {
    const { area, drift, body } = renderBubble();
    fireEvent.pointerMove(area, { clientX: 0, clientY: 0, pointerType: 'touch' });
    expect(drift.style.transform).toBe('translate(0px, 0px) scale(1)');
    expect(body.style.borderRadius).toBe(BUBBLE_SHAPES[0]);
  });

  it('stays completely still for people who prefer reduced motion: no breathing, drifting or reshaping', () => {
    mockReducedMotion(true);
    vi.useFakeTimers();
    const { area, drift, breath, body } = renderBubble();
    expect(breath.className).not.toMatch(/animate-calm-breathe/);

    hover(area);
    act(() => {
      vi.advanceTimersByTime(BUBBLE_MORPH_MS * 3);
    });
    expect(drift.style.transform).toBe('translate(0px, 0px) scale(1)');
    expect(body.style.borderRadius).toBe(BUBBLE_SHAPES[0]);
  });
});
