"use client";
// Landing-page choreography: Lenis smooth scroll + one GSAP hero sequence
// (headline words rise, the letter drops in, reason stickers slap on). Off for reduced motion.
import { useLayoutEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger, SplitText);

export function LandingMotion() {
  useLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ lerp: 0.1 });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      const split = SplitText.create("[data-headline]", { type: "words", mask: "words" });
      const tl = gsap.timeline({ defaults: { ease: "power4.out" } });
      tl.from(split.words, { yPercent: 115, duration: 0.9, stagger: 0.06 })
        .from("[data-hero-copy]", { opacity: 0, y: 16, duration: 0.6 }, "-=0.5")
        .from("[data-letter]", { y: 80, rotate: 8, opacity: 0, duration: 1 }, 0.25)
        .from("[data-slap]", { scale: 2.4, opacity: 0, y: -30, rotate: () => gsap.utils.random(-25, 25), duration: 0.45, stagger: 0.22, ease: "back.out(2.4)" }, "-=0.3")
        .from("[data-stamp]", { scale: 3, opacity: 0, duration: 0.35, ease: "power2.in" }, "+=0.05");
      gsap.from("[data-sign]", {
        y: 50, rotate: (i) => (i % 2 ? 6 : -6), opacity: 0, duration: 0.7, stagger: 0.1, ease: "back.out(1.8)",
        scrollTrigger: { trigger: "[data-signs]", start: "top 80%" },
      });
    });
    return () => { ctx.revert(); gsap.ticker.remove(tick); lenis.destroy(); };
  }, []);
  return null;
}
