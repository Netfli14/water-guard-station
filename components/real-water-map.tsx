"use client";
import {ExternalLink,MapPin} from "lucide-react";
import type {Language} from "@/lib/riverpulse-i18n";
import RasterWaterMap from "@/components/density-raster-map";
import {useRobot} from "@/components/robot-provider";
import {getWaterBody,waterBodies,type WaterBodyId} from "@/lib/water-bodies";
import {riverMapPosition} from "@/lib/river-reaches";
export type StationStatus="normal"|"attention"|"risk"|"offline";
export type WaterStation={id:string;bodyId:WaterBodyId;name:Record<Language,string>;waterBody:Record<Language,string>;coordinates:[number,number];status:StationStatus};
export const waterStations:WaterStation[]=waterBodies.map(body=>({id:body.id==="esil"?"esil-central":"sarykol-point",bodyId:body.id,name:body.name,waterBody:{RU:`${body.name.RU}, ${body.location.RU}`,KZ:`${body.name.KZ}, ${body.location.KZ}`,EN:`${body.name.EN}, ${body.location.EN}`},coordinates:[body.coordinates.lng,body.coordinates.lat],status:"offline"}));
const text=(l:Language,ru:string,kz:string,en:string)=>l==="RU"?ru:l==="KZ"?kz:en;
type RealWaterMapProps = {
  language: Language;
  className?: string;
  stations?: WaterStation[];
  selectedId?: string;
  onSelect?: (station: WaterStation) => void;
};

export default function RealWaterMap({ language, className = "", stations = waterStations, selectedId, onSelect }: RealWaterMapProps) {
  const { reading, fresh } = useRobot();
  const gps = reading?.gps;
  const selected = stations.find(station => station.id === selectedId) || stations[0] || waterStations[0];
  const body = getWaterBody(selected.bodyId)!;
  const location = riverMapPosition(body, gps);
  const caption = body.robotId && gps
    ? `RC-01 · ${text(language, fresh ? "GPS робота" : "GPS последнего запуска", fresh ? "Робот GPS" : "Соңғы іске қосу GPS", fresh ? "Robot GPS" : "Last run GPS")}`
    : `${selected.name[language]} · ${text(language, "метка в русле", "арнадағы белгі", "river marker")}`;
  const googleUrl = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${location.lat},${location.lng}`);

  return <section className={"rp-google-map " + className} aria-label={text(language, "Карта водоёма", "Су айдыны картасы", "Water body map")}>
    <RasterWaterMap
      key={body.id}
      location={location}
      language={language}
      footer={attribution => <>
        <div className="rp-map-caption">
          <MapPin size={16} aria-hidden="true" />
          {onSelect ? <button type="button" onClick={() => onSelect(selected)}>{caption}</button> : <span>{caption}</span>}
          <a href={googleUrl} target="_blank" rel="noreferrer" aria-label="Google Maps"><ExternalLink size={16} /></a>
        </div>
        <div className="wg-raster-attribution">{attribution}</div>
      </>}
    />
  </section>;
}
