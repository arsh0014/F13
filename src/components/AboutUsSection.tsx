import { ArrowRight, Compass, Eye, Layers } from 'lucide-react';
import { ABOUT_US_CONTENT, IMAGES } from '../data/siteContent';
import { ResilientImage } from './ResilientImage';
import { ImageMaskReveal } from './motion/ImageMaskReveal';
import { KineticText } from './motion/KineticLink';
import { HairlineDraw, MaskReveal } from './motion/RevealBlock';
import { SplitText } from './motion/SplitText';

interface AboutUsSectionProps {
  onExploreServices?: () => void;
  onStartConversation?: () => void;
}

export function AboutUsSection({
  onExploreServices,
  onStartConversation,
}: AboutUsSectionProps) {
  return (
    <section
      id="about"
      data-nav-theme="light"
      aria-label="About F13 Technologies"
      className="scroll-mt-12 py-20 sm:py-28 lg:py-36 bg-white text-[#0A0A0A] border-t border-[#0A0A0A]/10"
    >
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
        {/* Top Editorial Heading + Company Introduction Lead */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-14 lg:mb-20 items-end">
          <div className="lg:col-span-7">
            <MaskReveal direction="left" className="mb-4">
              <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#008774]">
                {ABOUT_US_CONTENT.eyebrow}
              </div>
            </MaskReveal>
            <SplitText
              as="h2"
              text={ABOUT_US_CONTENT.headline}
              accentSuffix="."
              mode="words"
              className="font-display font-semibold tracking-[-0.04em] text-[#0A0A0A] leading-[0.98] [text-wrap:balance]"
              style={{ fontSize: 'clamp(2.05rem, 5.4vw, 4.75rem)' }}
            />
          </div>
          <div className="lg:col-span-5">
            <MaskReveal direction="right" delay={0.1}>
              <p className="text-sm sm:text-base text-[#525252] leading-relaxed max-w-md lg:ml-auto">
                {ABOUT_US_CONTENT.leadIntro}
              </p>
            </MaskReveal>
          </div>
        </div>

        {/* Asymmetric Editorial Grid: Who We Are / Company Intro + Mission, Vision & Expertise */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
          {/* Left Card: Who We Are & Company Introduction */}
          <article className="lg:col-span-5 bg-[#F6F6F4] border border-[#0A0A0A]/10 rounded-2xl overflow-hidden flex flex-col justify-between hover:border-[#008774]/40 transition-colors duration-300">
            <div className="aspect-[16/10] overflow-hidden bg-[#EAEAE6]">
              <ImageMaskReveal direction="left" parallax className="w-full h-full">
                <ResilientImage
                  src={IMAGES.approachTeam}
                  alt="F13 Technologies strategists and architects collaborating around a studio table"
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-500 ease-out hover:scale-[1.02]"
                />
              </ImageMaskReveal>
            </div>

            <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between gap-6">
              <div className="space-y-5">
                <MaskReveal direction="up">
                  <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#008774]">
                    01 · {ABOUT_US_CONTENT.whoWeAreTitle}
                  </span>
                  <h3 className="mt-2 font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#0A0A0A]">
                    {ABOUT_US_CONTENT.whoWeAreTitle}
                  </h3>
                  <p className="mt-2 text-sm text-[#525252] leading-relaxed">
                    {ABOUT_US_CONTENT.whoWeAreBody}
                  </p>
                </MaskReveal>

                <div className="pt-5 relative">
                  <HairlineDraw className="absolute top-0 inset-x-0 h-[1px] bg-[#0A0A0A]/10" />
                  <MaskReveal direction="up" delay={0.08}>
                    <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#0A0A0A]/50">
                      {ABOUT_US_CONTENT.companyIntroTitle}
                    </span>
                    <p className="mt-2 text-sm text-[#525252] leading-relaxed">
                      {ABOUT_US_CONTENT.companyIntroBody}
                    </p>
                  </MaskReveal>
                </div>
              </div>

              {(onExploreServices || onStartConversation) && (
                <div className="pt-4 border-t border-[#0A0A0A]/10 flex flex-wrap items-center gap-6">
                  {onExploreServices && (
                    <button
                      type="button"
                      onClick={onExploreServices}
                      className="group inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.09em] text-[#0A0A0A] pb-1 border-b border-[#0A0A0A] hover:text-[#008774] hover:border-[#008774] transition-colors cursor-pointer"
                    >
                      <KineticText>EXPLORE SERVICES</KineticText>
                      <ArrowRight
                        className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    </button>
                  )}
                  {onStartConversation && (
                    <button
                      type="button"
                      onClick={onStartConversation}
                      className="group inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.09em] text-[#525252] pb-1 border-b border-[#0A0A0A]/25 hover:text-[#008774] hover:border-[#008774] transition-colors cursor-pointer"
                    >
                      <KineticText>WORK WITH US</KineticText>
                    </button>
                  )}
                </div>
              )}
            </div>
          </article>

          {/* Right Column: Mission + Vision + Expertise */}
          <div className="lg:col-span-7 flex flex-col gap-5 sm:gap-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6">
              {/* Our Mission */}
              <MaskReveal direction="up" delay={0.05} className="h-full">
                <article className="group h-full bg-[#F6F6F4] border border-[#0A0A0A]/10 rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6 hover:-translate-y-0.5 hover:border-[#008774]/45 transition-all duration-300 ease-out">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#008774]">
                        02 · {ABOUT_US_CONTENT.missionTitle}
                      </span>
                      <span className="w-9 h-9 rounded-xl bg-white border border-[#0A0A0A]/10 flex items-center justify-center text-[#008774] group-hover:border-[#008774]/40 transition-colors">
                        <Compass className="w-4 h-4" aria-hidden="true" />
                      </span>
                    </div>
                    <HairlineDraw className="h-[1px] w-full bg-[#0A0A0A]/10" delay={0.12} />
                  </div>
                  <div>
                    <h3 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#0A0A0A] group-hover:text-[#008774] transition-colors">
                      {ABOUT_US_CONTENT.missionTitle}
                    </h3>
                    <p className="mt-2.5 text-sm text-[#525252] leading-relaxed">
                      {ABOUT_US_CONTENT.missionBody}
                    </p>
                  </div>
                </article>
              </MaskReveal>

              {/* Our Vision */}
              <MaskReveal direction="up" delay={0.12} className="h-full">
                <article className="group h-full bg-[#F6F6F4] border border-[#0A0A0A]/10 rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6 hover:-translate-y-0.5 hover:border-[#008774]/45 transition-all duration-300 ease-out">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#008774]">
                        03 · {ABOUT_US_CONTENT.visionTitle}
                      </span>
                      <span className="w-9 h-9 rounded-xl bg-white border border-[#0A0A0A]/10 flex items-center justify-center text-[#008774] group-hover:border-[#008774]/40 transition-colors">
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      </span>
                    </div>
                    <HairlineDraw className="h-[1px] w-full bg-[#0A0A0A]/10" delay={0.18} />
                  </div>
                  <div>
                    <h3 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#0A0A0A] group-hover:text-[#008774] transition-colors">
                      {ABOUT_US_CONTENT.visionTitle}
                    </h3>
                    <p className="mt-2.5 text-sm text-[#525252] leading-relaxed">
                      {ABOUT_US_CONTENT.visionBody}
                    </p>
                  </div>
                </article>
              </MaskReveal>
            </div>

            {/* Our Expertise */}
            <MaskReveal direction="up" delay={0.16} className="flex-1">
              <article className="h-full bg-[#F6F6F4] border border-[#0A0A0A]/10 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6 hover:border-[#008774]/35 transition-colors duration-300">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#008774]">
                      04 · {ABOUT_US_CONTENT.expertiseTitle}
                    </span>
                    <h3 className="mt-1.5 font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#0A0A0A]">
                      {ABOUT_US_CONTENT.expertiseTitle}
                    </h3>
                  </div>
                  <span className="w-9 h-9 rounded-xl bg-white border border-[#0A0A0A]/10 flex items-center justify-center text-[#008774] shrink-0">
                    <Layers className="w-4 h-4" aria-hidden="true" />
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 relative">
                  <HairlineDraw className="absolute top-0 inset-x-0 h-[1px] bg-[#0A0A0A]/10" />
                  {ABOUT_US_CONTENT.expertisePillars.map((pillar) => (
                    <div
                      key={pillar.index}
                      className="group relative overflow-hidden rounded-xl bg-white border border-[#0A0A0A]/8 p-4 sm:p-5 hover:border-[#008774]/45 hover:-translate-y-0.5 transition-all duration-200"
                    >
                      <div className="flex items-baseline justify-between gap-2 mb-1.5">
                        <h4 className="font-display text-sm sm:text-base font-semibold text-[#0A0A0A] group-hover:text-[#008774] transition-colors">
                          {pillar.title}
                        </h4>
                        <span className="font-mono text-[10px] text-[#008774] tabular-nums">
                          {pillar.index}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-[#525252] leading-relaxed">
                        {pillar.summary}
                      </p>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-0 inset-x-0 h-[2px] bg-[#00C2A8] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out"
                      />
                    </div>
                  ))}
                </div>
              </article>
            </MaskReveal>
          </div>
        </div>
      </div>
    </section>
  );
}
