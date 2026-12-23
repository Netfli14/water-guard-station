"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Box, ChevronDown, MapPin, Pause, Play, Plus, UserRound, ShieldCheck, Users, ChevronRight } from "lucide-react";
import { AppLink as Link } from "@/components/app-link";
import { RunStatus } from "@/components/run-status";
import type { Language } from "@/lib/riverpulse-i18n";
import { copy, usePortal } from "@/components/portal";
import { Anatomy } from "./exhibit/anatomy";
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
    if (still) { el.parentElement?.style.removeProperty("--exit"); return; }
    let raf = 0;
    const draw = () => {
      raf = 0;
      const box = el.getBoundingClientRect();
      el.parentElement?.style.setProperty("--exit", Math.min(1,Math.max(0,-box.top/box.height)).toFixed(4));
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(draw); };
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { schedule(); window.addEventListener("scroll",schedule,{passive:true}); }
      else { schedule(); window.removeEventListener("scroll",schedule); }
    });
    draw();
    observer.observe(el);
    return () => { observer.disconnect(); window.removeEventListener("scroll",schedule); cancelAnimationFrame(raf); };
  }, [still]);

  const roles = [
    ["user",UserRound,t("Житель","Тұрғын","Resident"),t("Проверить состояние воды и сообщить о загрязнении.","Су жағдайын тексеріп, ластану туралы хабарлау.","Check water conditions and report pollution.")],
    ["admin",ShieldCheck,t("Администратор","Әкімші","Administrator"),t("Подключить RC-01 и разобрать обращения. Вход по коду.","RC-01 роботын қосып, өтініштерді қарау. Кодпен кіру.","Connect RC-01 and review reports with an access code.")],
    ["jury",Users,t("Жюри","Қазылар алқасы","Jury"),t("Открыть карту, презентацию и постер без регистрации.","Картаны, таныстырылым мен постерді тіркелусіз ашу.","See the map, slides and poster without registering.")],
  ] as const;
  return <main className="wg-exhibit" id="start" data-still={still}>
    <section className="wg-cover" ref={hero} aria-labelledby="wg-title">
      <div className="wg-plate">
        <img className="wg-river" src="/assets/rc-river.webp" alt={t("Визуализация RC-01 на воде","Судағы RC-01 көрнекі бейнесі","Visualisation of RC-01 on the water")} width={1672} height={941} fetchPriority="high" />
        <div className="wg-glints" aria-hidden="true"/>
        <a className="wg-pin optical" href="#optics" aria-label={t("Камера RC-01","RC-01 камерасы","RC-01 camera")}>
          <Plus/><span>{t("Камера","Камера","Camera")}</span>
        </a>
        <a className="wg-pin probes" href="#sensors" aria-label={t("Датчики RC-01","RC-01 датчиктері","RC-01 sensors")}>
          <Plus/><span>{t("Датчики","Датчиктер","Sensors")}</span>
        </a>
      </div>
      <div className="wg-intro">
        <div className="wg-model-name"><i aria-hidden="true"/>RiverCleaner RC-01</div>
        <h1 id="wg-title" aria-label="Water Guard Station"><span>Water</span> <span>Guard</span></h1>
        <p>{t("Робот собирает плавающий мусор и передаёт данные о качестве воды в реке.",
          "Робот өзен бетіндегі қоқысты жинап, судың сапасы туралы дерек жібереді.",
          "A river robot that collects floating litter and sends water quality readings to shore.")}</p>
        <div className="wg-actions">
          <a className="wg-action" href="#system"><Box size={19} strokeWidth={1.6}/>{t("Изучить робота","Роботты көру","Explore RC-01")}</a>
          <Link className="wg-quiet" href={session ? target : "/register?role=jury"}>
            {session ? t("На платформу","Платформаға","Open platform") : t("Вход для жюри","Қазыларға","Jury access")}
          </Link>
        </div>
      </div>
      <div className="wg-rail">
        <div className="wg-location"><MapPin size={17} strokeWidth={1.7}/>{t("Ишим, Астана","Есіл, Астана","Ishim River, Astana")}</div>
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
    <Anatomy language={language} still={still} showPhoto={id=>{setPhoto(id);dialog.current?.showModal();}} />
    <Photos language={language} index={photo} onSelect={setPhoto} dialog={dialog}/>
    <section id="field" className="wg-field">
      <img loading="lazy" src="/assets/ishim-field-test.jpg" alt={t("Ишим в Астане","Астанадағы Есіл","Ishim River in Astana")}/>
      <div>
        <h2>{t("На Ишиме","Есілде","On the Ishim")}</h2>
        <p>{t("Мы испытали прототип на реке в Астане. На карте можно рассмотреть участок реки и увидеть, где скапливается плавающий мусор.",
        "Біз прототипті Астанадағы Есіл өзенінде сынадық. Картадан өзеннің осы бөлігін және қоқыс жиналатын жерлерді көруге болады.",
        "We tested the prototype on the Ishim in Astana. Explore this stretch of the river on the map and see where floating litter collects.")}</p>
        <Link className="wg-action" href={session ? "/map" : "/register?role=jury"}>{session ? t("Открыть карту","Картаны ашу","Open map") : t("Карта для гостей","Қонақтарға арналған карта","Guest map access")}</Link>
      </div>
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
