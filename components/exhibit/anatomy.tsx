"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { copy } from "@/components/portal";
import type { Language } from "@/lib/riverpulse-i18n";
import { photosFor } from "./photos";
import type { ExhibitScene } from "./model";

const pose = (value: number) => value<2 ? value*.5 : value-1;
const stops = ["hull","inside","optics","control","sensors","assembly"] as const;

export function Anatomy({language,still,showPhoto}: {
  language: Language;
  still: boolean;
  showPhoto: (id:number) => void;
}) {
  const t = (ru: string, kz: string, en: string) => copy(language,ru,kz,en);
  const parts = [
    {
      label: t("Корпус","Корпус","Hull"),
      title: t("Между поплавками","Екі қалтқының арасы","Between the floats"),
      body: t("Два поплавка держат корпус над водой. Между ними остаётся проход для плавающего мусора.",
        "Екі қалтқы корпусты су үстінде ұстайды. Олардың арасына су бетіндегі қоқыс жиналады.",
        "Twin floats keep the deck above water. Floating litter passes between them for collection."),
      photo: 1,
    },
    {
      label: t("Разборка","Бөлшектеу","Cutaway"),
      title: t("Внутри RC-01","RC-01 ішінде","Inside RC-01"),
      body: t("Камера и солнечная панель находятся на крышке. Под ней расположен контроллер, а сбоку от корпуса свисают датчики.",
        "Камера мен күн панелі қақпақта орналасқан. Оның астында контроллер бар, ал датчиктер корпустың бүйіріне бекітілген.",
        "The camera and solar panel sit on the lid. The controller fits underneath, with the sensors mounted to one side."),
      photo: 0,
    },
    {
      label: t("Камера","Камера","Camera"),
      title: t("Взгляд с борта","Борттан көрініс","Onboard vision"),
      body: t("Камера смотрит вперёд между поплавками. В подключённом видеопотоке модель YOLO выделяет мусор для оператора.",
        "Камера екі қалтқының арасына бағытталған. Бейне қосылғанда YOLO моделі операторға қоқысты белгілеп көрсетеді.",
        "The camera looks ahead between the floats. When the video feed is connected, YOLO highlights litter for the operator."),
      photo: 2,
    },
    {
      label: "ESP32",
      title: t("Под крышкой","Қақпақ астында","Under the lid"),
      body: t("Плата ESP32 собирает показания датчиков. Рядом с роботом их можно получить по Bluetooth, а через Wi-Fi отправить на сервер.",
        "ESP32 тақтасы датчиктердің көрсеткіштерін жинайды. Деректерді жақыннан Bluetooth арқылы алуға немесе Wi-Fi арқылы серверге жіберуге болады.",
        "The ESP32 board collects sensor readings. A nearby device can receive them over Bluetooth, or the robot can send them to a server over Wi-Fi."),
      photo: 6,
    },
    {
      label: t("Датчики","Датчиктер","Sensors"),
      title: t("У кромки воды","Су бетінде","At the waterline"),
      body: t("Датчики закреплены у правого поплавка. На платформе можно следить за температурой воды, её мутностью и уровнем pH.",
        "Датчиктер оң жақ қалтқының жанында орналасқан. Платформада судың температурасын, лайлылығын және pH деңгейін бақылауға болады.",
        "Sensors sit beside the right float. The platform tracks water temperature, turbidity and pH as readings arrive."),
      photo: 4,
    },
    {
      label: t("Сборка","Құрастыру","Assembly"),
      title: t("Снова в сборе","Робот жиналды","Back together"),
      body: t("Камера, датчики и плата работают вместе. На берегу команда видит, где находится робот и какие данные он передал.",
        "Камера, датчиктер мен тақта бірге жұмыс істейді. Жағадағы топ роботтың орнын және одан келген деректерді көре алады.",
        "With the camera, sensors and board in place, the team on shore can see the robot’s position and the readings it has sent."),
      photo: 0,
    },
  ];
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [active, setActive] = useState(0);
  const [ready, setReady] = useState(false);
  const activeRef = useRef(0);
  const updateActive = (index:number) => {
    if (index !== activeRef.current) { activeRef.current = index; setActive(index); }
  };
  const part = parts[active];
  const photo = photosFor(language)[part.photo];

  useEffect(() => {
    const root = section.current!;
    const surface = canvas.current!;
    const stage = surface.parentElement!;
    let scene: ExhibitScene | undefined;
    let requested = false, disposed = false, inView = false, raf = 0;
    let lastWidth = 0, lastHeight = 0, angle = 0, aim = 0, lastPose = -1;
    let top = 0, step = 1, offset = 0;
    const measure = () => {
      top = root.getBoundingClientRect().top + scrollY;
      step = Math.max(1, (root.offsetHeight - stage.offsetHeight) / 5.24);
      schedule();
    };
    function paint() {
      raf = 0;
      if (!inView || disposed) return;
      const distance = Math.max(0, (scrollY-top) / step);
      const value = still ? activeRef.current : Math.min(5, distance);
      const chapter = Math.round(value);
      updateActive(chapter);
      const phase = Math.min(1,Math.abs(value - chapter)*2);
      root.style.setProperty("--copy-alpha", String(1 - Math.pow(phase,4) * .94));
      root.style.setProperty("--travel", String(phase * 12 * Math.sign(chapter-value)));
      root.style.setProperty("--progress", String(value/5));
      if (!scene) return;
      const w = surface.clientWidth, h = surface.clientHeight;
      if (w !== lastWidth || h !== lastHeight) {
        scene.resize(w,h);
        lastWidth = w; lastHeight = h; lastPose = -1;
      }
      angle += (aim - angle) * .12;
      if (lastPose !== value || Math.abs(aim-angle)>.0001 || offset!==0) {
        scene.draw(pose(value), angle, offset);
        lastPose = value;
      }
      if (Math.abs(aim-angle)>.001) schedule();
    }
    function schedule() {
      if (inView && !raf) raf = requestAnimationFrame(paint);
    }
    function point(e: PointerEvent) {
      if (still || !scene || e.pointerType !== "mouse") return;
      aim = (e.clientX / innerWidth - .5)*.21;
      offset = (e.clientY / innerHeight - .5)*.05;
      schedule();
    }
    function reset() { aim=0; offset=0; lastPose=-1; schedule(); }
    function syncHash() {
      const i = stops.findIndex(id => "#"+id === location.hash);
      if (still && (i>=0 || location.hash === "#system")) updateActive(Math.max(i,0));
      schedule();
    }
    const onLoss = (event:Event) => { event.preventDefault(); setReady(false); };
    const onRestore = () => { if (scene) { lastPose = -1; setReady(true); schedule(); } };
    const load = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (!inView) return;
      measure();
      if (requested) return;
      requested = true;
      void import("./model").then(({createScene}) => {
        if (disposed) return;
        scene = createScene(surface);
        scene.resize(surface.clientWidth,surface.clientHeight);
        scene.draw(pose(activeRef.current),0,0);
        setReady(true);
        schedule();
      }).catch(error => { if (!disposed) { console.warn("RC-01 photo fallback",error); setReady(false); } });
    },{rootMargin:"320px 0px"});
    const resize = new ResizeObserver(measure);
    load.observe(root);
    resize.observe(root);
    resize.observe(document.body);
    surface.addEventListener("webglcontextlost",onLoss);
    surface.addEventListener("webglcontextrestored",onRestore);
    root.addEventListener("pointermove",point,{passive:true});
    root.addEventListener("pointerleave",reset);
    window.addEventListener("hashchange",syncHash);
    window.addEventListener("scroll",schedule,{passive:true});
    root.addEventListener("wgselect",schedule);
    measure();
    syncHash();
    return () => {
      disposed = true;
      load.disconnect(); resize.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll",schedule);
      window.removeEventListener("hashchange",syncHash);
      root.removeEventListener("pointermove",point);
      root.removeEventListener("pointerleave",reset);
      root.removeEventListener("wgselect",schedule);
      surface.removeEventListener("webglcontextlost",onLoss);
      surface.removeEventListener("webglcontextrestored",onRestore);
      scene?.dispose();
    };
  },[still]);

  function go(index:number) {
    const marker = document.getElementById(stops[index]);
    if (still) {
      updateActive(index);
      section.current?.dispatchEvent(new Event("wgselect"));
    } else {
      marker?.scrollIntoView({behavior:"smooth",block:"start"});
    }
    if (stops.some(id => "#"+id === location.hash)) history.replaceState(history.state,"","#"+stops[index]);
  }
  return <section className="wg-show" ref={section} id="system" aria-label={t("Устройство RC-01","RC-01 құрылымы","Inside RC-01")}>
    {stops.map((id,i) => <span key={id} className="wg-stop" id={id} style={{top:still ? 0 : "calc(var(--step) * "+i+")"}} aria-hidden="true"/>)}
    <div className="wg-viewport">
      <canvas ref={canvas} className="wg-craft" data-available={ready} aria-hidden="true"/>
      {!ready && <img className="wg-backup" src={photo.path} loading="lazy" alt={photo.alt}/>}
      <div className="wg-show-title">
        <div className="wg-model-name"><i aria-hidden="true"/>{ready ? t("3D-схема RC-01","RC-01 3D сызбасы","RC-01 3D model") : "RiverCleaner RC-01"}</div>
        <h2>{part.title}</h2>
      </div>
      <div className="wg-caption" aria-live="polite">
        <p>{part.body}</p>
        <button type="button" onClick={() => showPhoto(part.photo)}><Camera size={18}/>{t("Фото прототипа","Прототип суреті","Prototype photo")}</button>
      </div>
      <div className="wg-transport">
        <button type="button" className="wg-round" disabled={!active} onClick={()=>go(active-1)} aria-label={t("Назад","Артқа","Previous")}><ChevronLeft/></button>
        <div className="wg-stops">
          {parts.map(({label},i)=><button type="button" key={stops[i]} aria-pressed={active===i} onClick={()=>go(i)}>{label}</button>)}
        </div>
        <button type="button" className="wg-round" onClick={()=>go((active+1)%parts.length)}
          aria-label={active===5 ? t("Посмотреть ещё раз","Қайталау","Replay") : t("Далее","Келесі","Next")}>
          {active===5 ? <RotateCcw size={18}/> : <ChevronRight/>}
        </button>
      </div>
    </div>
  </section>;
}
