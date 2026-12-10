import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { BRAND_HERO_DAY, BRAND_HERO_NIGHT } from "@/components/brand/brand-assets";

/** Decorative motion only. Mask authored against the two existing 1024×576 brand images. */
export function OdysseySeascape() {
  const { locale } = useI18n();
  const svgRef = useRef<SVGSVGElement>(null);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(media.matches);
    media.addEventListener("change", sync);
    sync();
    return () => media.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    let visible = true;
    const sync = () => {
      if (paused || reduced || document.hidden || !visible) svg.pauseAnimations?.();
      else svg.unpauseAnimations?.();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(svg);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [paused, reduced]);

  return (
    <>
      <div className="odyssey-backdrop odyssey-backdrop--living" aria-hidden="true">
        <svg ref={svgRef} className="odyssey-seascape" viewBox="0 0 1024 576" preserveAspectRatio="xMidYMid slice" focusable="false">
          <defs>
            {/* Low amplitude, anisotropic displacement; the photograph is the texture. */}
            <filter id="odyssey-sea-ripple" x="-4%" y="-4%" width="108%" height="108%" colorInterpolationFilters="sRGB">
              <feTurbulence type="fractalNoise" baseFrequency=".022 .105" numOctaves="2" seed="12" result="wave">
                <animate attributeName="baseFrequency" values=".022 .105;.027 .135;.022 .105" dur="9s" repeatCount="indefinite" />
              </feTurbulence>
              <feOffset in="wave" dx="0" dy="0" result="drift">
                <animate attributeName="dx" values="-8;8;-8" dur="12s" repeatCount="indefinite" />
                <animate attributeName="dy" values="0;6;0" dur="8s" repeatCount="indefinite" />
              </feOffset>
              <feDisplacementMap in="SourceGraphic" in2="drift" scale="4" xChannelSelector="R" yChannelSelector="G" />
            </filter>
            <linearGradient id="odyssey-water-fade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="black" />
              <stop offset=".09" stopColor="white" />
              <stop offset="1" stopColor="white" />
            </linearGradient>
            <mask id="odyssey-water-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="576">
              <rect width="1024" height="576" fill="black" />
              <path d="M0 246 L1024 252 L981 263 967 280 954 291 936 313 917 325 904 339 880 350 859 370 821 375 792 377 770 385 746 382 724 394 700 396 680 408 708 413 737 423 761 433 797 442 819 456 810 472 781 479 762 492 743 485 710 492 686 505 665 511 644 524 620 526 601 539 578 537 558 554 530 557 511 576 H0Z" fill="url(#odyssey-water-fade)" />
              <path d="M100 256 128 246 169 239 202 242 234 239 272 246 316 250 356 251 395 263 332 271 248 269 174 267 126 264Z M566 250 589 242 621 232 644 234 673 249 648 256 607 256Z M696 251 737 233 775 229 817 242 835 251 782 258 743 256Z M598 407 616 401 631 409 613 417Z M637 405 650 398 658 407 647 414Z" fill="black"/>
            </mask>
            <radialGradient id="odyssey-reflection">
              <stop offset="0" stopColor="#ffe4ab" stopOpacity=".85" />
              <stop offset=".42" stopColor="#ffe4ab" stopOpacity=".3" />
              <stop offset="1" stopColor="#ffe4ab" stopOpacity="0" />
            </radialGradient>
          </defs>
          <image className="odyssey-image--day" href={BRAND_HERO_DAY} width="1024" height="576" />
          <image className="odyssey-image--night" href={BRAND_HERO_NIGHT} width="1024" height="576" />
          {!paused && !reduced && (
            <g mask="url(#odyssey-water-mask)" className="odyssey-water-motion">
              <image className="odyssey-image--day" href={BRAND_HERO_DAY} width="1024" height="576" filter="url(#odyssey-sea-ripple)" />
              <image className="odyssey-image--night" href={BRAND_HERO_NIGHT} width="1024" height="576" filter="url(#odyssey-sea-ripple)" />
              <g className="odyssey-reflection">
                {Array.from({ length: 26 }, (_, i) => {
                  const y = 257 + i * 7.6;
                  const x = 835 + Math.sin(i * 2.37) * (4 + i * 1.15);
                  return (
                    <ellipse key={i} cx={x} cy={y} rx={8 + i * 1.6} ry={0.75 + i * .04} fill="url(#odyssey-reflection)">
                      <animate attributeName="opacity" values=".08;.7;.14;.08" dur={`${2.6 + (i % 7) * .32}s`} begin={`${-i * .23}s`} repeatCount="indefinite" />
                      <animate attributeName="cx" values={`${x};${x + 5 + i * .18};${x}`} dur={`${4 + (i % 5) * .5}s`} begin={`${-i * .31}s`} repeatCount="indefinite" />
                    </ellipse>
                  );
                })}
              </g>
            </g>
          )}
        </svg>
      </div>
      {!reduced && (
        <button type="button" className="odyssey-motion-control" aria-pressed={paused} onClick={() => setPaused(v => !v)}>
          <span aria-hidden="true">{paused ? "▶" : "Ⅱ"}</span>
          {locale === "fr" ? (paused ? "Animer le paysage" : "Pause du paysage") : (paused ? "Animate landscape" : "Pause landscape")}
        </button>
      )}
    </>
  );
}
