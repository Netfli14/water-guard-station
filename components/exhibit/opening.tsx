"use client";

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { copy } from "@/components/portal";
import type { Language } from "@/lib/riverpulse-i18n";

// Custom line lettering. The same SVG stays mounted as it travels to the masthead.
const strokes = [
  "M4 5 18 61 33 14 48 61 62 5",
  "M75 61 98 5 121 61 M87 42H109",
  "M130 7H176 M153 7V61",
  "M231 7H197V59H231 M197 32H224",
  "M254 61V7H273C299 7 299 37 273 37H255 M273 37L294 61",
  "M382 15C367 -3 335 5 335 33S370 69 383 51V34H363",
  "M407 5V39C407 68 449 68 449 39V5",
  "M468 61 491 5 514 61 M480 42H502",
  "M535 61V7H554C580 7 580 37 554 37H536 M554 37L575 61",
  "M599 59V7H613C650 7 650 59 613 59Z"
];

export function Wordmark() {
  return <svg viewBox="0 0 648 66" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="6.3" strokeLinejoin="bevel">
    {strokes.map((d,i)=><path d={d} key={i} pathLength="1" style={{animationDelay:i*65+"ms"}} />)}
  </svg>;
}

type Phase = "loading" | "opening" | "ready" | "skip";
export function Opening({language, still, access}: {language:Language; still:boolean; access:ReactNode}) {
  const [phase,setPhase]=useState<Phase>("loading");
  const el=useRef<HTMLElement>(null);
  const counter=useRef<HTMLSpanElement>(null);
  const flight=useRef(0);
  const t=(ru:string,kz:string,en:string)=>copy(language,ru,kz,en);
  useEffect(()=>{
    const section=el.current!;
    const count=counter.current!;
    if(still || location.hash || scrollY>5 || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase("skip"); return;
    }
    let active=true, raf=0, timer=0, target=0, displayed=0;
    let previous=performance.now();
    function bypass(){if(active){active=false;setPhase("skip")}}
    const move=()=>{if(scrollY>8)bypass()};
    const key=(e:KeyboardEvent)=>{if(e.key==="Escape"||e.key==="Tab")bypass()};
    // Each asset releases its share of the meter upon resolution or fallback.
    const assets: [Promise<unknown>,number][]=[
      [document.fonts.load('300 48px "WG Inter"'),10],
      [import("./model"),40],
    ];
    const images=section.parentElement!.querySelectorAll<HTMLImageElement>(".wg-water,.wg-river");
    for (const img of images) assets.push([img.decode(),25]);
    const total=assets.reduce((sum,[,weight])=>sum+weight,0);
    for(const [promise,weight] of assets){
      const done=()=>{target+=weight};
      void promise.then(done,done);
    }
    function tick(now:number) {
      if(!active)return;
      displayed=Math.min(target,displayed+Math.max(0,now-previous)/16);
      previous=now;
      count.textContent=Math.floor(displayed*100/total)+"%";
      if(displayed<total) {raf=requestAnimationFrame(tick);return}
      clearTimeout(safety);
      timer=window.setTimeout(()=>{
        if(!active)return;
        setPhase("opening");
        timer=window.setTimeout(()=>{if(active){active=false;setPhase("ready")}},1180);
      },160);
    }
    raf=requestAnimationFrame(tick);
    const safety=window.setTimeout(bypass,8000);
    window.addEventListener("scroll",move,{passive:true});
    window.addEventListener("keydown",key);
    section.addEventListener("wgskip",bypass);
    return ()=>{
      active=false;
      clearTimeout(safety);clearTimeout(timer);cancelAnimationFrame(raf);
      window.removeEventListener("scroll",move);
      window.removeEventListener("keydown",key);
      section.removeEventListener("wgskip",bypass);
    };
  },[still]);
  useEffect(()=>{
    const cancel=()=>cancelAnimationFrame(flight.current);
    const events=["wheel","touchstart","keydown","pointerdown","hashchange"];
    for(const event of events)window.addEventListener(event,cancel,{passive:true});
    return ()=>{cancel();for(const event of events)window.removeEventListener(event,cancel)};
  },[still]);

  function enter(e:MouseEvent<HTMLAnchorElement>){
    if(still||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;
    const robot=document.getElementById("robot");
    if(!robot)return;
    e.preventDefault();
    const start=scrollY, travel=robot.getBoundingClientRect().top, time=performance.now();
    const frame=(now:number)=>{
      const p=Math.max(0, Math.min(1,(now-time)/2300));
      window.scrollTo({top:start+travel*(1-Math.cos(Math.PI*p))*.5,behavior:"instant"});
      if(p<1)flight.current=requestAnimationFrame(frame);
      else {
        if(location.hash!=="#robot")history.pushState(null,"","#robot");
        robot.focus({preventScroll:true});
      }
    };
    flight.current=requestAnimationFrame(frame);
  }
  const title=[t("На страже","Таза су","Protecting"),t("чистой воды","күзетінде","our rivers")];
  return <section className="wg-opening" data-phase={phase} ref={el} aria-labelledby="wg-opening-title">
    <span className="wg-percent" aria-hidden="true" ref={counter}>0%</span>
    {phase==="loading" && <button type="button" className="wg-skip" onClick={()=>el.current?.dispatchEvent(new Event("wgskip"))}>
      {t("Пропустить","Өткізу","Skip")}
    </button>}
    <div className="wg-front">
      <h1 id="wg-opening-title" aria-label={title.join(" ")}>{title.map((line,row)=>
        <span aria-hidden="true" key={line}>{Array.from(line).map((c,i)=>
          <span key={i} style={{animationDelay:((i*7+row*5)%13)*42+"ms"}}>{c===" "?"\u00a0":c}</span>)}</span>
      )}</h1>
      <p>{t("Робот RC-01 собирает мусор с поверхности реки и измеряет качество воды.",
        "RC-01 роботы өзен бетіндегі қоқысты жинап, судың сапасын өлшейді.",
        "RC-01 collects floating litter and measures water quality as it travels.")}</p>
      <a className="wg-begin" href="#robot" onClick={enter}>{t("Увидеть робота","Роботты көру","Meet the robot")}</a>
      {access}
    </div>
  </section>;
}
