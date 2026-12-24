"use client";

import { useEffect, useRef, useState } from "react";
import { Wordmark } from "./opening";
import { Check, ChevronDown, Menu, Moon, Sun, X } from "lucide-react";
import { AppLink as Link } from "@/components/app-link";
import { copy, LogoutButton, usePortal } from "@/components/portal";
import type { Language } from "@/lib/riverpulse-i18n";

type Props = {
  language: Language;
  setLanguage: (value: Language) => void;
  theme: string;
  setTheme: (value: string) => void;
  account: string;
  links: string[][];
};

export function ExhibitHeader({ language, setLanguage, theme, setTheme, account, links }: Props) {
  const { session } = usePortal();
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const langToggle = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState<"menu" | "lang" | null>(null);
  const t = (ru: string, kz: string, en: string) => copy(language, ru, kz, en);
  const items = [
    ["system", t("Устройство", "Құрылымы", "Inside RC-01")],
    ["gallery", t("Галерея", "Галерея", "Gallery")],
    ["field", t("Сарыколь", "Сарыкөл", "Sarykol")],
    ["join", t("Участие", "Қатысу", "Take part")],
  ];
  useEffect(() => {
    const bar = header.current!;
    const sections = ["system", "gallery", "field", "join"].map(id => document.getElementById(id));
    function update() {
      bar.toggleAttribute("data-scrolled", scrollY > 24);
      let active = "";
      for (const section of sections) {
        if (section && section.getBoundingClientRect().top < innerHeight * .45) active = section.id;
      }
      for (const link of bar.querySelectorAll<HTMLAnchorElement>("[data-part]")) {
        if (link.dataset.part === active) link.setAttribute("aria-current","location");
        else link.removeAttribute("aria-current");
      }
    }
    update();
    window.addEventListener("scroll",update,{passive:true});
    window.addEventListener("resize",update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  useEffect(() => {
    if (!open) return;
    function outside(event: Event) {
      if (!header.current?.contains(event.target as Node)) setOpen(null);
    }
    document.addEventListener("pointerdown",outside);
    document.addEventListener("focusin",outside);
    return () => {
      document.removeEventListener("pointerdown",outside);
      document.removeEventListener("focusin",outside);
    };
  }, [open]);
  const close = () => setOpen(null);
  const navigation = items.map(([id, label]) =>
    <a href={"#"+id} key={id} data-part={id} onClick={close}>{label}</a>);
  const entry = session ? t("Мой кабинет","Кабинетім","Workspace") : t("Войти","Кіру","Sign in");
  const themeLabel = t("Сменить тему","Тақырыпты өзгерту","Toggle theme");
  return <header className="wg-bar" ref={header} data-open={open !== null}
    onKeyDown={e => {
      if (e.key === "Escape" && open) {
        (open === "lang" ? langToggle : toggle).current?.focus();
        close();
      }
    }}>
    <a href="#start" className="wg-brand" aria-label="Water Guard" onClick={close}>
      <Wordmark />
    </a>
    <nav className="wg-top-links" aria-label={t("Разделы проекта","Жоба бөлімдері","Project sections")}>{navigation}</nav>
    <div className="wg-head-options">
      <div className="wg-locales">
        <button type="button" className="wg-language" aria-label={t("Язык интерфейса","Интерфейс тілі","Language")}
          aria-expanded={open === "lang"} aria-controls="wg-languages" ref={langToggle}
          onClick={() => setOpen(open === "lang" ? null : "lang")}>{language}<ChevronDown size={15}/></button>
        <div className="wg-popover" id="wg-languages" hidden={open !== "lang"}>
          {(["RU","KZ","EN"] as const).map((v, i) => <button key={v} type="button" lang={["ru","kk","en"][i]}
            aria-pressed={language === v} onClick={() => { setLanguage(v); close(); langToggle.current?.focus(); }}>
            {["Русский","Қазақша","English"][i]}{language === v && <Check size={16}/>}
          </button>)}
          <button type="button" className="wg-theme" onClick={() => setTheme(theme==="dark"?"light":"dark")}>
            {themeLabel}{theme === "dark" ? <Sun size={16}/> : <Moon size={16}/>}
          </button>
        </div>
      </div>
      <Link href={session ? account : "/login"} className="wg-head-link" onClick={close}>{entry}</Link>
      <button className="wg-menu" type="button" data-account={!!session} aria-expanded={open === "menu"} ref={toggle}
        aria-label={t("Меню","Мәзір","Menu")} aria-controls="wg-menu-list" onClick={() => setOpen(open === "menu" ? null : "menu")}>
        {open === "menu" ? <X size={22}/> : <Menu size={22}/>}
      </button>
    </div>
    <nav id="wg-menu-list" className="wg-drawer" hidden={open !== "menu"} aria-label={t("Меню","Мәзір","Menu")}>
      {navigation}
      <Link className="wg-mobile-entry" href={session ? account : "/login"} onClick={close}>{entry}</Link>
      {links.map(([name,href]) => <Link key={href} href={href} onClick={close}>{name}</Link>)}
      {session ? <LogoutButton language={language}/> :
        <Link href="/register" onClick={close}>{t("Регистрация","Тіркелу","Register")}</Link>}
    </nav>
  </header>;
}
