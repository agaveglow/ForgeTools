import type { DeviceAssembly } from './deviceAssembly';
export interface CameraTarget{id:string;label:string;x:number;z:number;y?:number}
export interface CameraOccluder{x:number;z:number;width:number;depth:number;rotation?:number;baseY?:number;height:number}
export interface CameraOperatingInput{x:number;z:number;y?:number;yaw:number;pitch?:number;targets:CameraTarget[];occluders?:CameraOccluder[];rangeMetres?:number;fieldOfViewDegrees?:number}
export interface CameraOperatingResult{state:'offline'|'fault'|'online';detectedTargets:string[];detectionCount:number;rangeMetres:number;fieldOfViewDegrees:number;faults:string[]}
function healthySlot(a:DeviceAssembly,s:string){return a.components.some(p=>p.slot===s&&p.recovered&&p.condition>=0.2&&p.faults.length===0)}
function connected(a:DeviceAssembly,as:string,ap:string,bs:string,bp:string){return a.connections.some(w=>{const x=a.components.find(p=>p.id===w.a.componentId),y=a.components.find(p=>p.id===w.b.componentId);return!!x&&!!y&&((x.slot===as&&w.a.interfaceId===ap&&y.slot===bs&&w.b.interfaceId===bp)||(y.slot===as&&w.b.interfaceId===ap&&x.slot===bs&&w.a.interfaceId===bp))})}
function clip(s:number,d:number,min:number,max:number,lo:number,hi:number):[number,number]|null{if(Math.abs(d)<1e-8)return s<min||s>max?null:[lo,hi];let a=(min-s)/d,b=(max-s)/d;if(a>b)[a,b]=[b,a];lo=Math.max(lo,a);hi=Math.min(hi,b);return lo>hi?null:[lo,hi]}
function blocked(camera:CameraOperatingInput,target:CameraTarget,box:CameraOccluder):boolean{
 const r=box.rotation??0,c=Math.cos(r),s=Math.sin(r),local=(x:number,z:number)=>{const dx=x-box.x,dz=z-box.z;return{x:dx*c-dz*s,z:dx*s+dz*c}};
 const a=local(camera.x,camera.z),b=local(target.x,target.z),dx=b.x-a.x,dz=b.z-a.z;
 const xi=clip(a.x,dx,-box.width/2,box.width/2,0,1);if(!xi)return false;
 const zi=clip(a.z,dz,-box.depth/2,box.depth/2,xi[0],xi[1]);if(!zi)return false;
 const t=zi[0];if(t<=0.02||t>=0.98)return false;
 const cy=camera.y??1.8,ty=target.y??1.2,y=cy+(ty-cy)*t,base=box.baseY??0;
 return y>=base&&y<=base+box.height;
}
export function simulateSecurityCamera(a:DeviceAssembly,i:CameraOperatingInput):CameraOperatingResult{
 const faults:string[]=[];for(const slot of['housing','lens','sensor-board','processor','network-interface','mount'])if(!healthySlot(a,slot))faults.push('Missing, damaged or faulty '+slot+' component.');
 const paths:Array<[string,string,string,string,string]>=[['housing','mounting.surface','mount','mounting.bracket','Camera housing is not secured to its mount.'],['lens','optical.input','sensor-board','optical.input','Lens-to-sensor optical path is disconnected.'],['sensor-board','data.image','processor','data.image','Image-data path to processor is disconnected.'],['processor','data.network','network-interface','data.ethernet','Ethernet data path is disconnected.'],['processor','power.dc','network-interface','power.poe','PoE power path is disconnected.']];
 for(const[sa,pa,sb,pb,msg]of paths)if(!connected(a,sa,pa,sb,pb))faults.push(msg);
 const rangeMetres=Number.isFinite(i.rangeMetres)?Math.max(1,Math.min(40,i.rangeMetres!)):18,fieldOfViewDegrees=Number.isFinite(i.fieldOfViewDegrees)?Math.max(20,Math.min(160,i.fieldOfViewDegrees!)):90;
 if(faults.length)return{state:'fault',detectedTargets:[],detectionCount:0,rangeMetres,fieldOfViewDegrees,faults};
 const half=fieldOfViewDegrees*Math.PI/360,fx=Math.sin(i.yaw),fz=Math.cos(i.yaw);
 const detectedTargets=i.targets.filter(t=>{const dx=t.x-i.x,dz=t.z-i.z,d=Math.hypot(dx,dz);if(d<0.35||d>rangeMetres||(dx*fx+dz*fz)/d<Math.cos(half))return false;const vertical=Math.atan2((t.y??1.2)-(i.y??1.8),d);if(Math.abs(vertical-(i.pitch??-0.08))>Math.PI/6)return false;return !(i.occluders??[]).some(box=>blocked(i,t,box))}).map(t=>t.label||t.id);
 return{state:'online',detectedTargets,detectionCount:detectedTargets.length,rangeMetres,fieldOfViewDegrees,faults:[]};
}
