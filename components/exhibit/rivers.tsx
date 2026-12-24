"use client";

import { useState, type CSSProperties, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight, MapPin, Columns2 } from "lucide-react";
import { AppLink as Link } from "@/components/app-link";
import { copy, usePortal } from "@/components/portal";
import type { Language } from "@/lib/riverpulse-i18n";

// The divider value is Astana's share. The images stay at their original aspect
// ratio and the range input supplies native pointer, touch and assistive controls.
export function RiverComparison({ language }: { language: Language }) {
  const { session } = usePortal();
  const [split, setSplit] = useState(50);
  const t = (ru: string, kz: string, en: string) => copy(language, ru, kz, en);
  const astana = t("Астана", "Астана", "Astana");
  const sarykol = t("Сарыколь", "Сарыкөл", "Sarykol");
  const places = [
    {
      name: astana,
      description: t("Река Ишим", "Есіл өзені", "Ishim River"),
      lat: "51.1555", lng: "71.4264", position: 100,
    },
    {
      name: sarykol,
      description: t("Испытания RC-01", "RC-01 сынағы", "RC-01 field test"),
      lat: "42.535650", lng: "68.288398", position: 0,
    },
  ];

  function adjust(event: KeyboardEvent<HTMLInputElement>) {
    let next: number;
    switch (event.key) {
      case "ArrowLeft": case "ArrowDown": next = split - 5; break;
      case "ArrowRight": case "ArrowUp": next = split + 5; break;
      case "Enter": case " ": next = 50; break;
      default: return; // Native Home, End and Page keys.
    }
    event.preventDefault();
    setSplit(Math.min(100, Math.max(0, next)));
  }

  const pct = Math.round(split);
  const reset = t("Сравнить поровну", "Теңестіру", "Split equally");
  return <section id="field" className="wg-field" aria-label={t("Две реки", "Екі өзен", "Two rivers")}>
    <div className="wg-comparison" style={{ "--wg-split": split / 100 } as CSSProperties}>
      <div className="wg-banks">
        {/* Nikolamikovic82, CC0. https://commons.wikimedia.org/wiki/File:Ishim_River,_Astana.jpg */}
        <div className="wg-astana">
          <img src="/assets/astana.webp" alt={t("Мост через Ишим в Астане", "Астанадағы Есіл үстіндегі көпір", "Bridge across the Ishim in Astana")}
            width={1920} height={1440} loading="lazy" draggable={false} />
        </div>
        <div className="wg-sarykol">
          <img src="/assets/sarykol.webp" alt={t("Сарыколь у Сырдарьи, иллюстрация", "Сырдария маңындағы Сарыкөл, иллюстрация", "Illustration of Sarykol near the Syr Darya")}
            width={1672} height={941} loading="lazy" draggable={false} />
        </div>
      </div>

      <input className="wg-divider" type="range" min={0} max={100} step={0.1} value={split}
        aria-label={t("Сравнить Астану и Сарыколь", "Астана мен Сарыкөлді салыстыру", "Compare Astana and Sarykol")}
        aria-valuetext={astana + " " + pct + "% · " + sarykol + " " + (100 - pct) + "%"}
        aria-describedby="wg-divider-help" onKeyDown={adjust}
        onChange={event => setSplit(event.currentTarget.valueAsNumber)} />
      <div className="wg-divider-art" aria-hidden="true">
        <span className="wg-grip"><ChevronLeft/><ChevronRight/></span>
      </div>
      <span className="wg-sr-only" id="wg-divider-help">
        {t("Влево открывается Сарыколь, вправо Астана. Enter вернёт линию в центр.",
          "Солға жылжытсаңыз Сарыкөл, оңға жылжытсаңыз Астана ашылады. Enter сызықты ортаға қайтарады.",
          "Move left for Sarykol, right for Astana. Enter resets the divider.")}
      </span>

      {places.map(({name, description, lat, lng, position}) => {
        const share = position === 100 ? split : 100 - split;
        return <div key={position} className="wg-place" data-side={position === 100 ? "left" : "right"}
          data-small={share < 44} hidden={share <= 32}>
          <span>{description}{position === 0 && <span className="wg-nearby">{t(" у Сырдарьи", " · Сырдария маңы", " near the Syr Darya")}</span>}</span>
          <h2><button type="button" onClick={() => setSplit(split === position ? 50 : position)}
            aria-label={split === position ? name + " · " + reset : t("Показать", "Көрсету", "Show") + " · " + name}>
            {name}
          </button></h2>
          <a className="wg-coords" href={"https://www.google.com/maps/search/?api=1&query=" + lat + "%2C" + lng}
            aria-label={t("На карте", "Картада", "View map") + " · " + name + " · " + lat + "° N " + lng + "° E"}
            title={name + " · " + lat + "° N " + lng + "° E"} target="_blank" rel="noopener noreferrer">
            <MapPin size={16} aria-hidden="true" />
            <span>{lat}° N &nbsp; {lng}° E</span>
            <span>{t("На карте", "Картада", "View map")}</span>
          </a>
        </div>;
      })}
    </div>
    <div className="wg-field-foot">
      <small>
        <a href="https://commons.wikimedia.org/wiki/File:Ishim_River,_Astana.jpg" title="Nikolamikovic82 · Wikimedia Commons · CC0" target="_blank" rel="noopener noreferrer">
          {t("Фото Астаны", "Астана суреті", "Astana photo")}
        </a>
        <span>{t("Иллюстрация Сарыколя", "Сарыкөл иллюстрациясы", "Sarykol illustration")}</span>
      </small>
      <button type="button" className="wg-reset" disabled={split === 50}
        onClick={() => setSplit(50)}>
        {split === 50 ? t("Потяните за линию", "Сызықты жылжытыңыз", "Drag the line") : <><Columns2 size={17}/>{reset}</>}
      </button>
      <Link className="wg-action" href={session ? "/map" : "/register?role=jury"}>
        {session ? t("Открыть карту","Картаны ашу","Open map") : t("Карта для гостей","Қонақтарға арналған карта","Guest map access")}
      </Link>
    </div>
  </section>;
}
