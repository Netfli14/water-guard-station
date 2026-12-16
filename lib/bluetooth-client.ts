import { BLE_COMMAND, BLE_SERVICE, BLE_TELEMETRY, TelemetryDecoder, type Telemetry } from "./robot-protocol";

export interface GattCharacteristic extends EventTarget {
  value?: DataView; properties:{read?:boolean};
  startNotifications():Promise<GattCharacteristic>; stopNotifications():Promise<GattCharacteristic>;
  readValue():Promise<DataView>; writeValueWithResponse(value:Uint8Array):Promise<void>;
}
export interface BleDevice extends EventTarget {
  id?:string; name?:string; gatt?:{connected:boolean;connect():Promise<{getPrimaryService(id:string):Promise<{getCharacteristic(id:string):Promise<GattCharacteristic>}>}>;disconnect():void};
}
export interface BluetoothAdapter {
  requestDevice(options:unknown):Promise<BleDevice>;
  getDevices?():Promise<BleDevice[]>;
}
export const pairedDeviceKey = "waterguard.rc-01.ble.v1";

// Restore only this tab's last verified device. Permission does not imply proximity.
export async function restoreDevice(adapter:BluetoothAdapter, id:string) {
  if (!id || !adapter.getDevices) return null;
  try { return (await adapter.getDevices()).find(device => device.id === id) ?? null; }
  catch { return null; }
}

export function connectionError(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === "SecurityError" || error.name === "NotAllowedError") return "permission_denied";
    if (error.name === "NotFoundError" || error.name === "NotSupportedError") return "wrong_service";
  }
  if (error instanceof Error && ["cancelled", "connection_timeout", "gatt_unavailable"].includes(error.message)) return error.message;
  return "connection_failed";
}

const filters = [
  {services:[BLE_SERVICE]},
  ...["RiverPulse-RC", "WaterGuard", "Water Guard", "RC-01"].map(namePrefix => ({namePrefix})),
];
// Multiple clients can receive the same BluetoothDevice object from the browser.
const owners = new WeakMap<BleDevice, symbol>();

export class RobotBluetoothClient {
  private device:BleDevice|null=null;
  private characteristic:GattCharacteristic|null=null;
  private command:GattCharacteristic|null=null;
  private decoder=new TelemetryDecoder();
  private generation=0;
  private onDisconnected=()=>{this.disconnect();this.disconnected()};
  private onValue=(event:Event)=>{
    const value=(event.target as GattCharacteristic).value;
    if(!value)return;
    try{this.decoder.push(value,()=>this.error("invalid_packet")).forEach(packet=>this.receive(packet))}
    catch{this.error("invalid_packet")}
  };
  constructor(private receive:(packet:Telemetry)=>void,private disconnected:()=>void,private error:(code:string)=>void){}
  get verifiedDevice() { return this.command ? this.device : null; }

  async connect(adapter:BluetoothAdapter, previous?: BleDevice | null) {
    this.disconnect();
    const generation=this.generation;
    let device:BleDevice;
    try {
      // Invoke the chooser synchronously from the user's click.
      device = previous ?? await adapter.requestDevice({filters, optionalServices:[BLE_SERVICE]});
    } catch(error) {
      if(error instanceof DOMException&&error.name==="NotFoundError")throw new Error("cancelled");
      throw error;
    }
    const owner = Symbol();
    const check = () => {
      if(generation !== this.generation || owners.get(device) !== owner) throw new Error("connection_cancelled");
    };
    if (generation !== this.generation) throw new Error("connection_cancelled");
    owners.set(device, owner);
    this.device=device;
    const subscribe = async () => {
      const gatt = device.gatt;
      if (!gatt) throw new Error("gatt_unavailable");
      const server = await gatt.connect().catch(async error => {
        check();
        if (!(error instanceof DOMException && error.name === "NetworkError")) throw error;
        // A busy BLE adapter often clears after the first connection attempt.
        await new Promise(resolve => setTimeout(resolve, 400));
        check();
        return gatt.connect();
      });
      if (generation !== this.generation && owners.get(device) === owner) gatt.disconnect();
      check();
      device.addEventListener("gattserverdisconnected",this.onDisconnected);
      const service=await server.getPrimaryService(BLE_SERVICE);
      check();
      const characteristic=await service.getCharacteristic(BLE_TELEMETRY);
      check();
      const command=await service.getCharacteristic(BLE_COMMAND);
      check();
      this.characteristic=characteristic;
      characteristic.addEventListener("characteristicvaluechanged",this.onValue);
      await characteristic.startNotifications();
      check();
      this.command=command;
      return device.name || "RiverPulse RC-01";
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      // Bound the handshake, never the time the user spends choosing a device.
      return await Promise.race([subscribe(), new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("connection_timeout")), 12000);
      })]);
    } catch(error) {
      if(generation===this.generation)this.disconnect();
      throw error;
    } finally { clearTimeout(timer); }
  }
  async stop(id:string) {
    if(!/^[0-9a-f]{8}$/i.test(id))throw new Error("invalid_command_id");
    if(!this.device?.gatt?.connected||!this.command)throw new Error("not_connected");
    // Fits the default 20-byte BLE payload. Firmware replies with matching ack.id.
    await this.command.writeValueWithResponse(new TextEncoder().encode("STOP:"+id));
    return id;
  }
  private cleanup() {
    this.characteristic?.removeEventListener("characteristicvaluechanged",this.onValue);
    this.device?.removeEventListener("gattserverdisconnected",this.onDisconnected);
    this.characteristic=null;this.command=null;this.decoder.reset();
  }
  disconnect() { this.generation++;this.cleanup();this.device?.gatt?.disconnect();this.device=null; }
}
