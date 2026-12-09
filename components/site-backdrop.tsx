"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import type { Language } from "@/lib/riverpulse-i18n";
import MoltenMetal from "@/components/ui/molten-metal";

const MotionPreference = createContext({ paused: false, toggle: () => {} });
const storageKey = "waterguard-background-paused";
const colors = ["#100518", "#b6ad7d"];

function RecordedMetal({ paused }: { paused: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const light = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = video.current;
    const glow = light.current;
    if (!element || !glow) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const enabled = () => !paused && !reduce.matches && !document.hidden;
    let flare: Animation | undefined;
    const update = () => {
      if (enabled()) {
        if (!element.getAttribute("src")) element.src = "/assets/molten-loop.mp4";
        void element.play().catch(() => {});
      } else {
        element.pause();
        flare?.cancel();
      }
    };
    function point(event: PointerEvent) {
      if (!enabled()) return;
      glow!.style.left = event.clientX + "px";
      glow!.style.top = event.clientY + "px";
    }
    function flash(event: PointerEvent) {
      if (!enabled() || event.button !== 0 ||
        (event.target instanceof Element && event.target.closest("button,a,input,select,textarea,label"))) return;
      point(event);
      flare?.cancel();
      flare = glow!.animate([{ opacity: .55, scale: ".6" }, { opacity: .05, scale: "1.4" }], { duration: 1050 });
    }
    update();
    reduce.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    window.addEventListener("pointermove", point, { passive: true });
    window.addEventListener("pointerdown", flash);
    return () => {
      reduce.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("pointermove", point);
      window.removeEventListener("pointerdown", flash);
      flare?.cancel();
      element.pause();
    };
  }, [paused]);
  return <>
    <video ref={video} className="wg-metal-film" muted playsInline loop
      preload="none" poster="/assets/molten-still.webp" disablePictureInPicture />
    <div className="wg-metal-glint" ref={light} />
  </>;
}

export function SiteBackdrop({ children }: { children: ReactNode }) {
  const [recorded, setRecorded] = useState(false);
  const useRecording = useCallback(() => setRecorded(true), []);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    try { setPaused(localStorage.getItem(storageKey) === "true"); } catch {}
  }, []);
  function toggle() {
    const next = !paused;
    setPaused(next);
    try { localStorage.setItem(storageKey, String(next)); } catch {}
  }
  return (
    <MotionPreference.Provider value={{ paused, toggle }}>
      <div className="wg-metal" data-paused={paused} aria-hidden="true">
        {recorded ? <RecordedMetal paused={paused} /> : <MoltenMetal onUnavailable={useRecording} colors={colors} coreColor="#FFFFFF" speed={0.35} scale={4}
          detail={3} glow={1.6} thickness={1} haze={0.89} intro={false}
          mouseInteraction flareOnClick paused={paused} dpr={0.85} />}
      </div>
      {children}
    </MotionPreference.Provider>
  );
}

export function BackgroundMotionButton({ language }: { language: Language }) {
  const { paused, toggle } = useContext(MotionPreference);
  const label = {
    RU: paused ? "Включить движение фона" : "Приостановить движение фона",
    KZ: paused ? "Фон қозғалысын қосу" : "Фон қозғалысын кідірту",
    EN: paused ? "Resume background motion" : "Pause background motion",
  }[language];
  const Icon = paused ? Play : Pause;
  return <button type="button" className="rp-icon-button wg-motion-toggle" onClick={toggle}
    aria-label={label} title={label}><Icon aria-hidden="true" size={16} /></button>;
}
