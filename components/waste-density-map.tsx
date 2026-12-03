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
  const googleURL = `https://www.google.com/maps/search/?api=1&query=${body.coordinates.lat},${body.coordinates.lng}`;
  return <section className="wg-density-map" aria-label={text(language, `Плотность мусора: ${body.name.RU}`, `Қоқыс тығыздығы: ${body.name.KZ}`, `Waste density: ${body.name.EN}`)}>
    <RasterWaterMap
      location={body.coordinates}
      scenario={scenario}
      showDensity={showDensity}
      language={language}
      footer={attribution => <div className="wg-density-map-meta">
        <span>{body.coordinates.lat.toFixed(6)}, {body.coordinates.lng.toFixed(6)}</span>
        {attribution}
        <a href={googleURL} target="_blank" rel="noreferrer">Google Maps<ExternalLink size={13} aria-hidden="true" /></a>
      </div>}
    />
    <div className="wg-density-topline"><span><MapPin size={15} aria-hidden="true" />{body.name[language]}</span><span className="wg-density-demo">{text(language, "ДЕМО-СЦЕНАРИЙ", "ДЕМО-СЦЕНАРИЙ", "DEMO SCENARIO")}</span></div>
    <div className="wg-density-tools">
      <label><input type="checkbox" checked={showDensity} onChange={event => setShowDensity(event.target.checked)} /><Layers size={16} aria-hidden="true" />{text(language, "Слой плотности", "Тығыздық қабаты", "Density layer")}</label>
    </div>
    <div className="wg-density-legend">
      <div><strong>{text(language, "Плотность мусора", "Қоқыс тығыздығы", "Waste density")}</strong><span>{text(language, "Относительный индекс", "Салыстырмалы индекс", "Relative index")}</span></div>
      <div className="wg-density-scale" aria-hidden="true" />
      <div className="wg-density-ticks" aria-hidden="true">{[0, 25, 50, 75, 100].map(n => <span key={n}>{n}</span>)}</div>
      <p>{text(language, "Синий: ниже. Красный: выше. Пример визуализации, не полевые измерения.", "Көк: төмен. Қызыл: жоғары. Көрсетуге арналған мысал, далалық өлшем емес.", "Blue: lower. Red: higher. Illustrative visualisation, not field measurements.")}</p>
    </div>
  </section>;
}
