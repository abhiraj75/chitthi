"use client";
// Landing-page choreography: Lenis smooth scroll, an envelope that opens once per session, then one GSAP
// hero sequence (headline words rise, the letter drops in, reason stickers slap on). Off for reduced motion.
import { useLayoutEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger, SplitText);

const INTRO_KEY = "chitthi-intro"; // also read by the before-paint script in app/page.tsx

const svg = (d: string, fill: string) => (
  <svg viewBox="0 0 160 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
    <path d={d} fill={fill} stroke="var(--color-aubergine)" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
  </svg>
);

export function LandingMotion() {
  useLayoutEffect(() => {
    const overlay = document.getElementById("intro");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let seen = true;
    try { seen = !!sessionStorage.getItem(INTRO_KEY); } catch {}
    if (overlay && (reduced || seen)) overlay.style.display = "none";
    if (reduced) return;

    const lenis = new Lenis({ lerp: 0.1 });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    let skip = () => {};
    const ctx = gsap.context(() => {
      const tl = gsap.timeline();
      if (overlay && !seen) {
        lenis.stop();
        const done = () => { try { sessionStorage.setItem(INTRO_KEY, "1"); } catch {} lenis.start(); };
        const big = Math.max(innerWidth, innerHeight) / 200;
        tl.from("[data-env]", { y: -70, rotate: -5, opacity: 0, duration: 0.6, ease: "back.out(1.6)" })
          .to("[data-seal]", { scale: 1.25, duration: 0.15, ease: "power1.out" }, "+=0.2")
          .to("[data-seal]", { scale: 0, rotate: 45, opacity: 0, duration: 0.25, ease: "power2.in" })
          .to("[data-flap]", { rotationX: 180, duration: 0.6, ease: "power2.inOut" })
          .set("[data-flap]", { zIndex: 0 }, "-=0.3")
          .to("[data-paper]", { yPercent: -60, duration: 0.7, ease: "power3.out" }, "-=0.1")
          .to("[data-env-part]", { opacity: 0, duration: 0.35 }, "+=0.25")
          .to("[data-paper]", { scale: big, opacity: 0, duration: 0.8, ease: "power2.in" }, "<")
          .to(overlay, { autoAlpha: 0, duration: 0.45 }, "-=0.45")
          .set(overlay, { display: "none" })
          .call(done)
          .addLabel("hero", "-=0.35");
        skip = () => { if (tl.time() < tl.labels.hero) tl.seek("hero", false); };
      }
      const split = SplitText.create("[data-headline]", { type: "words", mask: "words" });
      tl.from(split.words, { yPercent: 115, duration: 0.9, stagger: 0.06, ease: "power4.out" }, overlay && !seen ? "hero" : 0)
        .from("[data-hero-copy]", { opacity: 0, y: 16, duration: 0.6, ease: "power4.out" }, "-=0.5")
        .from("[data-letter]", { y: 80, rotate: 8, opacity: 0, duration: 1, ease: "power4.out" }, "<-0.6")
        .from("[data-slap]", { scale: 2.4, opacity: 0, y: -30, rotate: () => gsap.utils.random(-25, 25), duration: 0.45, stagger: 0.22, ease: "back.out(2.4)" }, "-=0.3")
        .from("[data-stamp]", { scale: 3, opacity: 0, duration: 0.35, ease: "power2.in" }, "+=0.05");
      gsap.from("[data-sign]", {
        y: 50, rotate: (i) => (i % 2 ? 6 : -6), opacity: 0, duration: 0.7, stagger: 0.1, ease: "back.out(1.8)",
        scrollTrigger: { trigger: "[data-signs]", start: "top 80%" },
      });
    });
    const onKey = () => skip();
    window.addEventListener("keydown", onKey);
    overlay?.addEventListener("click", onKey);
    return () => { window.removeEventListener("keydown", onKey); overlay?.removeEventListener("click", onKey); ctx.revert(); gsap.ticker.remove(tick); lenis.destroy(); };
  }, []);

  return (
    <div id="intro" suppressHydrationWarning className="fixed inset-0 z-[60] grid cursor-pointer place-items-center overflow-hidden bg-peacock motion-reduce:hidden">
      <div data-env className="relative w-[min(560px,86vw)] [aspect-ratio:1.6] [perspective:1400px]">
        <div data-env-part className="absolute inset-0 rounded-lg border-2 border-aubergine bg-marigold-soft shadow-[8px_8px_0_var(--color-aubergine)]" />
        <div data-paper className="letter ruled absolute inset-x-[6%] top-[7%] bottom-[5%] z-[1] grid place-content-center text-center">
          <span className="display text-[clamp(40px,9vw,76px)] leading-none text-aubergine">Chitthi</span>
          <span className="mt-2 text-2xl font-bold text-rani" lang="hi">चिट्ठी</span>
        </div>
        <div data-env-part className="absolute inset-0 z-[2]">
          {svg("M0 0 L80 56 L160 0 L160 100 L0 100 Z", "var(--color-marigold)")}
          <span className="display absolute inset-x-[7%] bottom-[10%] text-[clamp(13px,2.9vw,22px)] whitespace-nowrap text-aubergine">
            To a founder you share something with
          </span>
        </div>
        <div data-flap data-env-part className="absolute inset-x-0 top-0 z-[3] h-[60%] origin-top">
          {svg("M0 0 L160 0 L80 100 Z", "var(--color-marigold)")}
          <span data-seal className="display absolute top-full left-1/2 grid size-[clamp(52px,10vw,72px)] -translate-x-1/2 -translate-y-[70%] place-items-center rounded-full border-2 border-aubergine bg-rani pt-1 text-[clamp(26px,5vw,36px)] text-white shadow-[3px_3px_0_var(--color-aubergine)]" lang="hi">च</span>
        </div>
      </div>
      <button type="button" className="btn-send absolute right-6 bottom-6">Skip</button>
    </div>
  );
}
