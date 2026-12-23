"use client";

import { useRef, type KeyboardEvent, type TouchEvent } from "react";
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import { copy } from "@/components/portal";
import type { Language } from "@/lib/riverpulse-i18n";

const captions = [
  ["rc-01", "RiverCleaner RC-01", "RiverCleaner RC-01", "RiverCleaner RC-01"],
  ["bow", "Два поплавка", "Екі қалтқы", "Twin floats"],
  ["deck", "Камера на корпусе", "Корпустағы камера", "Deck camera"],
  ["camera", "Ультразвуковой дальномер", "Ультрадыбыстық қашықтық өлшегіш", "Ultrasonic range sensor"],
  ["sensors", "Датчики у воды", "Су бетіндегі датчиктер", "Water sensors"],
  ["float", "Правый поплавок", "Оң жақ қалтқы", "Right float"],
  ["controller", "Плата управления", "Басқару тақтасы", "Control board"],
  ["module", "Корпус станции", "Станция қорабы", "Station enclosure"],
  ["station", "Электроника станции", "Станция электроникасы", "Inside the station"],
] as const;

export function photosFor(language: Language) {
  return captions.map(([name,ru,kz,en],i) => ({
    path: "/assets/field/"+name+".webp", alt: copy(language,ru,kz,en), cutout: i < 3,
  }));
}

export function Photos({ language, index, onSelect, dialog }: {
  language: Language;
  index: number;
  onSelect: (index: number) => void;
  dialog: React.RefObject<HTMLDialogElement | null>;
}) {
  const start = useRef<[number,number] | undefined>(undefined);
  const images = photosFor(language);
  const current = images[index];
  const t = (ru: string, kz: string, en: string) => copy(language, ru, kz, en);
  const step = (dir: number) => onSelect((index + dir + images.length) % images.length);
  function keys(e: KeyboardEvent) {
    if (!["ArrowRight","ArrowLeft"].includes(e.key)) return;
    e.preventDefault();
    step(e.key === "ArrowRight" ? 1 : -1);
  }
  const touch = {
    onTouchStart(e: TouchEvent) {
      const finger = e.touches[0];
      start.current = e.touches.length === 1 ? [finger.clientX,finger.clientY] : undefined;
    },
    onTouchEnd(e: TouchEvent) {
      const p = start.current;
      start.current = undefined;
      if (!p || e.touches.length) return;
      const dx = e.changedTouches[0].clientX - p[0];
      if (Math.abs(dx) > Math.max(42, Math.abs(e.changedTouches[0].clientY)*1.3)) step(dx < 0 ? 1 : -1);
    }
  };
  const controls = <div className="wg-frame-nav">
    <button type="button" onClick={() => step(-1)} aria-label={t("Предыдущее фото","Алдыңғы фото","Previous photo")}><ChevronLeft/></button>
    <output aria-live="polite">{index+1} / {images.length}</output>
    <button type="button" onClick={() => step(1)} aria-label={t("Следующее фото","Келесі фото","Next photo")}><ChevronRight/></button>
  </div>;
  return <>
    <section className="wg-photographs" id="gallery" aria-labelledby="wg-gallery-title" onKeyDown={keys}>
      <div className="wg-photo-aside">
        <h2 id="wg-gallery-title">{t("Прототип в деталях","Прототип бөлшектері","The prototype up close")}</h2>
        <p aria-live="polite">{current.alt}</p>
        {controls}
        <div className="wg-contact-sheet">
          {images.map(({path,alt},i) => <button type="button" key={path} aria-label={alt} aria-pressed={index === i} onClick={() => onSelect(i)}>
            <img loading="lazy" src={path} alt="" width={92} height={72}/>
          </button>)}
        </div>
      </div>
      <button className="wg-photo-main" type="button" aria-label={t("Увеличить фото","Фотоны үлкейту","Enlarge photo")}
        onClick={() => dialog.current?.showModal()} {...touch}>
        <img key={current.path} src={current.path} loading="lazy" alt={current.alt} />
        <span><Maximize2 size={20}/></span>
      </button>
    </section>
    <dialog className="wg-zoom" ref={dialog} aria-label={t("Фотографии прототипа","Прототип фотосуреттері","Prototype photos")}
      onKeyDown={keys} onClick={e=>{if(e.target===dialog.current) dialog.current?.close();}}>
      <button className="wg-zoom-close" type="button" aria-label={t("Закрыть фото","Фотоны жабу","Close photo")} onClick={() => dialog.current?.close()}><X/></button>
      <img key={current.path} loading="lazy" src={current.path} alt={current.alt} {...touch} />
      <div><span aria-live="polite">{current.alt}</span>{controls}</div>
    </dialog>
  </>;
}
