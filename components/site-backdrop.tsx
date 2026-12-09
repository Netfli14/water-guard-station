"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import type { Language } from "@/lib/riverpulse-i18n";
import MoltenMetal from "@/components/ui/molten-metal";

const MotionPreference = createContext({ paused: false, toggle: () => {} });
const storageKey = "waterguard-background-paused";
const colors = ["#100518", "#b6ad7d"];

export function SiteBackdrop({ children }: { children: ReactNode }) {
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
        <MoltenMetal colors={colors} coreColor="#FFFFFF" speed={0.35} scale={4}
          detail={3} glow={1.6} thickness={1} haze={0.89} intro={false}
          mouseInteraction flareOnClick paused={paused} dpr={0.85} />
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
