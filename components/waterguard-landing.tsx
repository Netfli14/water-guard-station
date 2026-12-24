"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Box, ChevronDown, MapPin, Pause, Play, Plus, UserRound, ShieldCheck, Users, ChevronRight } from "lucide-react";
import { AppLink as Link } from "@/components/app-link";
import { RunStatus } from "@/components/run-status";
import type { Language } from "@/lib/riverpulse-i18n";
import { copy, usePortal } from "@/components/portal";
import { Anatomy } from "./exhibit/anatomy";
import { Opening } from "./exhibit/opening";
import { Photos } from "./exhibit/photos";

const reduced = "(prefers-reduced-motion: reduce)";
function subscribe(notify: () => void) {
  const mq = matchMedia(reduced);
  mq.addEventListener("change", notify);
  window.addEventListener("storage", notify);
  return () => {
    mq.removeEventListener("change", notify);
    window.removeEventListener("storage", notify);
  };
}
const motionKey = "waterguard-exhibit-paused";
const prefersStill = () => matchMedia(reduced).matches;
const readSetting = () => { try { return localStorage.getItem(motionKey) === "true"; } catch { return false; } };
const server = () => false;

export function WaterGuardLanding({ language, footer }: { language: Language; footer: ReactNode }) {
  const { session } = usePortal();
  const t = (ru: string, kz: string, en: string) => copy(language, ru, kz, en);
  const target = !session ? "/register" : session.role === "admin" ? "/operator" : session.role === "jury" ? "/map" : "/dashboard";
  const hero = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [photo,setPhoto] = useState(0);
  const [local,setLocal] = useState<boolean>();
  const saved = useSyncExternalStore(subscribe,readSetting,server);
  const reduce = useSyncExternalStore(subscribe,prefersStill,server);
  const still = reduce || (local ?? saved);
  const motionLabel = still ? t("Включить анимацию","Анимацияны қосу","Enable motion") : t("Приостановить анимацию","Анимацияны тоқтату","Pause motion");
  useEffect(() => {
    const el = hero.current!;
    const page=el.closest<HTMLElement>(".wg-exhibit")!;
    if (still) { page.style.removeProperty("--exit"); page.style.removeProperty("--approach"); return; }
    let raf = 0;
    const draw = () => {
      raf = 0;
      const box = el.getBoundingClientRect();
      page.style.setProperty("--approach", Math.min(1,Math.max(0,box.top/(el.offsetTop || innerHeight))).toFixed(4));
      page.style.setProperty("--exit", Math.min(1,Math.max(0,-box.top/box.height)).toFixed(4));
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(draw); };
    // A deep link or a history jump can cross the entire cover in one frame.
    draw();
    window.addEventListener("scroll",schedule,{passive:true});
    window.addEventListener("resize",schedule);
    return () => { window.removeEventListener("resize",schedule); window.removeEventListener("scroll",schedule); cancelAnimationFrame(raf); };
  }, [still]);

  const roles = [
    ["user",UserRound,t("Житель","Тұрғын","Resident"),t("Проверить состояние воды и сообщить о загрязнении.","Су жағдайын тексеріп, ластану туралы хабарлау.","Check water conditions and report pollution.")],
    ["admin",ShieldCheck,t("Администратор","Әкімші","Administrator"),t("Подключить RC-01 и разобрать обращения. Вход по коду.","RC-01 роботын қосып, өтініштерді қарау. Кодпен кіру.","Connect RC-01 and review reports with an access code.")],
    ["jury",Users,t("Жюри","Қазылар алқасы","Jury"),t("Открыть карту, презентацию и постер без регистрации.","Картаны, таныстырылым мен постерді тіркелусіз ашу.","See the map, slides and poster without registering.")],
  ] as const;
  return <main className="wg-exhibit" id="start" data-still={still}>
    <div className="wg-sequence">
      <div className="wg-water-frame"><img className="wg-water" src="/assets/wave.webp" width="1672" height="941" alt="" fetchPriority="high"/></div>
      <Opening language={language} still={still} access={<Link className="wg-quiet" href={session ? target : "/register?role=jury"}>
              {session ? t("На платформу","Платформаға","Open platform") : t("Вход для жюри","Қазыларға","Jury access")}
            </Link>}/>
      <section id="robot" tabIndex={-1} className="wg-cover" ref={hero} aria-labelledby="wg-title">
        <div className="wg-plate"><div className="wg-fly">
          <img className="wg-river" src="/assets/field/rc-01.webp" alt={t("Фото прототипа RC-01","RC-01 прототипінің суреті","RC-01 prototype photograph")} width={1065} height={818} fetchPriority="high" />
          <a className="wg-pin optical" href="#optics" aria-label={t("Камера RC-01","RC-01 камерасы","RC-01 camera")}>
            <Plus/><span>{t("Камера","Камера","Camera")}</span>
          </a>
          <a className="wg-pin probes" href="#sensors" aria-label={t("Датчики RC-01","RC-01 датчиктері","RC-01 sensors")}>
            <Plus/><span>{t("Датчики","Датчиктер","Sensors")}</span>
          </a>
        </div></div>
        <div className="wg-intro">
          <h2 id="wg-title"><span>RiverCleaner</span> <span>RC-01</span></h2>
          <p>{t("Два поплавка удерживают корпус на воде. Между ними робот собирает мусор, а датчики у правого борта измеряют параметры воды.",
            "Екі қалтқы корпусты су бетінде ұстайды. Робот олардың арасына қоқыс жинайды, ал бүйіріндегі датчиктер суға батады.",
            "Two floats support the hull. Litter collects between them while the sensors sit in the water alongside.")}</p>
          <div className="wg-actions">
            <a className="wg-action" href="#system"><Box size={19} strokeWidth={1.6}/>{t("Разобрать в 3D","3D бөлшектеу","3D cutaway")}</a>
          </div>
        </div>
        <div className="wg-rail">
          <div className="wg-location"><MapPin size={17} strokeWidth={1.7}/>{t("Сарыколь","Сарыкөл","Sarykol")}</div>
          <a href="#system" className="wg-down" aria-label={t("К устройству робота","Робот құрылымына","Scroll to the robot")}><ChevronDown size={22}/></a>
          <div className="wg-state">
            <RunStatus language={language} compact/>
            {!reduce && <button className="wg-motion" aria-label={motionLabel} title={motionLabel} type="button"
              onClick={() => { setLocal(!still); try { localStorage.setItem(motionKey,String(!still)); } catch {} }}>
              {still ? <Play size={16}/> : <Pause size={16}/>}
            </button>}
          </div>
        </div>
      </section>
    </div>
    <Anatomy language={language} still={still} showPhoto={id=>{setPhoto(id);dialog.current?.showModal();}} />
    <Photos language={language} index={photo} onSelect={setPhoto} dialog={dialog}/>
    <section id="field" className="wg-field">
      <img loading="lazy" src="/assets/sarykol.webp" alt={t("Излучина реки в степи, иллюстрация","Даладағы өзен иіні, иллюстрация","Illustration of a river winding through the steppe")}/>
      <div>
        <a className="wg-coords" href="https://www.google.com/maps/search/?api=1&query=42.535650%2C68.288398" target="_blank" rel="noopener noreferrer"><MapPin size={16}/>42.535650° N &nbsp; 68.288398° E</a>
        <h2>{t("Сарыколь","Сарыкөл","Sarykol")}</h2>
        <p>{t("Здесь, рядом с Сырдарьёй, мы испытали RC-01 на воде. На карте можно рассмотреть русло и места скопления мусора.",
        "Біз RC-01 роботын Сырдария маңындағы Сарыкөлде сынадық. Картадан өзен арнасы мен қоқыс жиналатын жерлерді көруге болады.",
        "We tested RC-01 on the water at Sarykol near the Syr Darya. Explore the river channel and see where litter collects.")}</p>
        <Link className="wg-action" href={session ? "/map" : "/register?role=jury"}>{session ? t("Открыть карту","Картаны ашу","Open map") : t("Карта для гостей","Қонақтарға арналған карта","Guest map access")}</Link>
      </div>
      <small>{t("Иллюстрация","Иллюстрация","Illustration")}</small>
    </section>
    <section className="wg-participate" id="join" aria-labelledby="wg-join-title">
      <div><h2 id="wg-join-title">{t("Участие","Қатысу","Take part")}</h2>
        <Link href={target} className="wg-action">{session ? t("Открыть платформу","Платформаны ашу","Open platform") : t("Присоединиться","Қосылу","Get started")}</Link>
      </div>
      <div>{roles.map(([role,Icon,title,body]) =>
        <Link key={role} href={"/register?role="+role} className="wg-role-link"><Icon strokeWidth={1.5}/>
          <div><h3>{title}</h3><p>{body}</p></div><ChevronRight size={20}/>
        </Link>)}</div>
    </section>
    {footer}
  </main>;
}
