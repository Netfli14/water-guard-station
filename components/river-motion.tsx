"use client";

import {useRef,useState,useSyncExternalStore,type ReactNode,type PointerEvent,type TouchEvent,type KeyboardEvent} from "react";
import {AnimatePresence,motion,useInView,useMotionValue,useScroll,useSpring,useTransform} from "framer-motion";
import {ArrowLeft,ArrowRight,Maximize2,X,Camera,Gauge,MessagesSquare,RotateCcw,Trash2} from "lucide-react";
import type {Language} from "@/lib/riverpulse-i18n";
import {copy} from "@/components/portal";

import { RiverSun } from "@/components/river-sun";
import { useBackgroundPaused } from "@/components/site-backdrop";

export const riverEase = [.2,0,0,1] as const;

const desktopQuery="(min-width: 761px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
function subscribeDesktop(notify:()=>void) {
  const query=window.matchMedia(desktopQuery);
  query.addEventListener("change",notify);
  return ()=>query.removeEventListener("change",notify);
}
const readDesktop=()=>window.matchMedia(desktopQuery).matches;
const serverPreference=()=>false;
export function useDesktopMotion() {
  return useSyncExternalStore(subscribeDesktop,readDesktop,serverPreference);
}

const reducedQuery = "(prefers-reduced-motion: reduce)";
function subscribeReduced(notify: () => void) {
  const media = window.matchMedia(reducedQuery);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}
const readReduced = () => window.matchMedia(reducedQuery).matches;
export function useRiverReducedMotion() {
  return useSyncExternalStore(subscribeReduced, readReduced, serverPreference);
}

const photos = [
  ["rc-01", "RiverCleaner RC-01", "RiverCleaner RC-01", "RiverCleaner RC-01"],
  ["bow", "Вид спереди", "Алдыңғы көрініс", "Front view"],
  ["sensors", "Бортовые датчики", "Борттағы датчиктер", "Onboard sensors"],
  ["deck", "Камера и корпус", "Камера мен корпус", "Camera and hull"],
  ["camera", "Дальномер", "Қашықтық датчигі", "Range sensor"],
  ["float", "Поплавок RC-01", "RC-01 қалтқысы", "RC-01 float"],
  ["module", "Корпус станции", "Станция қорабы", "Station housing"],
  ["station", "Станция изнутри", "Станцияның ішкі көрінісі", "Inside the station"],
  ["controller", "Плата управления", "Басқару тақтасы", "Control board"],
] as const;

const number = (value: number) => String(value).padStart(2,"0");

export function PrototypeScene({language}:{language:Language}) {
  const reduced = useRiverReducedMotion();
  const paused = useBackgroundPaused();
  const stage = useRef<HTMLDivElement>(null);
  const visible = useInView(stage);
  const desktop = useDesktopMotion() && !paused && visible;
  const dialog = useRef<HTMLDialogElement>(null);
  const touch = useRef<[number,number] | null>(null);
  const [index,setIndex] = useState(0);
  const [replay,setReplay] = useState(0);
  const [photo,ru,kz,en] = photos[index];
  const caption = copy(language,ru,kz,en);
  const label = copy(language,"Фотографии оборудования","Жабдық фотосуреттері","Equipment photos");
  const expand = copy(language,"Увеличить фото","Фотоны үлкейту","Enlarge photo");
  const close = copy(language,"Закрыть фото","Фотоны жабу","Close photo");
  const cutout = ["rc-01","bow","deck"].includes(photo);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const offsetX = useSpring(x,{stiffness:135,damping:23});
  const offsetY = useSpring(y,{stiffness:135,damping:23});
  function move(event: PointerEvent<HTMLDivElement>){
    if (!desktop || event.pointerType!=="mouse")return;
    const frame=event.currentTarget.getBoundingClientRect();
    x.set(((event.clientX-frame.left)/frame.width-.5)*22);
    y.set(((event.clientY-frame.top)/frame.height-.5)*16);
  }
  function reset(){ x.set(0); y.set(0); }
  function change(direction:number){
    setIndex(previous=>(previous+direction+photos.length)%photos.length);
  }
  function keys(event: KeyboardEvent<HTMLElement>){
    if (event.key==="ArrowLeft"||event.key==="ArrowRight"){
      event.preventDefault();
      change(event.key==="ArrowLeft"?-1:1);
    }
  }
  const swipe = {
    onTouchStart(event:TouchEvent) {
      const point=event.touches[0];
      touch.current=event.touches.length===1?[point.clientX,point.clientY]:null;
    },
    onTouchEnd(event:TouchEvent){
      const start=touch.current;
      touch.current=null;
      if(!start)return;
      const point=event.changedTouches[0];
      const dx=point.clientX-start[0];
      if(Math.abs(dx)>45 && Math.abs(dx)>1.5*Math.abs(point.clientY-start[1])) change(dx>0?-1:1);
    },
    onTouchCancel(){touch.current=null},
  };
  const controls = <div className="wg-frame-controls">
    <button type="button" aria-label={copy(language,"Предыдущее фото","Алдыңғы фото","Previous photo")} onClick={()=>change(-1)}><ArrowLeft size={20}/></button>
    <button type="button" aria-label={copy(language,"Следующее фото","Келесі фото","Next photo")} onClick={()=>change(1)}><ArrowRight size={20}/></button>
  </div>;
  const info = <div className="wg-frame-info" aria-live="polite" aria-atomic="true">
    <span>{number(index+1)} <span>/ {number(photos.length)}</span></span>
    <b key={photo}>{caption}</b>
  </div>;
  const frame = <AnimatePresence initial={false}>
    <motion.img key={photo} src={`/assets/field/${photo}.webp`} alt={caption}
      fetchPriority={index===0?"high":"auto"} draggable={false}
      initial={reduced?false:{opacity:0,y:12}} animate={{opacity:1,y:0}}
      exit={{opacity:0,y:reduced?0:-8,transition:{duration:reduced?0:.16}}}
      transition={{duration:reduced?0:.38,ease:riverEase}} data-cutout={cutout} />
  </AnimatePresence>;

  return <figure className="wg-gallery" aria-label={label} onKeyDown={keys}>
    <div className="wg-stage" ref={stage} data-still={paused || !visible || reduced} data-cutout={cutout} onPointerMove={move} onPointerLeave={reset} onPointerCancel={reset} {...swipe}>
      <motion.svg className="wg-isolines" aria-hidden="true" viewBox="0 0 700 550" preserveAspectRatio="xMidYMid slice"
        style={{x:desktop?offsetX:0,y:desktop?offsetY:0}}>
        <g key={replay}>
          {Array.from({length:18},(_,i)=><path key={i} d={`M${-105+i*17} 600 C ${32+i*19} 307 ${-110+i*21} ${198+i*9} ${251+i*12} ${160+i*11} S ${420+i*20} ${48+i*8} ${622+i*19} -82`} />)}
          {[2,7,12,16].map(i=><path className="wg-trace" key={i} pathLength={1} d={`M${-105+i*17} 600 C ${32+i*19} 307 ${-110+i*21} ${198+i*9} ${251+i*12} ${160+i*11} S ${420+i*20} ${48+i*8} ${622+i*19} -82`} />)}
        </g>
      </motion.svg>
      <RiverSun key={replay}/>
      <button className="wg-enlarge" type="button" onClick={()=>dialog.current?.showModal()} aria-label={expand+" · "+caption}>
        <span className="wg-frame" key={replay}><span className="wg-hull">{frame}</span></span>
        <Maximize2 aria-hidden="true" size={18} />
      </button>
      {!reduced && <button type="button" className="wg-replay" onClick={()=>{reset();setReplay(v=>v+1)}}
        aria-label={copy(language,"Повторить анимацию робота","Робот анимациясын қайталау","Replay the robot animation")}><RotateCcw size={17} /></button>}
    </div>
    <figcaption>
      <div className="wg-photo-progress" aria-hidden="true"><span style={{transform:`translateX(${100*index}%)`,width:`${100/photos.length}%`}} /></div>
      {info}{controls}
    </figcaption>
    <dialog ref={dialog} className="wg-lightbox" aria-label={label}>
      <button className="wg-close" type="button" aria-label={close} onClick={()=>dialog.current?.close()}><X size={22}/></button>
      <div className="wg-zoomed" {...swipe}>{frame}</div>
      <div className="wg-zoom-rail">{info}{controls}</div>
    </dialog>
  </figure>;
}

export function FieldPhotos({language}:{language:Language}) {
  const ref=useRef<HTMLDivElement>(null);
  const desktop=useDesktopMotion();
  const {scrollYProgress}=useScroll({target:ref,offset:["start end","end start"]});
  const riverY=useTransform(scrollYProgress,[0,1],[14,-14]);
  const stationY=useTransform(scrollYProgress,[0,1],[28,-28]);
  return <div ref={ref} className="wg-field-images">
    <motion.figure className="wg-river-photo" style={{y:desktop?riverY:0,rotate:-4}}>
      <img src="/assets/ishim-field-test.jpg" width={520} height={368} loading="lazy" alt={copy(language,"Река Ишим в Астане","Астанадағы Есіл өзені","The Ishim River in Astana")}/>
      <figcaption>{copy(language,"Ишим · Астана","Есіл · Астана","Ishim · Astana")}</figcaption>
    </motion.figure>
    <motion.figure className="wg-station-photo" style={{y:desktop?stationY:0,rotate:5}}>
      <img src="/assets/field/station.webp" width={720} height={919} loading="lazy" alt={copy(language,"Прототип станции Water Guard с ESP32","ESP32 бар Water Guard станциясының прототипі","The Water Guard station prototype with its ESP32")}/>
      <figcaption>{copy(language,"Станция Water Guard","Water Guard станциясы","Water Guard station")}</figcaption>
    </motion.figure>
  </div>;
}

export function SystemFlow({language}:{language:Language}) {
  const [active,setActive]=useState(0);
  const reduce=useRiverReducedMotion();
  const buttons=useRef<(HTMLButtonElement|null)[]>([]);
  const icons=[Camera,Gauge,Trash2,MessagesSquare];
  const labels=[copy(language,"Наблюдение","Бақылау","Observe"),copy(language,"Измерение","Өлшеу","Measure"),copy(language,"Сбор мусора","Қоқыс жинау","Collect"),copy(language,"Действие","Әрекет","Act")];
  const details=[
    copy(language,"Камера помогает заметить плавающий мусор.","Камера қалқымалы қоқысты байқауға көмектеседі.","The camera helps spot floating litter."),
    copy(language,"Датчики передают измерения.","Датчиктер өлшемдерді жібереді.","Sensors report measurements."),
    copy(language,"Робот собирает отходы.","Робот қалдықтарды жинайды.","The robot collects waste."),
    copy(language,"Платформа объединяет наблюдения и обращения жителей.","Платформа бақылаулар мен тұрғындардың өтініштерін біріктіреді.","The platform brings observations and community reports together."),
  ];
  function navigate(event:KeyboardEvent<HTMLButtonElement>,index:number) {
    let next=index;
    if(event.key==="ArrowRight")next=(index+1)%4;
    else if(event.key==="ArrowLeft")next=(index+3)%4;
    else if(event.key==="Home")next=0;
    else if(event.key==="End")next=3;
    else return;
    event.preventDefault();setActive(next);buttons.current[next]?.focus();
  }
  return <div className="wg-flow">
    <div className="wg-process" role="tablist" aria-label={copy(language,"Как работает Water Guard","Water Guard қалай жұмыс істейді","How Water Guard works")}>
      <div className="wg-process-track" aria-hidden="true"><motion.span initial={false} animate={{scaleX:active/3}} transition={{duration:reduce?0:.42,ease:riverEase}}/></div>
      {labels.map((label,i)=>{
        const Icon=icons[i];
        return <button key={i} ref={node=>{buttons.current[i]=node}} id={`wg-process-tab-${i}`} type="button" role="tab" aria-selected={active===i} aria-controls="wg-process-panel" tabIndex={active===i?0:-1} onClick={()=>setActive(i)} onKeyDown={event=>navigate(event,i)}>
          <span className="wg-process-icon"><Icon size={21} aria-hidden="true"/></span><span>{label}</span>
        </button>;
      })}
    </div>
    <div className="wg-flow-detail" role="tabpanel" id="wg-process-panel" aria-labelledby={`wg-process-tab-${active}`} aria-live="polite" tabIndex={0}>
      <motion.p key={`${active}-${language}`} initial={reduce?false:{opacity:.4,y:6}} animate={{opacity:1,y:0}} transition={{duration:reduce?0:.26,ease:riverEase}}>{details[active]}</motion.p>
    </div>
  </div>;
}

// Motion patterns adapted from AThevon/genjutsu: motion-principles and framer-motion.
export function Reveal({children,className="",delay=0}:{children:ReactNode;className?:string;delay?:number}) {
  const reduce=useRiverReducedMotion();
  return <motion.div className={className} initial={reduce?false:{opacity:0,y:22}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.12}} transition={{duration:reduce?0:.48,delay:reduce?0:delay,ease:[.2,0,0,1]}}>{children}</motion.div>;
}

export function RiverScene({label,replayLabel}:{label:string;replayLabel:string}) {
  const reduce=useRiverReducedMotion();
  const ref=useRef<HTMLDivElement>(null);
  const [iteration,setIteration]=useState(0);
  const {scrollYProgress}=useScroll({target:ref,offset:["start start","end start"]});
  const y=useTransform(scrollYProgress,[0,1],[0,48]);
  const river="M -74 643 C 151 622 41 455 220 426 C 421 393 121 268 322 206 C 497 152 422 37 675 -42";
  return <div ref={ref} className="rp-river-art">
    <motion.svg viewBox="0 0 620 640" aria-hidden="true" className="rp-river-landscape" style={{y:reduce?0:y}}>
      <rect width="620" height="640" fill="var(--sand)"/>
      <g fill="none" stroke="var(--forest)" strokeWidth=".8" opacity=".23">
        {Array.from({length:11},(_,i)=><path key={"a"+i} d={`M ${-180+i*15} -70 C ${-80+i*23} ${130+i*9},${190+i*8} ${-45+i*16},${110+i*12} ${125+i*16} S ${-100+i*18} ${200+i*12},${-60+i*12} ${315+i*9}`}/>)}
        {Array.from({length:10},(_,i)=><path key={"b"+i} d={`M ${640+i*17} ${259+i*9} C ${353+i*15} ${153+i*12},${317+i*11} ${505+i*9},${443+i*15} ${520+i*13} S ${523+i*17} ${609+i*9},${352+i*15} 730`}/>)}
      </g>
      <path d={river} fill="none" stroke="var(--milk)" strokeWidth="154"/>
      <path d={river} fill="none" stroke="var(--teal)" strokeWidth="133"/>
      <path d={river} fill="none" stroke="var(--milk)" strokeWidth="124" opacity=".1"/>
      <g key={iteration} fill="none" stroke="var(--milk)" strokeLinecap="round">
        {[-37,-18,0,18,37].map((offset,i)=><motion.path key={offset} d={river} transform={`translate(${offset} ${offset*.4})`} strokeWidth={i===2?1.8:.8} opacity={i===2?.8:.4} initial={reduce?false:{pathLength:0}} animate={{pathLength:1}} transition={{duration:reduce?0:2.2,delay:reduce?0:i*.1,ease:"easeInOut"}}/>)}
      </g>
      <g transform="translate(258 342)">
        <circle r="49" fill="var(--milk)" opacity=".25"/>
        <circle r="34" fill="var(--milk)"/>
        <path d="M-17 -7c8-11 14 11 22 0s14 11 22 0M-17 4c8-11 14 11 22 0s14 11 22 0" fill="none" stroke="var(--teal)" strokeWidth="3" transform="translate(-5 0)"/>
      </g>
    </motion.svg>
    <div className="rp-art-heading"><span>WATER GUARD</span><span>{label}</span></div>
    <div className="rp-art-footer"><span>WATER. LIFE. CONNECTION.</span><button type="button" className="rp-art-replay" aria-label={replayLabel} onClick={()=>setIteration(i=>i+1)}><RotateCcw size={17}/></button></div>
  </div>;
}
