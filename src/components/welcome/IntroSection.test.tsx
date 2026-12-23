import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { IntroSection } from './IntroSection';
import { introContent, purposeVideoLabel } from '../../data/welcomeContent';
import { SiteConfigContext, type SiteConfigContextValue } from '../../context/siteConfig';
import { defaultQuestions } from '../../data/defaultConfig';
import {
  atEachBreakpoint,
  renderResponsive,
  getClassSet,
  expectAdaptsAt,
  expectResponsiveBaseline,
  expectResponsiveHorizontalPadding,
  expectHasMaxWidthContainer,
  BREAKPOINTS,
} from '../../test/responsive';

describe('IntroSection responsiveness', () => {
  it('renders its heading and CTA at every supported screen width', () => {
    atEachBreakpoint(<IntroSection />, ({ width }) => {
      expect(screen.getByRole('heading', { name: introContent.heading }), `heading missing at ${width}px`).toBeInTheDocument();
      expect(screen.getByRole('link', { name: introContent.cta.label })).toBeInTheDocument();
    });
  });

  it('scales the heading up across sm and lg breakpoints', () => {
    const { container } = renderResponsive(<IntroSection />, BREAKPOINTS.lg);
    const heading = screen.getByRole('heading', { name: introContent.heading });
    expect(heading.className).toMatch(/text-3xl/);
    expect(heading.className).toMatch(/sm:text-4xl/);
    expect(heading.className).toMatch(/lg:text-\[52px\]/);
    expectAdaptsAt(container, ['sm', 'lg']);
  });

  it('sizes the script word relative to the heading so it scales with it', () => {
    renderResponsive(<IntroSection />, BREAKPOINTS.xs);
    const script = screen.getByText(introContent.headingEmphasis);
    expect(script).toHaveClass('font-script-inline');
    expect(script.className).not.toMatch(/text-\[\d+px\]/);
  });

  it('shows no video area (and no placeholder) when no video is configured', () => {
    const { container } = renderResponsive(<IntroSection />, BREAKPOINTS.lg);
    expect(container.querySelector('iframe, video')).toBeNull();
    expect(getClassSet(container).has('bg-[#d9d9d9]')).toBe(false);
  });

  it('keeps section padding responsive and content overflow-safe', () => {
    const { container } = renderResponsive(<IntroSection />, BREAKPOINTS.xs);
    expectResponsiveHorizontalPadding(container);
    expectHasMaxWidthContainer(container);
    expectResponsiveBaseline(container);
  });
});

describe('IntroSection purpose video', () => {
  const renderWithVideo = (url: string) => {
    const value: SiteConfigContextValue = {
      questions: defaultQuestions,
      texts: {},
      videoUrls: { en: url },
      stored: { questions: {}, texts: {}, videos: {} },
      setQuestions: () => {},
      setTexts: () => {},
      setVideos: () => {},
    };
    return render(
      <MemoryRouter>
        <SiteConfigContext.Provider value={value}>
          <IntroSection />
        </SiteConfigContext.Provider>
      </MemoryRouter>,
    );
  };

  it('plays a YouTube link in a privacy-enhanced embedded player that fills the width at 16:9', () => {
    renderWithVideo('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    const player = screen.getByTitle(purposeVideoLabel);
    expect(player.tagName).toBe('IFRAME');
    expect(player).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0');
    expect(player.parentElement).toHaveClass('aspect-video', 'w-full');
  });

  it('plays a video file in the browser player, without autoplay', () => {
    renderWithVideo('https://cdn.example.org/purpose.mp4');
    const player = screen.getByLabelText(purposeVideoLabel);
    expect(player.tagName).toBe('VIDEO');
    expect(player).toHaveAttribute('controls');
    expect(player).not.toHaveAttribute('autoplay');
  });

  it('shows nothing for a link that cannot be played', () => {
    const { container } = renderWithVideo('https://example.org/about');
    expect(container.querySelector('iframe, video')).toBeNull();
  });
});
