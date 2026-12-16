"use client";

import { Bluetooth, BluetoothSearching, RotateCcw, Unplug } from "lucide-react";
import { useRobot } from "@/components/robot-provider";
import { copy } from "@/components/portal";
import type { Language } from "@/lib/riverpulse-i18n";

export function bluetoothMessage(language: Language, code: string) {
  const messages: Record<string,[string,string,string]> = {
    bluetooth_unsupported:["Web Bluetooth недоступен. Открой сайт в Chrome на Android или компьютере.","Web Bluetooth қолжетімсіз. Сайтты Android немесе компьютерде Chrome арқылы аш.","Web Bluetooth is unavailable. Open the site in Chrome on Android or desktop."],
    https_required:["Для подключения нужен HTTPS.","Қосылу үшін HTTPS қажет.","Use HTTPS to connect."],
    cancelled:["Выбор отменён. Проверь, включён ли RC-01, и повтори поиск.","Таңдау тоқтатылды. RC-01 қосылғанын тексеріп, қайта ізде.","Selection cancelled. Check RC-01 is on and search again."],
    connection_failed:["Проверь питание ESP32 и Bluetooth. Закрой другие подключения к роботу и повтори поиск.","ESP32 қуатын және Bluetooth қосылғанын тексер. Басқа қосылымдарды жауып, қайта ізде.","Check ESP32 power and Bluetooth. Close other connections to the robot and try again."],
    connection_timeout:["Нет ответа от RC-01 за 12 секунд. Подойди ближе и повтори поиск.","RC-01 12 секундта жауап бермеді. Жақындап, қайта ізде.","RC-01 did not respond in 12 seconds. Move closer and try again."],
    permission_denied:["Разреши сайту доступ к Bluetooth и повтори поиск.","Сайтқа Bluetooth рұқсатын беріп, қайта ізде.","Allow Bluetooth access for this site and search again."],
    wrong_service:["Сервис RC-01 не найден. Выбери RiverPulse-RC-01 и проверь прошивку.","RC-01 қызметі табылмады. RiverPulse-RC-01 таңдап, микробағдарламаны тексер.","RC-01 service not found. Select RiverPulse-RC-01 and check the firmware."],
    gatt_unavailable:["Устройство не поддерживает Bluetooth LE. Выбери RC-01.","Құрылғы Bluetooth LE қолдамайды. RC-01 таңда.","This device has no Bluetooth LE support. Select RC-01."],
    invalid_packet:["Формат пакета ESP32 не распознан.","ESP32 пакетінің пішімі танылмады.","Unrecognized ESP32 packet format."],
    disconnected:["Связь с ESP32 прервалась.","ESP32 байланысы үзілді.","ESP32 connection lost."],
  };
  return messages[code] ? copy(language,...messages[code]) : "";
}

export function BluetoothActions({language, onConnect}: {language:Language; onConnect?:()=>void}) {
  const r=useRobot();
  const label=(ru:string,kz:string,en:string)=>copy(language,ru,kz,en);
  const busy=r.connection==="connecting";
  const connected=r.transport==="bluetooth" && r.connection==="connected";
  const SearchIcon=busy?BluetoothSearching:Bluetooth;
  function connect(reconnect:boolean){
    onConnect?.();
    void r.connectBluetooth(reconnect);
  }
  return <div className="wg-ble-actions">
    {!busy && !connected && r.canReconnect && <button type="button" className="rp-button primary" onClick={()=>connect(true)}>
      <RotateCcw size={17}/>{label("Снова подключить RC-01","RC-01 қайта қосу","Reconnect RC-01")}
    </button>}
    {!connected && <button type="button" className={"rp-button "+(r.canReconnect?"secondary":"primary")} disabled={busy} onClick={()=>connect(false)}>
      <SearchIcon size={18}/>{busy?label("Подключение…","Қосылуда…","Connecting…"):
        r.canReconnect?label("Новый поиск","Қайта іздеу","New search"):label("Найти ESP32","ESP32 іздеу","Find ESP32")}
    </button>}
    {r.transport && <button type="button" className="rp-button secondary" onClick={r.disconnect}>
      <Unplug size={17}/>{busy?label("Отменить","Бас тарту","Cancel"):label("Отключить","Ажырату","Disconnect")}
    </button>}
  </div>;
}
