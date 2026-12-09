import type { DeviceAssembly } from './deviceAssembly';
export interface RecorderResult { state:'fault'|'online'; faults:string[] }
function healthy(a:DeviceAssembly,slot:string){return a.components.some(c=>c.slot===slot&&c.recovered&&c.condition>=0.2&&c.faults.length===0)}
function connected(a:DeviceAssembly,slotA:string,portA:string,slotB:string,portB:string){return a.connections.some(w=>{const x=a.components.find(c=>c.id===w.a.componentId),y=a.components.find(c=>c.id===w.b.componentId);return!!x&&!!y&&((x.slot===slotA&&w.a.interfaceId===portA&&y.slot===slotB&&w.b.interfaceId===portB)||(y.slot===slotA&&w.b.interfaceId===portA&&x.slot===slotB&&w.a.interfaceId===portB))})}
export function simulateNetworkRecorder(a:DeviceAssembly):RecorderResult{
 const faults:string[]=[];
 for(const slot of['chassis','processor','storage','network-interface','display','controls'])if(!healthy(a,slot))faults.push('Missing, damaged or faulty '+slot+' component.');
 const paths:Array<[string,string,string,string,string]>=[
 ['processor','data.storage','storage','data.storage','Recorder storage path is disconnected.'],
 ['processor','data.network','network-interface','data.ethernet','Ethernet network path is disconnected.'],
 ['processor','power.dc','network-interface','power.poe','Network interface power path is disconnected.'],
 ['processor','video.output','display','video.input','Display video path is disconnected.'],
 ['processor','input.control','controls','input.control','Control input path is disconnected.'],
 ];
 for(const[aSlot,aPort,bSlot,bPort,message]of paths)if(!connected(a,aSlot,aPort,bSlot,bPort))faults.push(message);
 return{state:faults.length?'fault':'online',faults};
}
