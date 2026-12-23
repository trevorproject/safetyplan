import { PillButton } from './PillButton';
import { PurposeVideo } from './PurposeVideo';
import { useWelcomeContent } from '../../data/welcomeContent';
import { usePurposeVideo } from '../../context/siteConfig';

export function IntroSection() {
  const { introContent, purposeVideoLabel } = useWelcomeContent();
  // The admins set the video on the admin page; without a playable link there is no video area at all.
  const video = usePurposeVideo();
  // Admins can edit both texts; if the emphasis is no longer part of the heading, show the heading plainly.
  const emphasis = introContent.headingEmphasis;
  const emphasisAt = emphasis ? introContent.heading.indexOf(emphasis) : -1;
  const headingBefore = emphasisAt === -1 ? introContent.heading : introContent.heading.slice(0, emphasisAt);
  const headingAfter = emphasisAt === -1 ? '' : introContent.heading.slice(emphasisAt + emphasis.length);

  return (
    <section className="flex flex-col items-center gap-20 bg-brand-gray px-6 py-16 dark:bg-neutral-900 lg:px-16 lg:py-28">
      <div className="flex w-full max-w-[1280px] flex-col items-center gap-20">
        <div className="flex w-full max-w-[768px] flex-col items-center gap-8 text-center">
          <h1 className="text-3xl font-medium leading-[120%] tracking-[0.01em] text-black dark:text-white sm:text-4xl lg:text-[52px]">
            {headingBefore}
            {emphasisAt !== -1 && <span className="font-script-inline">{emphasis}</span>}
            {headingAfter}
          </h1>
          <p className="text-lg leading-[160%] text-black dark:text-white/80 lg:text-2xl">{introContent.body}</p>
          <PillButton to={introContent.cta.to} label={introContent.cta.label} variant="script" />
        </div>

        {video && <PurposeVideo video={video} title={purposeVideoLabel} className="max-w-[1280px]" />}
      </div>
    </section>
  );
}
