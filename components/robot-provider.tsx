"use client";
import {createContext,useContext,useEffect,useRef,useState,useCallback,type ReactNode} from "react";
import {RobotBluetoothClient,connectionError,pairedDeviceKey,restoreDevice,type BleDevice,type BluetoothAdapter} from "@/lib/bluetooth-client";
import {isFresh,secureEndpoint,validateTelemetry,type Reading,type Telemetry} from "@/lib/robot-protocol";
import { appendReading, cloudReading, readSnapshot, snapshotKey, writeSnapshot } from "@/lib/last-run";
type ArchiveState="loading"|"ready"|"unavailable";
type Connection="disconnected"|"connecting"|"connected"|"error";
type RobotState={archive:ArchiveState;reading:Reading|null;history:Reading[];connection:Connection;deviceName:string;error:string;fresh:boolean;transport:string;
  canReconnect:boolean;connectBluetooth:(reconnect?:boolean)=>Promise<void>;connectNetwork:(url:string)=>void;disconnect:()=>void;stop:()=>Promise<void>;stopState:string};
const Context=createContext<RobotState|null>(null);
export function RobotProvider({children}:{children:ReactNode}) {
  const [knownDevice,setKnownDevice]=useState<BleDevice|null>(null);
  useEffect(()=>{
    const adapter=(navigator as Navigator&{bluetooth?:BluetoothAdapter}).bluetooth;
    let alive=true;
    try {
      const id=sessionStorage.getItem(pairedDeviceKey);
      if(id && adapter) void restoreDevice(adapter,id).then(device=>{
        if(alive && device)setKnownDevice(current=>current ?? device);
      });
    } catch { /* In-memory reconnect remains available with blocked storage. */ }
    return ()=>{alive=false};
  },[]);
  const [history,setHistory]=useState<Reading[]>([]);
  const [archive,setArchive]=useState<ArchiveState>("loading");
  const [confirmed,setConfirmed]=useState<Reading|null>(null);
  const reading=history.at(-1)??null;
  const latest=useRef<Reading|null>(null);
  const [connection,setConnection]=useState<Connection>("disconnected"),[deviceName,setDeviceName]=useState("");
  const [error,setError]=useState(""),[now,setNow]=useState(0),[transport,setTransport]=useState("");
  const [stopState,setStopState]=useState("");const stopId=useRef("");const stopTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const client=useRef<RobotBluetoothClient|null>(null),socket=useRef<WebSocket|null>(null),lastSeq=useRef(-1);
  const activeTransport=useRef("");const lastBoot=useRef("");
  const relayAt=useRef(0),relayBusy=useRef(false);
  const storeSample=useCallback((sample: Reading)=>{
    latest.current=sample;
    setHistory(old=>appendReading(old,sample));
    setConfirmed(sample);
    setNow(Date.now());
    try { sessionStorage.setItem(snapshotKey,writeSnapshot(sample)); } catch {}
  },[]);
  const accept=useCallback((packet:Telemetry,source:Reading["source"],receivedAt=Date.now())=>{
    if(source==="bluetooth"&&packet.ack?.id===stopId.current){stopId.current="";if(stopTimer.current)clearTimeout(stopTimer.current);setStopState(packet.ack.ok?"confirmed":"rejected")}
    const prev=latest.current;
    if(source==="cloud"&&prev){
      // A delayed poll or a relay echo must never replace a newer local reading.
      if(receivedAt<prev.receivedAt)return;
      if(packet.bootId===prev.bootId && packet.seq===prev.seq){
        if(prev.source==="cloud" && receivedAt===prev.receivedAt){
          setConfirmed(prev);
          setNow(Date.now());
        }
        return;
      }
      if(!packet.bootId&&packet.seq<prev.seq)lastSeq.current=-1;
    }
    if((packet.bootId??"")!==lastBoot.current){lastSeq.current=-1;lastBoot.current=packet.bootId??""}
    if(packet.seq<=lastSeq.current)return;
    lastSeq.current=packet.seq;const sample={...packet,receivedAt,source};
    if(prev&&prev.bootId===sample.bootId&&sample.bootId&&sample.seq<=prev.seq)return;
    storeSample(sample);setError("");
    // Relay actual BLE/WSS packets without blocking notifications or STOP acknowledgements.
    if(source!=="cloud"&&!relayBusy.current&&Date.now()-relayAt.current>=5000){
      relayAt.current=Date.now();relayBusy.current=true;
      void fetch("/api/portal/telemetry",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(packet),signal:AbortSignal.timeout(10000)}).catch(()=>null).finally(()=>{relayBusy.current=false});
    }
  },[storeSample]);
  const disconnect=useCallback(()=>{
    if(stopTimer.current)clearTimeout(stopTimer.current);
    if(stopId.current)setStopState("failed");stopId.current="";
    activeTransport.current="";client.current?.disconnect();client.current=null;
    if(socket.current){socket.current.onclose=null;socket.current.close();socket.current=null}
    setConnection("disconnected");setTransport("");setDeviceName("");
  },[]);
  function begin(kind:string){disconnect();setConfirmed(null);lastSeq.current=-1;lastBoot.current="";setStopState("");setError("");activeTransport.current=kind;setTransport(kind);setConnection("connecting")}
  async function connectBluetooth(reconnect=false){
    if(client.current && activeTransport.current==="bluetooth")return;
    if(!window.isSecureContext){setError("https_required");return}
    const adapter=(navigator as Navigator&{bluetooth?:BluetoothAdapter}).bluetooth;
    if(!adapter){setError("bluetooth_unsupported");return}
    begin("bluetooth");
    const current=new RobotBluetoothClient(packet=>{if(client.current===current)accept(packet,"bluetooth")},()=>{if(client.current!==current)return;disconnect();setError("disconnected")},code=>{if(client.current===current)setError(code)});
    client.current=current;
    try {
      const name=await current.connect(adapter, reconnect ? knownDevice : null);
      if (client.current !== current) return;
      const device=current.verifiedDevice;
      setKnownDevice(device);
      try {
        if(device?.id) sessionStorage.setItem(pairedDeviceKey,device.id);
        else sessionStorage.removeItem(pairedDeviceKey);
      } catch {}
      setDeviceName(name); setConnection("connected");
    } catch(e) {
      if(client.current!==current)return;
      client.current=null;
      activeTransport.current="";setTransport("");
      const reason=connectionError(e);
      if (reconnect && (reason==="permission_denied" || reason==="wrong_service")) {
        setKnownDevice(null);
        try { sessionStorage.removeItem(pairedDeviceKey); } catch {}
      }
      setConnection(reason==="cancelled"?"disconnected":"error");setError(reason);
    }
  }
  function connectNetwork(url:string){
    try{
      const endpoint=secureEndpoint(url,["wss:"]);begin("network");const ws=new WebSocket(endpoint);socket.current=ws;
      ws.onopen=()=>{if(socket.current!==ws)return;setDeviceName("RC-01 · Wi-Fi / gateway");setConnection("connected")};
      ws.onmessage=e=>{if(socket.current!==ws)return;try{if(typeof e.data!=="string"||e.data.length>16384)throw new Error();accept(validateTelemetry(JSON.parse(e.data)),"network")}catch{setError("invalid_packet")}};
      ws.onerror=()=>{if(socket.current!==ws)return;setError("connection_failed");setConnection("error")};
      ws.onclose=()=>{if(socket.current!==ws)return;activeTransport.current="";setTransport("");setConnection("disconnected");setError("disconnected")};
    }catch{setError("https_required")}
  }
  async function stop(){
    if(stopId.current)return;
    setStopState("sending");
    try{
      if(transport!=="bluetooth"||!client.current)throw new Error();
      const id=crypto.randomUUID().slice(0,8);stopId.current=id;setStopState("pending");
      stopTimer.current=setTimeout(()=>{if(stopId.current===id){stopId.current="";setStopState("timeout")}},5000);
      await client.current.stop(id);
    }catch{stopId.current="";if(stopTimer.current)clearTimeout(stopTimer.current);setStopState("failed")}
  }
  useEffect(()=>{
    const timer=setInterval(()=>setNow(Date.now()),1000);
    return()=>{clearInterval(timer);client.current?.disconnect();client.current=null;if(socket.current){socket.current.onclose=null;socket.current.close();socket.current=null}if(stopTimer.current)clearTimeout(stopTimer.current)};
  },[]);
  // Remote ESP32 HTTPS ingestion is visible to every browser via this persisted endpoint.
  useEffect(()=>{
    let alive=true;const controller=new AbortController();
    let busy=false;
    async function poll(){
      if(activeTransport.current||busy)return;
      busy=true;
      try{
        const response=await fetch("/api/robots/rc-01/telemetry",{
          cache:"no-store", signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])
        });
        if(!response.ok)throw new Error("archive_unavailable");
        const result=await response.json() as {reading:unknown;receivedAt:number};
        if(!alive||activeTransport.current)return;
        if(result.reading!==null){
          const sample=cloudReading(result.reading,result.receivedAt,Date.now());
          const {source,receivedAt,...packet}=sample;
          accept(packet,source,receivedAt);
        }
        setArchive("ready");
      }catch{if(alive&&!activeTransport.current)setArchive("unavailable")}
      finally{busy=false}
    }
    // Restore only the last validated sample for this tab. It stays archived
    // until a new device notification or the server confirms a fresh reading.
    void Promise.resolve().then(()=>{
      if(!alive)return;
      try{
        const saved=readSnapshot(sessionStorage.getItem(snapshotKey),Date.now());
        if(saved&&!latest.current){latest.current=saved;setHistory([saved])}
      }catch{}
      void poll();
    });
    const timer=setInterval(poll,5000);return()=>{alive=false;controller.abort();clearInterval(timer)};
  },[accept]);
  const fresh=confirmed===reading&&isFresh(reading,now)&&(reading?.source==="cloud"||(connection==="connected"&&reading?.source===transport));
  return <Context.Provider value={{archive,reading,history,connection,deviceName,error,fresh,transport,canReconnect:!!knownDevice,connectBluetooth,connectNetwork,disconnect,stop,stopState}}>{children}</Context.Provider>;
}
export function useRobot(){const value=useContext(Context);if(!value)throw new Error("RobotProvider unavailable");return value}
