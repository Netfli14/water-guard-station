"use client";

import { useMemo, useState } from "react";
import { ExternalLink, Layers, MapPin } from "lucide-react";
import type { Language } from "@/lib/riverpulse-i18n";
import type { WaterBody } from "@/lib/water-bodies";
import { densityScenario } from "@/lib/waste-density";
import RasterWaterMap from "@/components/density-raster-map";

const text = (l: Language, ru: string, kz: string, en: string) => l === "RU" ? ru : l === "KZ" ? kz : en;

export default function WasteDensityMap({ language, body }: { language: Language; body: WaterBody }) {
  const scenario = useMemo(() => densityScenario(body), [body]);
  const [showDensity, setShowDensity] = useState(true);
  const { lat, lng } = scenario.center;
  const googleURL = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  return <section className="wg-density-map" aria-label={text(language, `Плотность мусора: ${body.name.RU}`, `Қоқыс тығыздығы: ${body.name.KZ}`, `Waste density: ${body.name.EN}`)}>
    <RasterWaterMap
      location={scenario.center}
      scenario={scenario}
      showDensity={showDensity}
      language={language}
      footer={attribution => <div className="wg-density-map-meta">
        <span>{lat.toFixed(6)}, {lng.toFixed(6)}</span>
        {attribution}
        <a href={googleURL} target="_blank" rel="noreferrer">Google Maps<ExternalLink size={13} aria-hidden="true" /></a>
      </div>}
    />
    <div className="wg-density-topline"><span><MapPin size={15} aria-hidden="true" />{body.name[language]}</span></div>
    <div className="wg-density-tools">
      <label><input type="checkbox" checked={showDensity} onChange={event => setShowDensity(event.target.checked)} /><Layers size={16} aria-hidden="true" />{text(language, "Слой плотности", "Тығыздық қабаты", "Density layer")}</label>
    </div>
    {showDensity && <div className="wg-density-legend">
      <div><strong>{text(language, "Плотность мусора", "Қоқыс тығыздығы", "Waste density")}</strong><span>{text(language, "Модель · индекс 0–100", "Модель · 0–100 индексі", "Model · index 0–100")}</span></div>
      <div className="wg-density-scale" aria-hidden="true" />
      <div className="wg-density-ticks" aria-hidden="true">{[0, 25, 50, 75, 100].map(n => <span key={n}>{n}</span>)}</div>
      <p>{text(language, "Синий цвет показывает низкую расчётную плотность, красный — высокую.", "Көк түс есептік тығыздықтың төмен, қызыл түс жоғары екенін көрсетеді.", "Modelled density runs from low in blue to high in red.")}</p>
    </div>}
  </section>;
}
