"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Pause, Play } from "lucide-react";
import type { Language } from "@/lib/riverpulse-i18n";
import MoltenMetal from "@/components/ui/molten-metal";

const MotionPreference = createContext({ paused: false, toggle: () => {} });
export const useBackgroundPaused = () => useContext(MotionPreference).paused;
const storageKey = "waterguard-background-paused";
const colors = ["#06141f", "#348b9e"];

const subscribeMotion = (notify: () => void) => {
  window.addEventListener("storage", notify);
  return () => window.removeEventListener("storage", notify);
};
function readMotion() {
  try { return localStorage.getItem(storageKey) === "true"; } catch { return false; }
}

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
      glow!.style.transform = `translate3d(${event.clientX}px,${event.clientY}px,0)`;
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
  const home = usePathname() === "/";
  const [recorded, setRecorded] = useState(false);
  const useRecording = useCallback(() => setRecorded(true), []);
  const stored = useSyncExternalStore(subscribeMotion, readMotion, () => false);
  const [local, setLocal] = useState<boolean>();
  const paused = local ?? stored;
  function toggle() {
    const next = !paused;
    setLocal(next);
    try { localStorage.setItem(storageKey, String(next)); } catch {}
  }
  return (
    <MotionPreference.Provider value={{ paused, toggle }}>
      {!home && <div className="wg-metal" data-paused={paused} aria-hidden="true">
        {recorded ? <RecordedMetal paused={paused} /> : <MoltenMetal onUnavailable={useRecording} colors={colors} coreColor="#BDEDEB" speed={0.23} scale={4}
          detail={3} glow={1.15} thickness={1} haze={0.89} intro={false}
          mouseInteraction flareOnClick paused={paused} dpr={0.85} />}
      </div>}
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
