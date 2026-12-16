"use client";

import { type ReactNode } from "react";
import { ArrowRight, ArrowUpRight, RadioTower, ShieldCheck, UserRound, Users } from "lucide-react";
import { AppLink as Link } from "@/components/app-link";
import { RunStatus } from "@/components/run-status";
import { PrototypeScene } from "@/components/river-motion";
import { MotionBlock, MotionHeading, RiverPassage, SystemStory } from "@/components/waterguard-story";
import type { Language } from "@/lib/riverpulse-i18n";
import { copy, usePortal } from "@/components/portal";

export function WaterGuardLanding({ language, footer }: { language: Language; footer: ReactNode }) {
  const { session } = usePortal();
  const destination = session
    ? session.role === "admin" ? "/operator" : session.role === "jury" ? "/map" : "/dashboard"
    : "/register";

  return (
    <main className="wg-landing">
      <section className="wg-hero shell" aria-labelledby="wg-title">
        <div className="wg-hero-main">
          <div className="wg-hero-footnote"><RadioTower size={18} aria-hidden="true" /><span>{copy(language,
            "Астана · река Ишим", "Астана · Есіл өзені", "Astana · Ishim River")}</span></div>
          <h1 id="wg-title"><span className="wg-title-line"><span>Water Guard</span></span><span className="wg-title-line wg-hero-title-accent"><span>Station<span className="wg-title-period">.</span></span></span></h1>
          <p className="wg-hero-summary">{copy(language,
            "Робот RC-01 собирает мусор с поверхности реки. Датчики передают показатели качества воды.",
            "RC-01 роботы өзен бетіндегі қоқысты жинайды. Датчиктер су сапасының көрсеткіштерін жібереді.",
            "RC-01 collects floating litter from the river. Its sensors send water quality readings to the station.")}</p>
          <RunStatus language={language} compact />
          <div className="rp-actions">
            <Link className="rp-button primary wg-start" href={destination}>
              {copy(language, session ? "Открыть платформу" : "Присоединиться", session ? "Платформаны ашу" : "Қосылу", session ? "Open platform" : "Get started")}
              <ArrowUpRight size={20} aria-hidden="true" />
            </Link>
            <Link className="rp-text-link" href="/register?role=jury">
              {copy(language, "Я из жюри", "Мен қазылар алқасынанмын", "I'm a jury guest")}<ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <PrototypeScene language={language} />
      </section>

      <RiverPassage language={language} />
      <section className="wg-mission wg-motion-mission" id="system" aria-labelledby="wg-system-title">
        <div className="shell">
          <MotionHeading id="wg-system-title">{copy(language, "Как работает\nWater Guard", "Water Guard қалай\nжұмыс істейді", "How Water Guard\nworks")}</MotionHeading>
          <SystemStory language={language} />
        </div>
      </section>

      <section className="wg-join shell" id="join" aria-labelledby="wg-join-title">
        <div className="wg-join-intro">
          <MotionHeading id="wg-join-title">{copy(language, "Одна река.\nРазные возможности.", "Бір өзен.\nӘртүрлі мүмкіндіктер.", "One river.\nDifferent ways to help.")}</MotionHeading>
          <p>{copy(language, "Заметить. Собрать. Сохранить.", "Байқау. Жинау. Сақтау.", "Detect. Collect. Protect.")}</p>
        </div>
        <div className="wg-role-list">
          {(["user", "admin", "jury"] as const).map((role, i) => {
            const Icon = [UserRound, ShieldCheck, Users][i];
            return (
              <MotionBlock key={role} delay={i * .07}><Link href={`/register?role=${role}`} className="wg-role-row">
                <span className="wg-role-icon"><Icon size={24} aria-hidden="true" /></span>
                <div>
                  <h3>{role === "user" ? copy(language, "Я пользователь", "Мен пайдаланушымын", "I'm a user") : role === "admin" ? copy(language, "Я администратор", "Мен әкімшімін", "I'm an administrator") : copy(language, "Я из жюри", "Мен қазылар алқасынанмын", "I'm a jury guest")}</h3>
                  <p>{role === "user" ? copy(language, "Данные воды и отправка обращений.", "Су деректері және өтініш жіберу.", "Water readings and pollution reports.") : role === "admin" ? copy(language, "Данные, управление и 30 примеров обращений. Вход по коду.", "Деректер, басқару және 30 өтініш мысалы. Кодпен кіру.", "Data, controls and 30 example reports. Access by code.") : copy(language, "Весь проект, презентация и постер. Без регистрации.", "Толық жоба, таныстырылым және постер. Тіркеусіз.", "The project, presentation and poster. No account required.")}</p>
                </div>
                <ArrowUpRight size={23} aria-hidden="true" />
              </Link></MotionBlock>
            );
          })}
        </div>
      </section>
      {footer}
    </main>
  );
}
