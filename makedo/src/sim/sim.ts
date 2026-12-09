// The simulation: all game rules live here. No rendering, no DOM.
// Actions go in, state comes out. The same code will run on a co-op host
// or a dedicated server later.

import { buildStaticColliders, distanceToBox, resolveCircle, vehicleBox, type Box } from './collision';
import { canDrive, canRoll, canStart, frameDef, rigProblems, rigStats, wheelDef } from './rig';
import { MODULES, PARTS } from './data/modules';
import type { WorldObjectArchetype, WorldObjectInstance } from './data/worldObjects';
import { simulateRadio } from './deviceOperation';
import { simulateSecurityCamera } from './cameraOperation';
import { simulateNetworkRecorder } from './recorderOperation';
import { resolveNetworkReachability } from './networkTopology';
import { acceptJob as acceptJobState, createInitialJobs, evaluateJobs, getJobOffer } from './jobs';
import { radioSignalAt } from './radioEnvironment';
import { applyBatteryLoad } from './devicePower';
import type { DeviceAssembly } from './deviceAssembly';
import { CIRCUIT_BUILD_ORDER, CIRCUIT_COMPONENTS, connectCircuitComponents, newCircuitBoard, testCircuit } from './data/electronics';
import { advanceGenerator } from './data/generator';
import { Physics, bodyYaw, initPhysics } from './physics';
import type { Action, GameState, Hint, Npc, Place, SalvagePile, Station, Vehicle, WorldMapId } from './types';
import { generateWorld } from './world/generate';
import { MAX_RECRUITED_SURVIVORS, recruitSurvivor, updateRecruitedSurvivors } from './world/population';
import { advanceSettlementWork, assignSurvivorToSettlement, buildSettlementShelter, foundSettlement, setSettlementResidentDuty, startSettlementWorkOrder, transferSettlementSupplies, updateSettlementResidents } from './world/settlements';
import { createSurveyTargets, HAND_SCANNER, performSurvey } from './survey';
import { checkConstructionPlacement, CONSTRUCTION_PIECES, constructionKindFromId, constructionRefund, createConstructionBlock, damageConstruction, refreshConstructionConnections, repairConstruction, repairConstructionComponent as repairConstructionSubcomponent, removeConstructionComponent, replaceConstructionComponent, advanceConstructionStability, type ConstructionPieceKind } from './construction';

export const RULES = {
  walkSpeed: 3.4, // m/s
  runSpeed: 6.2,
  accel: 14, // how fast you reach full speed
  turnRate: 12, // how fast the body turns to face where you walk
  playerRadius: 0.35,
  /** One in-game hour per real minute. */
  gameHoursPerSecond: 1 / 60,
  startHour: 8,
  /** Sim steps are always this long (seconds). */
  dt: 1 / 60,
  /** How close you must be to a vehicle's side to get in (m). */
  reachVehicle: 1.3,
  /** You can't get out above this speed (m/s). */
  exitSpeed: 1.5,
  /** Steering wheel turn speed and return speed (per second). */
  steerRate: 3.2,
  steerReturn: 5,
  /** Fuel cans used per second with your foot down: about one can per 15 minutes. */
  fuelPerSecond: 1 / (15 * 60),
  /** Slowing down when you let off the throttle (m/s²). */
  coastDecel: 0.9,

  // Towing (0.1: a tow rope behind the van, slow and twitchy).
  /** Rope length, metres. The two tow eyes must be this close to hook up. */
  ropeLength: 4.5,
  /** How close you must stand to a tow eye to hook up or unhook. */
  towReach: 2.4,
  /** Speed limit while towing, m/s (about 27 mph). */
  towTopSpeed: 12,
  /** Towing doubles fuel use. */
  towFuelFactor: 2,
  /** How quickly the towed car's wheels follow the rope (lower = more wobble). */
  towedSteerRate: 1.8,
  /** Sideways sway on the towed car, grows with speed. */
  towedSway: 0.3,
};

interface DriveInput {
  throttle: number;
  steer: number;
  handbrake: boolean;
}

export class Sim {
  readonly state: GameState;
  private activeConversation?: { npcId: string; lineIndex: number };
  private statics: Box[];
  private physics: Physics;
  private velX = 0;
  private velZ = 0;
  private wantX = 0;
  private wantZ = 0;
  private wantRun = false;
  private drive: DriveInput = { throttle: 0, steer: 0, handbrake: false };
  private wantInteract = false;
  private assemblyWorkbenchRequested = false;
  private wantInspect = false;
  private wantSurvey = false;
  private wantTow = false;
  private wantCircuitSource = false;
  private wantCircuitTarget = false;
  private wantCircuitConnect = false;
  private wantRadioTune = 0;
  private wantRadioVolume = 0;
  /** Rope span last step, to tell if the towed car is catching up. */
  private lastRopeSpan?: number;
  /** Seconds since the game started; drives the towed car's sway. */
  private time = 0;
  private constructionCheckTime = 0;
  private devicePowerTime = 0;
  private constructionCollapseEvents: string[] = [];

  /** Make a new game from a seed. Async because the physics engine has to load. */
  static async create(seed: number, savedState?: GameState, modArchetypes: WorldObjectArchetype[] = [], mapId: WorldMapId = 'graft', startSelectionId = 'generator'): Promise<Sim> {
    await initPhysics();
    return new Sim(seed, savedState, modArchetypes, mapId, startSelectionId);
  }

  private constructor(seed: number, savedState?: GameState, modArchetypes: WorldObjectArchetype[] = [], mapId: WorldMapId = 'graft', startSelectionId = 'generator') {
    const world = savedState?.world ?? generateWorld(seed, modArchetypes, mapId, startSelectionId);
    this.state = savedState ?? {
      world,
      player: { x: world.spawn.x, z: world.spawn.z, rot: world.spawn.rot, speed: 0, inventory: { scrap: 0, timber: 0, components: 0, fuel: 0, cables: 0, parts: [], modules: [], recoveredComponents: [] } },
      clock: RULES.startHour,
      circuit: newCircuitBoard(),
      generator: { running: false, fuelHours: 0 },
      surveys: [],
      deviceAssemblies: [],
    };
    this.state.world.objects ??= [];
    this.state.world.settlements ??= [];
    this.state.world.networkLinks ??= [];
    this.state.player.inventory.cables ??= 0;
    this.state.player.inventory.recoveredComponents ??= [];
    this.state.circuit ??= newCircuitBoard();
    this.state.generator ??= { running: false, fuelHours: 0 };
    this.state.surveys ??= [];
    this.state.deviceAssemblies ??= [];
    this.state.jobs ??= createInitialJobs(world);
    refreshConstructionConnections(world.blocks);
    this.statics = buildStaticColliders(world);
    // Keep player-built colliders addressable so dismantling still removes them after a save/load.
    const physicsWorld = { ...world, blocks: world.blocks.filter((block) => !block.id.startsWith('player-build:')) };
    this.physics = new Physics(physicsWorld, buildStaticColliders(physicsWorld), RULES.dt);
    for (const block of world.blocks) {
      if (block.id.startsWith('player-build:') && !block.construction?.collapsed && block.solid !== false && block.shape !== 'hill' && (block.y ?? 0) <= 1.8) {
        this.physics.addConstructionBlock(block);
      }
    }
    // Recreate the physics joint as well as the saved tow-link data.
    if (this.state.tow) {
      const towing = this.vehicle(this.state.tow.towing);
      const towed = this.vehicle(this.state.tow.towed);
      if (towing && towed) {
        const towingAnchor = rigStats(towing).length / 2 + 0.05;
        const towedAnchor = rigStats(towed).length / 2 + 0.05;
        this.physics.addRope(towing.id, { x: 0, z: -towingAnchor }, towed.id, { x: 0, z: towedAnchor }, this.state.tow.length);
      } else {
        this.state.tow = undefined;
      }
    }
  }

  /** Deploy a complete recovered radio using a real battery from loose inventory. */
  deployRadio(assemblyId: string) {
    const assembly = this.state.deviceAssemblies.find((item) => item.id === assemblyId);
    if (!assembly) return { ok: false as const, message: 'That assembly draft no longer exists.' };
    const batteryIndex = this.state.player.inventory.parts.findIndex((part) => PARTS[part.def].slot === 'battery');
    if (batteryIndex < 0) return { ok: false as const, message: 'A recovered car or truck battery is required to deploy the radio.' };
    const check = simulateRadio(assembly, { tunedFrequencyMHz: 99.5, volume: 0.65, supplyVoltage: 12, signal: null });
    if (check.state !== 'searching' || check.faults.length) {
      return { ok: false as const, message: 'Radio deployment blocked: ' + (check.faults.join(' ') || 'the receiver assembly is not operational.') };
    }
    if (this.state.world.objects.length >= 500) return { ok: false as const, message: 'The world has reached its deployed-object limit.' };
    const battery = this.state.player.inventory.parts[batteryIndex];
    let sequence = 1;
    let id = '';
    do { id = 'deployed-radio:' + this.state.world.seed + ':' + sequence++; }
    while (this.state.world.objects.some((object) => object.id === id));
    const player = this.state.player;
    const x = player.x + Math.sin(player.rot) * 0.9;
    const z = player.z + Math.cos(player.rot) * 0.9;
    const components = assembly.components.map((component) => ({
      ...structuredClone(component), interfaces: [...component.interfaces], faults: [...component.faults],
    }));
    const condition = components.reduce((sum, component) => sum + component.condition, 0) / Math.max(1, components.length);
    const object: WorldObjectInstance = {
      id, x, z, y: 0, archetypeId: 'portableRadio', name: assembly.name || 'Portable radio',
      family: 'gadget', dimensions: { width: 0.25, height: 0.2, depth: 0.12 },
      condition, damage: [], components, opened: false, dismantled: false,
      deployedRadio: {
        frequencyMHz: 99.5, volume: 0.65, powered: true,
        battery: { def: battery.def, condition: battery.condition, charge: battery.charge ?? 1 },
        connections: structuredClone(assembly.connections),
        state: 'searching', stationName: null, signalQuality: 0, audioLevel: 0,
      },
    };
    this.state.world.objects.push(object);
    this.state.player.inventory.parts.splice(batteryIndex, 1);
    this.state.deviceAssemblies = this.state.deviceAssemblies.filter((item) => item.id !== assemblyId);
    return { ok: true as const, object, message: 'Radio deployed with ' + PARTS[battery.def].name + '. Its battery will drain in game time while switched on.' };
  }

  deploySecurityCamera(assemblyId:string){
    const a=this.state.deviceAssemblies.find(v=>v.id===assemblyId);if(!a)return{ok:false as const,message:'That assembly draft no longer exists.'};
    const bi=this.state.player.inventory.parts.findIndex(p=>PARTS[p.def].slot==='battery');if(bi<0)return{ok:false as const,message:'A recovered car or truck battery is required to power the camera PoE circuit.'};
    const check=simulateSecurityCamera(a,{x:this.state.player.x,z:this.state.player.z,yaw:this.state.player.rot,targets:[]});if(check.state!=='online'||check.faults.length)return{ok:false as const,message:'Camera deployment blocked: '+(check.faults.join(' ')||'the camera assembly is not operational.')};
    if(this.state.world.objects.length>=500)return{ok:false as const,message:'The world has reached its deployed-object limit.'};
    const battery=this.state.player.inventory.parts[bi];let n=1,id='';do{id='deployed-camera:'+this.state.world.seed+':'+n++;}while(this.state.world.objects.some(o=>o.id===id));
    const p=this.state.player,x=p.x+Math.sin(p.rot)*0.9,z=p.z+Math.cos(p.rot)*0.9,components=a.components.map(c=>({...structuredClone(c),interfaces:[...c.interfaces],faults:[...c.faults]})),condition=components.reduce((s,c)=>s+c.condition,0)/components.length;
    const object:WorldObjectInstance={id,x,z,y:1.8,archetypeId:'securityCamera',name:a.name||'Security camera',family:'security',dimensions:{width:0.13,height:0.12,depth:0.2},condition,damage:[],components,opened:false,dismantled:false,deployedCamera:{yaw:p.rot,pitch:-0.08,powered:true,battery:{def:battery.def,condition:battery.condition,charge:battery.charge??1},connections:structuredClone(a.connections),state:'online',detectedTargets:[],detectionCount:0,rangeMetres:18,fieldOfViewDegrees:90,recordings:[]}};
    this.state.world.objects.push(object);this.state.player.inventory.parts.splice(bi,1);this.state.deviceAssemblies=this.state.deviceAssemblies.filter(v=>v.id!==assemblyId);return{ok:true as const,object,message:'Security camera deployed · PoE supplied by the recovered battery · 18 m range · 90° field of view.'};
  }
  deployNetworkRecorder(assemblyId:string){
    const a=this.state.deviceAssemblies.find(v=>v.id===assemblyId);if(!a)return{ok:false as const,message:'That assembly draft no longer exists.'};
    const check=simulateNetworkRecorder(a);if(check.state!=='online')return{ok:false as const,message:'Recorder deployment blocked: '+check.faults.join(' ')};
    const bi=this.state.player.inventory.parts.findIndex(p=>PARTS[p.def].slot==='battery');if(bi<0)return{ok:false as const,message:'A recovered car or truck battery is required to power the recorder.'};
    if(this.state.world.objects.length>=500)return{ok:false as const,message:'The world has reached its deployed-object limit.'};
    const battery=this.state.player.inventory.parts[bi],p=this.state.player;
    let n=1,id='';do{id='deployed-recorder:'+this.state.world.seed+':'+n++;}while(this.state.world.objects.some(o=>o.id===id));
    const components=a.components.map(c=>({...structuredClone(c),interfaces:[...c.interfaces],faults:[...c.faults]}));
    const condition=components.reduce((sum,c)=>sum+c.condition,0)/Math.max(1,components.length);
    const object:WorldObjectInstance={id,x:p.x+Math.sin(p.rot)*0.9,z:p.z+Math.cos(p.rot)*0.9,y:0.55,archetypeId:'networkRecorder',name:a.name||'Network video recorder',family:'security',dimensions:{width:0.38,height:0.16,depth:0.32},condition,damage:[],components,opened:false,dismantled:false,deployedRecorder:{powered:true,battery:{def:battery.def,condition:battery.condition,charge:battery.charge??1},connections:structuredClone(a.connections),state:'online',networkRangeMetres:30,recordings:[]}};
    this.state.world.objects.push(object);this.state.player.inventory.parts.splice(bi,1);this.state.deviceAssemblies=this.state.deviceAssemblies.filter(v=>v.id!==assemblyId);
    return{ok:true as const,object,message:'Network video recorder deployed. Online cameras within 30 metres can be monitored through its yard network.'};
  }

  /**
   * Resolve the recorder's experimental wireless mesh. A camera in range of
   * the recorder joins directly; joined cameras can relay the signal onward.
   * This deliberately makes recovered cameras useful as improvised repeaters.
   */
  recorderCameras(recorderId:string):WorldObjectInstance[]{
    const recorderObject=this.state.world.objects.find(o=>o.id===recorderId);
    const recorder=recorderObject?.deployedRecorder;
    if(!recorder||!recorderObject||!recorder.powered||recorder.state!=='online')return[];
    const candidates=this.state.world.objects.filter(o=>o.deployedCamera?.powered&&o.deployedCamera.state==='online');
    const relayNodes=this.state.world.objects.flatMap(node=>{
      if(node.deployedCamera)return[{id:node.id,x:node.x,z:node.z,online:node.deployedCamera.powered&&node.deployedCamera.state==='online',relayRangeMetres:24}];
      if(node.deployedSwitch)return[{id:node.id,x:node.x,z:node.z,online:!node.dismantled&&!node.opened&&node.deployedSwitch.powered&&node.deployedSwitch.state==='online',relayRangeMetres:node.deployedSwitch.relayRangeMetres}];
      return[];
    });
    const healthyLinks=this.state.world.networkLinks??[];
    const linkedDevices=(deviceId:string)=>healthyLinks.filter(link=>link.condition>=0.2&&(link.a.deviceId===deviceId||link.b.deviceId===deviceId)).map(link=>link.a.deviceId===deviceId?link.b.deviceId:link.a.deviceId);
    const linkedSource={id:recorderObject.id,x:recorderObject.x,z:recorderObject.z,rangeMetres:recorder.networkRangeMetres,links:linkedDevices(recorderObject.id)};
    const linkedNodes=relayNodes.map(node=>({...node,links:linkedDevices(node.id)}));
    const reachable=resolveNetworkReachability(linkedSource,linkedNodes);
    const ids=new Set(reachable);
    return candidates.filter(camera=>ids.has(camera.id)).sort((a,b)=>a.id.localeCompare(b.id));
  }

  /** Install a recovered 25 m Ethernet patch lead between two free device ports. */
  connectNetworkCable(aDeviceId:string,aPort:number,bDeviceId:string,bPort:number){
    const objects=this.state.world.objects;
    const a=objects.find(object=>object.id===aDeviceId),b=objects.find(object=>object.id===bDeviceId);
    if(!a||!b||a===b)return{ok:false as const,message:'Choose two different network devices.'};
    const ports=(object:WorldObjectInstance)=>object.deployedSwitch?.portCount??(object.deployedCamera||object.deployedRecorder?1:0);
    const aCount=ports(a),bCount=ports(b);
    if(!aCount||!bCount)return{ok:false as const,message:'Both endpoints need an operational network interface.'};
    if(!Number.isInteger(aPort)||aPort<1||aPort>aCount||!Number.isInteger(bPort)||bPort<1||bPort>bCount)return{ok:false as const,message:'Choose valid ports on both devices.'};
    const links=this.state.world.networkLinks??(this.state.world.networkLinks=[]);
    const used=(deviceId:string,port:number)=>links.some(link=>(link.a.deviceId===deviceId&&link.a.port===port)||(link.b.deviceId===deviceId&&link.b.port===port));
    if(used(aDeviceId,aPort)||used(bDeviceId,bPort))return{ok:false as const,message:'One of those ports is already occupied.'};
    if(this.state.player.inventory.cables<1)return{ok:false as const,message:'You need a recovered 25 m Ethernet patch lead.'};
    const distance=Math.hypot(a.x-b.x,a.z-b.z);
    const length=Math.ceil(distance);
    if(length>25)return{ok:false as const,message:'That run is '+length+' m; a recovered patch lead reaches 25 m.'};
    let sequence=1,id='';
    do{id='network-cable:'+this.state.world.seed+':'+sequence++;}while(links.some(link=>link.id===id));
    const link={id,a:{deviceId:aDeviceId,port:aPort},b:{deviceId:bDeviceId,port:bPort},lengthMetres:Math.max(1,length),condition:1};
    links.push(link);this.state.player.inventory.cables--;
    return{ok:true as const,link,message:'Ethernet link installed · '+link.lengthMetres+' m · '+a.name+' port '+aPort+' → '+b.name+' port '+bPort+'.'};
  }

  /** Disconnect a patch lead and return it to the player's cable inventory. */
  disconnectNetworkCable(linkId:string):boolean{
    const links=this.state.world.networkLinks??[];
    const index=links.findIndex(link=>link.id===linkId);
    if(index<0||this.state.player.inventory.cables>=100)return false;
    links.splice(index,1);this.state.player.inventory.cables++;
    return true;
  }

  adjustCameraFov(objectId:string,deltaDegrees:number):boolean {
    const camera=this.state.world.objects.find(object=>object.id===objectId)?.deployedCamera;
    if(!camera||!camera.powered)return false;
    camera.fieldOfViewDegrees=Math.max(35,Math.min(120,camera.fieldOfViewDegrees+deltaDegrees));
    return true;
  }

  adjustCameraAim(objectId:string,yawDelta:number,pitchDelta:number):boolean {
    const camera=this.state.world.objects.find(object=>object.id===objectId)?.deployedCamera;
    if(!camera||!camera.powered)return false;
    const yaw=camera.yaw+yawDelta;
    camera.yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw));
    camera.pitch=Math.max(-0.7,Math.min(0.5,(camera.pitch??-0.08)+pitchDelta));
    return true;
  }

  private updateDeployedCameras(seconds:number){
    const hours=seconds*RULES.gameHoursPerSecond;for(const object of this.state.world.objects){const c=object.deployedCamera;if(!c)continue;
      if(!c.powered){c.state='offline';c.detectedTargets=[];c.detectionCount=0;continue;}
      const a:DeviceAssembly={id:object.id,name:object.name,components:object.components,connections:c.connections,tests:[]},targets=[{id:'player',label:'Player',x:this.state.player.x,z:this.state.player.z},...this.state.world.npcs.map(n=>({id:n.id,label:n.name,x:n.x,z:n.z}))],supplied=c.battery.charge>0.001&&c.battery.condition>=0.2;
      const occluders=this.state.world.blocks.filter(b=>b.solid!==false&&b.shape!=='hill'&&b.h>=1).map(b=>({x:b.x,z:b.z,width:b.w,depth:b.d,rotation:b.rot??0,baseY:b.y??0,height:b.h}));
      const result=simulateSecurityCamera(a,{x:object.x,z:object.z,y:object.y,yaw:c.yaw,pitch:c.pitch??-0.08,targets,occluders,rangeMetres:c.rangeMetres,fieldOfViewDegrees:c.fieldOfViewDegrees}),load=applyBatteryLoad({id:object.id+':battery',kind:'battery',condition:c.battery.condition,charge:c.battery.charge},supplied&&result.state==='online'?0.8:0.1,hours);
      const previous=new Set(c.detectedTargets),current=supplied?result.detectedTargets:[],entered=current.filter(label=>!previous.has(label));
      if(entered.length){c.recordings??=[];c.recordings.push({timeHours:this.state.clock,targets:entered});if(c.recordings.length>32)c.recordings.splice(0,c.recordings.length-32);}
      c.battery.charge=load.remainingCharge;c.state=supplied?result.state:'offline';c.detectedTargets=current;c.detectionCount=c.detectedTargets.length;
    }
  }

  private updateDeployedRecorders(seconds:number){
    const hours=seconds*RULES.gameHoursPerSecond;
    for(const object of this.state.world.objects){const recorder=object.deployedRecorder;if(!recorder)continue;
      if(!recorder.powered){recorder.state='offline';continue;}
      const assembly:DeviceAssembly={id:object.id,name:object.name,components:object.components,connections:recorder.connections,tests:[]};
      const result=simulateNetworkRecorder(assembly),supplied=recorder.battery.charge>0.001&&recorder.battery.condition>=0.2;
      const load=applyBatteryLoad({id:object.id+':battery',kind:'battery',condition:recorder.battery.condition,charge:recorder.battery.charge},result.state==='online'&&supplied?3.5:0.1,hours);
      recorder.battery.charge=load.remainingCharge;recorder.state=supplied?result.state:'offline';
      if(recorder.state==='online'){
        recorder.recordings??=[];
        for(const camera of this.recorderCameras(object.id)){
          for(const event of camera.deployedCamera?.recordings??[]){
            const key=event.targets.join('|');
            if(!recorder.recordings.some(saved=>saved.cameraId===camera.id&&saved.timeHours===event.timeHours&&saved.targets.join('|')===key))
              recorder.recordings.push({cameraId:camera.id,timeHours:event.timeHours,targets:[...event.targets]});
          }
        }
        if(recorder.recordings.length>128)recorder.recordings.splice(0,recorder.recordings.length-128);
      }
    }
  }

  /** Tune or change volume on the nearest deployed radio within arm's reach. */
  private adjustNearestRadio(tuneDirection: -1 | 0 | 1, volumeDirection: -1 | 0 | 1) {
    const player = this.state.player;
    const radioObject = this.state.world.objects
      .filter((object) => !!object.deployedRadio)
      .map((object) => ({ object, distance: Math.hypot(player.x - object.x, player.z - object.z) }))
      .filter((item) => item.distance <= 2.4)
      .sort((a, b) => a.distance - b.distance)[0]?.object;
    if (!radioObject?.deployedRadio) return false;
    const radio = radioObject.deployedRadio;
    if (tuneDirection) {
      radio.frequencyMHz = Math.round(Math.max(87.5, Math.min(108, radio.frequencyMHz + tuneDirection * 0.1)) * 10) / 10;
    }
    if (volumeDirection) radio.volume = Math.max(0, Math.min(1, Math.round((radio.volume + volumeDirection * 0.05) * 100) / 100));
    return true;
  }

  /** Update deployed radios at a fixed one-second cadence, independent of render frame rate. */
  private updateDeployedRadios(elapsedSeconds: number) {
    const gameHours = elapsedSeconds * RULES.gameHoursPerSecond;
    for (const object of this.state.world.objects) {
      const radio = object.deployedRadio;
      if (!radio || !radio.powered) continue;
      const assembly: DeviceAssembly = {
        id: object.id, name: object.name, components: object.components, connections: radio.connections, tests: [],
      };
      const supplyVoltage = radio.battery.charge > 0.001 && radio.battery.condition >= 0.2 ? 12 : 0;
      const signal = radioSignalAt(this.state.world, object.x, object.z, radio.frequencyMHz);
      const result = simulateRadio(assembly, {
        tunedFrequencyMHz: radio.frequencyMHz, volume: radio.volume, supplyVoltage, signal,
      });
      const load = applyBatteryLoad({
        id: object.id + ':battery', kind: 'battery', condition: radio.battery.condition, charge: radio.battery.charge,
      }, result.powerDrawWatts, gameHours);
      radio.battery.charge = load.remainingCharge;
      radio.state = result.state;
      radio.stationName = result.stationName;
      radio.signalQuality = result.signalQuality;
      radio.audioLevel = result.audioLevel;
    }
  }

  /** Retrieve structural collapse events so the renderer can rebuild those visuals. */
  consumeConstructionCollapseEvents(): string[] {
    const events = this.constructionCollapseEvents;
    this.constructionCollapseEvents = [];
    return events;
  }

  /** Place a persistent, resource-costed construction piece in the world. */
  placeConstruction(kind: ConstructionPieceKind, x: number, z: number, rot: number) {
    const spec = CONSTRUCTION_PIECES[kind];
    const inventory = this.state.player.inventory;
    if (inventory[spec.material] < spec.cost) return { ok: false as const, message: 'Not enough ' + spec.material + ': ' + spec.cost + ' required, ' + inventory[spec.material] + ' available.' };
    let sequence = 1;
    let id = '';
    do {
      id = 'player-build:' + kind + ':' + this.state.world.seed + ':' + sequence;
      sequence++;
    } while (this.state.world.blocks.some((existing) => existing.id === id));
    const block = createConstructionBlock(id, kind, x, z, rot);
    const check = checkConstructionPlacement(this.state.world, block, this.state.player);
    if (!check.ok) return { ok: false as const, message: check.reason ?? 'That position is not suitable.' };
    inventory[spec.material] -= spec.cost;
    this.state.world.blocks.push(block);
    refreshConstructionConnections(this.state.world.blocks);
    this.statics = buildStaticColliders(this.state.world);
    if (block.solid !== false) this.physics.addConstructionBlock(block);
    return { ok: true as const, message: spec.label + ' placed · ' + spec.cost + ' ' + spec.material + ' used · ' + (block.construction?.connections.length ?? 0) + ' structural connection(s).', block };
  }

  /** Dismantle the closest player-built piece and recover part of its material cost. */
  dismantleNearestConstruction(maxDistance = 4.5) {
    const player = this.state.player;
    const candidates = this.state.world.blocks.filter((block) => constructionKindFromId(block.id))
      .map((block) => ({ block, distance: Math.hypot(block.x - player.x, block.z - player.z) }))
      .sort((a, b) => a.distance - b.distance);
    const nearest = candidates[0];
    if (!nearest || nearest.distance > maxDistance) return { ok: false as const, message: 'No player-built piece is close enough to dismantle.' };
    const kind = constructionKindFromId(nearest.block.id)!;
    const refund = constructionRefund(kind);
    this.state.player.inventory[refund.material] += refund.amount;
    this.state.world.blocks = this.state.world.blocks.filter((block) => block.id !== nearest.block.id);
    refreshConstructionConnections(this.state.world.blocks);
    this.physics.removeConstructionBlock(nearest.block.id);
    this.statics = buildStaticColliders(this.state.world);
    return { ok: true as const, message: 'Dismantled ' + CONSTRUCTION_PIECES[kind].label + ' · recovered ' + refund.amount + ' ' + refund.material + '.', block: nearest.block };
  }

  /** Remove the selected subcomponent and recover one unit of its material. */
  removeConstructionSubcomponent(id: string, componentId: string) {
    const block = this.state.world.blocks.find((candidate) => candidate.id === id && constructionKindFromId(candidate.id));
    if (!block) return { ok: false as const, message: 'Player-built component not found.' };
    const part = block.construction?.components?.find((candidate) => candidate.id === componentId);
    if (!part) return { ok: false as const, message: 'Subcomponent not found.' };
    const result = removeConstructionComponent(block, componentId);
    if (!result.ok || !result.material) return { ok: false as const, message: result.reason ?? 'Removal unavailable.' };
    this.state.player.inventory[result.material] += 1;
    refreshConstructionConnections(this.state.world.blocks);
    this.physics.addConstructionBlock(block);
    this.statics = buildStaticColliders(this.state.world);
    return { ok: true as const, message: 'Removed ' + part.label + ' · recovered 1 ' + result.material + '.' };
  }

  /** Replace a removed subcomponent, consuming one unit of its specified material. */
  replaceConstructionSubcomponent(id: string, componentId: string) {
    const block = this.state.world.blocks.find((candidate) => candidate.id === id && constructionKindFromId(candidate.id));
    if (!block) return { ok: false as const, message: 'Player-built component not found.' };
    const part = block.construction?.components?.find((candidate) => candidate.id === componentId);
    if (!part) return { ok: false as const, message: 'Subcomponent not found.' };
    if (part.installed !== false) return { ok: false as const, message: part.label + ' is already installed.' };
    if (this.state.player.inventory[part.material] < 1) {
      return { ok: false as const, message: 'Need 1 ' + part.material + ' to replace ' + part.label + '.' };
    }
    const result = replaceConstructionComponent(block, componentId);
    if (!result.ok || !result.material) return { ok: false as const, message: result.reason ?? 'Replacement unavailable.' };
    this.state.player.inventory[result.material] -= 1;
    refreshConstructionConnections(this.state.world.blocks);
    this.physics.addConstructionBlock(block);
    this.statics = buildStaticColliders(this.state.world);
    return { ok: true as const, message: 'Replaced ' + part.label + ' · used 1 ' + result.material + ' · condition restored to 100%.' };
  }

  /** Inspect the nearest built piece and report its independent subcomponent condition. */
  inspectNearestConstruction(maxDistance = 5) {
    const player = this.state.player;
    const nearest = this.state.world.blocks
      .filter((block) => constructionKindFromId(block.id))
      .map((block) => ({ block, distance: Math.hypot(block.x - player.x, block.z - player.z) }))
      .sort((a, b) => a.distance - b.distance)[0];
    if (!nearest || nearest.distance > maxDistance) return { ok: false as const, message: 'No player-built piece is close enough to inspect.' };
    const block = nearest.block;
    const parts = block.construction?.components ?? [];
    const lines = parts.map((part) => {
      const peers = block.construction?.memberConnections?.[part.id] ?? [];
      const joints = peers.length ? ' · members: ' + peers.map((peer) => {
        const split = peer.lastIndexOf(':');
        return peer.slice(0, split) + ' [' + peer.slice(split + 1) + ']';
      }).join(', ') : '';
      return part.label + ': ' + (part.installed === false ? 'REMOVED' : part.condition + '%') +
        ' · material: ' + part.material + joints;
    });
    const jointLines = (block.construction?.joints ?? []).map((joint) =>
      'Joint ' + joint.type.toUpperCase() + ' · ' + joint.otherId +
      ' · condition ' + joint.condition + '% · capacity ' + joint.strength + '/100 · load ' + joint.loadDemand +
      (joint.overloaded ? ' · OVERLOADED' : joint.loadBearing ? ' · LOAD-BEARING' : ' · BELOW LOAD THRESHOLD'));
    const overall = block.construction?.condition ?? 100;
    const collapsed = block.construction?.collapsed ?? false;
    return {
      ok: true as const,
      blockId: block.id,
      condition: overall,
      supported: block.construction?.supported ?? true,
      components: parts.map((part) => ({ ...part })),
      message: 'Construction condition ' + Math.round(overall) + '% · ' +
        (collapsed ? 'COLLAPSED · rubble' : ((block.construction?.supported ?? true) ? 'supported' : 'UNSUPPORTED')) +
        ' · ' + (block.construction?.connections?.length ?? 0) + ' attached piece(s)' +
        (lines.length ? '\n' + lines.join('\n') : '\nLegacy piece: subcomponent data will be created on first repair.') +
        (jointLines.length ? '\n' + jointLines.join('\n') : ''),
    };
  }

  /** Apply wear or impact damage to a specific player-built component. */
  damageConstruction(id: string, amount: number, componentId?: string) {
    const block = this.state.world.blocks.find((candidate) => candidate.id === id && constructionKindFromId(candidate.id));
    if (!block) return { ok: false as const, message: 'Player-built component not found.' };
    const condition = damageConstruction(block, amount, componentId);
    refreshConstructionConnections(this.state.world.blocks);
    this.physics.addConstructionBlock(block);
    this.statics = buildStaticColliders(this.state.world);
    return { ok: true as const, condition, message: 'Component condition: ' + condition + '%. ' + (condition < 20 ? 'Structural support compromised.' : ' ') };
  }

  /** Repair one named subcomponent, charging its own material rather than the whole piece's material. */
  repairConstructionSubcomponent(id: string, componentId: string) {
    const block = this.state.world.blocks.find((candidate) => candidate.id === id && constructionKindFromId(candidate.id));
    if (!block) return { ok: false as const, message: 'Player-built component not found.' };
    const part = block.construction?.components?.find((candidate) => candidate.id === componentId);
    if (!part) return { ok: false as const, message: 'Subcomponent not found.' };
    if (block.construction?.collapsed) return { ok: false as const, message: 'This structure has collapsed; dismantle the rubble first.' };
    if (part.condition >= 100) return { ok: false as const, message: 'That subcomponent is already in good condition.' };
    if (this.state.player.inventory[part.material] < 1) {
      return { ok: false as const, message: 'Need 1 ' + part.material + ' to repair ' + part.label + '.' };
    }
    const result = repairConstructionSubcomponent(block, componentId);
    if (!result.ok || !result.material) return { ok: false as const, message: result.reason ?? 'Repair unavailable.' };
    this.state.player.inventory[result.material] -= 1;
    refreshConstructionConnections(this.state.world.blocks);
    return { ok: true as const, condition: result.condition, message: 'Repaired ' + part.label + ' to ' + result.condition + '% · used 1 ' + result.material + '.' };
  }

  /** Repair the nearest damaged component using one unit of its original material. */
  repairNearestConstruction(maxDistance = 4.5) {
    const player = this.state.player;
    const nearest = this.state.world.blocks
      .filter((block) => constructionKindFromId(block.id) && !block.construction?.collapsed && (block.construction?.condition ?? 100) < 100)
      .map((block) => ({ block, distance: Math.hypot(block.x - player.x, block.z - player.z) }))
      .sort((a, b) => a.distance - b.distance)[0];
    if (!nearest || nearest.distance > maxDistance) return { ok: false as const, message: 'No player-built component is close enough to repair.' };
    const kind = constructionKindFromId(nearest.block.id)!;
    const material = CONSTRUCTION_PIECES[kind].material;
    if ((nearest.block.construction?.condition ?? 100) >= 100) {
      return { ok: false as const, message: 'This component is already in good condition.' };
    }
    if (this.state.player.inventory[material] < 1) {
      return { ok: false as const, message: 'Need 1 ' + material + ' to repair this component.' };
    }
    const result = repairConstruction(nearest.block);
    if (!result.ok) return { ok: false as const, message: result.reason ?? 'Repair unavailable.' };
    this.state.player.inventory[material] -= 1;
    refreshConstructionConnections(this.state.world.blocks);
    return { ok: true as const, condition: result.condition, message: 'Repaired component to ' + result.condition + '% · used 1 ' + result.material + '.' };
  }

  /** Queue an action from a player. */
  /** Consume a one-shot request from the physical device assembly workbench. */
  consumeAssemblyWorkbenchRequest(): boolean {
    const requested = this.assemblyWorkbenchRequested;
    this.assemblyWorkbenchRequested = false;
    return requested;
  }

  send(action: Action) {
    switch (action.type) {
      case 'move': {
        const len = Math.hypot(action.dirX, action.dirZ);
        const k = len > 1 ? 1 / len : 1;
        this.wantX = action.dirX * k;
        this.wantZ = action.dirZ * k;
        this.wantRun = action.run;
        break;
      }
      case 'drive':
        this.drive = {
          throttle: clamp(action.throttle, -1, 1),
          steer: clamp(action.steer, -1, 1),
          handbrake: action.handbrake,
        };
        break;
      case 'interact':
        this.wantInteract = true;
        break;
      case 'inspect':
        this.wantInspect = true;
        break;
      case 'survey':
        this.wantSurvey = true;
        break;
      case 'tow':
        this.wantTow = true;
        break;
      case 'circuitSource':
        this.wantCircuitSource = true;
        break;
      case 'circuitTarget':
        this.wantCircuitTarget = true;
        break;
      case 'circuitConnect':
        this.wantCircuitConnect = true;
        break;
      case 'radioTune':
        this.wantRadioTune += action.direction;
        break;
      case 'radioVolume':
        this.wantRadioVolume += action.direction;
        break;
    }
  }

  /** Advance the world by one fixed step (RULES.dt seconds). */
  step() {
    const dt = RULES.dt;
    const s = this.state;

    const gameHours = dt * RULES.gameHoursPerSecond;
    s.clock += gameHours;
    const hourOfDay = ((s.clock % 24) + 24) % 24;
    advanceSettlementWork(s.world, gameHours, hourOfDay);

    this.time += dt;
    this.constructionCheckTime += dt;
    if (this.constructionCheckTime >= 0.5) {
      const elapsed = this.constructionCheckTime;
      this.constructionCheckTime = 0;
      refreshConstructionConnections(s.world.blocks);
      const collapsed = advanceConstructionStability(s.world.blocks, elapsed, 3);
      if (collapsed.length) {
        this.constructionCollapseEvents.push(...collapsed);
        for (const id of collapsed) this.physics.removeConstructionBlock(id);
        this.statics = buildStaticColliders(s.world);
        refreshConstructionConnections(s.world.blocks);
      }
    }
    this.updateGenerator(dt);
    this.devicePowerTime += dt;
    if (this.devicePowerTime >= 1) {
      const elapsed = this.devicePowerTime;
      this.devicePowerTime = 0;
      this.updateDeployedRadios(elapsed);
      this.updateDeployedCameras(elapsed);
      this.updateDeployedRecorders(elapsed);
    }

    if (this.wantInteract) {
      this.wantInteract = false;
      this.interact();
    }
    if (this.wantInspect) {
      this.wantInspect = false;
      this.stripWreckPart();
    }
    if (this.wantSurvey) {
      this.wantSurvey = false;
      this.runLocalSurvey();
    }
    if (this.wantTow) {
      this.wantTow = false;
      this.toggleTow();
    }
    if (this.wantCircuitSource) { this.wantCircuitSource = false; this.cycleCircuitSelection('source'); }
    if (this.wantCircuitTarget) { this.wantCircuitTarget = false; this.cycleCircuitSelection('target'); }
    if (this.wantCircuitConnect) { this.wantCircuitConnect = false; this.connectCircuit(); }
    if (this.wantRadioTune) {
      const direction = Math.sign(this.wantRadioTune) as -1 | 1;
      this.wantRadioTune = 0;
      this.adjustNearestRadio(direction, 0);
    }
    if (this.wantRadioVolume) {
      const direction = Math.sign(this.wantRadioVolume) as -1 | 1;
      this.wantRadioVolume = 0;
      this.adjustNearestRadio(0, direction);
    }

    // Vehicles: controls in, physics step, positions out.
    for (const v of s.world.vehicles) {
      if (v.wreck) continue;
      if (s.tow?.towed === v.id) this.controlTowed(v, dt);
      else this.controlVehicle(v, v.id === s.player.inVehicle ? this.drive : undefined, dt);
    }
    this.physics.step();
    if (s.tow) {
      const a = this.towEye(this.vehicle(s.tow.towing)!, 'rear');
      const b = this.towEye(this.vehicle(s.tow.towed)!, 'front');
      const stretch = Math.hypot(a.x - b.x, a.z - b.z) - (s.tow.length - 0.6);
      s.tow.tension = clamp(stretch / 0.6, 0, 1);
    }
    for (const v of s.world.vehicles) {
      const body = this.physics.bodies.get(v.id);
      if (!body || v.wreck) continue;
      const t = body.translation();
      v.x = t.x;
      v.z = t.z;
      v.rot = bodyYaw(body);
    }

    if (s.player.inVehicle) {
      const v = this.vehicle(s.player.inVehicle)!;
      s.player.x = v.x;
      s.player.z = v.z;
      s.player.rot = v.rot;
      s.player.speed = Math.abs(v.speed ?? 0);
    } else {
      this.walk(dt);
    }
    updateRecruitedSurvivors(s.world, s.player, dt);
    updateSettlementResidents(s.world, hourOfDay, dt);
    this.updateJobs();
  }

  /** Run a local scan and retain the latest 20 records in the save state. */
  private runLocalSurvey() {
    if (this.state.player.inVehicle) return;
    const sequence = this.state.surveys.length + 1;
    const record = performSurvey({
      id: `scan-${Math.floor(this.state.clock * 60)}-${sequence}`,
      instrumentId: HAND_SCANNER.id,
      centre: { x: this.state.player.x, z: this.state.player.z },
      radius: HAND_SCANNER.range,
      resolution: 2,
      gameTime: this.state.clock,
    }, HAND_SCANNER, createSurveyTargets(this.state.world));
    if (record.diagnostics.length) return;
    this.state.surveys.push(record);
    if (this.state.surveys.length > 20) this.state.surveys.splice(0, this.state.surveys.length - 20);
  }
  // ── Walking ───────────────────────────────────────────────
  private walk(dt: number) {
    const s = this.state;
    const p = s.player;

    // Ease velocity towards the wanted velocity.
    const top = this.wantRun ? RULES.runSpeed : RULES.walkSpeed;
    const a = Math.min(1, RULES.accel * dt);
    this.velX += (this.wantX * top - this.velX) * a;
    this.velZ += (this.wantZ * top - this.velZ) * a;

    let nx = p.x + this.velX * dt;
    let nz = p.z + this.velZ * dt;
    const fixed = resolveCircle(nx, nz, RULES.playerRadius, this.obstacles());
    nx = fixed.x;
    nz = fixed.z;

    const b = s.world.bounds;
    nx = clamp(nx, b.minX, b.maxX);
    nz = clamp(nz, b.minZ, b.maxZ);

    p.speed = Math.hypot(nx - p.x, nz - p.z) / dt;
    p.x = nx;
    p.z = nz;

    // Turn the body to face the way you're walking.
    if (Math.hypot(this.wantX, this.wantZ) > 0.1) {
      const target = Math.atan2(this.wantX, this.wantZ);
      const diff = Math.atan2(Math.sin(target - p.rot), Math.cos(target - p.rot));
      p.rot += diff * Math.min(1, RULES.turnRate * dt);
    }
  }

  /** Everything you can bump into on foot, including vehicles where they are now. */
  private obstacles(): Box[] {
    return this.statics.concat(this.state.world.vehicles.map(vehicleBox));
  }

  // ── Driving ───────────────────────────────────────────────
  /**
   * Arcade handling, keyboard-friendly: throttle pushes along the vehicle's nose,
   * the tyres kill most sideways slide, and steering turns like a bicycle model
   * (tighter at low speed, gentler at high speed). Parked vehicles sit on the handbrake.
   */
  private controlVehicle(v: Vehicle, input: DriveInput | undefined, dt: number) {
    const body = this.physics.bodies.get(v.id);
    if (!body) return;
    const m = rigStats(v);

    const rot = bodyYaw(body);
    const fx = Math.sin(rot);
    const fz = Math.cos(rot);
    const rx = -fz; // right-hand side of the vehicle
    const rz = fx;
    const lv = body.linvel();
    let vF = lv.x * fx + lv.z * fz; // forward speed
    let vR = lv.x * rx + lv.z * rz; // sideways slide

    const throttleIn = input ? input.throttle : 0;
    const handbrake = input ? input.handbrake : true;
    // A dead rig won't fire, and one with a missing wheel or seized brakes won't budge.
    const hasFuel = canDrive(v);
    // Pulling another vehicle: heavier, slower, thirstier, and the rope tugs the back about.
    const load = this.towLoad(v);
    const accel = m.accel * load.accel;
    const brake = m.brake * load.brake;
    const top = load.towing ? Math.min(m.topSpeed, RULES.towTopSpeed) : m.topSpeed;

    // Steering wheel eases towards the input, and back to centre when you let go.
    const steerIn = input ? input.steer : 0;
    const cur = v.steer ?? 0;
    const rate = Math.abs(steerIn) > Math.abs(cur) || Math.sign(steerIn) !== Math.sign(cur) ? RULES.steerRate : RULES.steerReturn;
    v.steer = cur + clamp(steerIn - cur, -rate * dt, rate * dt);

    if (!input || !canRoll(v)) {
      // Parked: handbrake on, let bumps shove it a little.
      vF *= 0.85;
      vR *= 0.85;
    } else {
      let a = 0;
      let braking = false;
      if (handbrake) {
        a = -Math.sign(vF) * brake * 1.1;
        braking = true;
      } else if (throttleIn > 0.01) {
        if (vF < -0.3) {
          a = brake * throttleIn; // pressing forward while rolling back = brake
          braking = true;
        } else if (hasFuel) {
          a = accel * throttleIn * Math.max(0, 1 - vF / top);
        }
      } else if (throttleIn < -0.01) {
        if (vF > 0.3) {
          a = brake * throttleIn; // brake
          braking = true;
        } else if (hasFuel) {
          a = accel * 0.6 * throttleIn * Math.max(0, 1 + vF / m.reverseSpeed); // reverse
        }
      } else {
        a = -Math.sign(vF) * RULES.coastDecel;
        braking = true;
      }
      const nextF = vF + a * dt;
      // Brakes stop you; they never push you backwards.
      vF = braking && Math.sign(nextF) !== Math.sign(vF) ? 0 : nextF;

      // Axle grip now comes from each tyre's condition and fit. A weak front axle
      // washes wide; a weak rear axle is less stable under steering and braking.
      const lateralGrip = handbrake
        ? m.frontGrip * 0.55 + m.rearGrip * 0.08
        : m.frontGrip * 0.35 + m.rearGrip * 0.65;
      vR *= 1 - Math.max(0.12, Math.min(0.92, lateralGrip));

      // Fuel: about one can per 15 minutes with your foot down.
      if (hasFuel && Math.abs(throttleIn) > 0.01 && !handbrake) {
        v.fuel = Math.max(0, (v.fuel ?? 0) - RULES.fuelPerSecond * m.thirst * load.fuel * Math.abs(throttleIn) * dt);
      }
    }

    // Bicycle-model turning. Less lock at speed so it stays steady on the A-road.
    const speedSteer = v.steer * m.maxSteer / (1 + Math.abs(vF) / 9);
    const axleBalance = Math.max(0.72, Math.min(1.28, Math.sqrt(m.frontGrip / Math.max(0.15, m.rearGrip))));
    const frontAuthority = Math.max(0.58, Math.min(1, m.frontGrip / 0.82));
    const lock = speedSteer * frontAuthority;
    const yawRate = ((-vF * Math.tan(lock)) / m.wheelbase) * axleBalance;
    const av = body.angvel().y;
    body.setAngvel({ x: 0, y: av + (yawRate - av) * load.steerHold, z: 0 }, true);
    body.setLinvel({ x: fx * vF + rx * vR, y: 0, z: fz * vF + rz * vR }, true);
    v.speed = vF;
  }

  // ── Interacting ───────────────────────────────────────────
  private interact() {
    const p = this.state.player;
    if(this.activeConversation){this.advanceConversation();return;}
    if (!p.inVehicle) {
      const object = this.nearestWorldObject();
      if (object) {
        if(object.deployedRecorder){object.deployedRecorder.powered=!object.deployedRecorder.powered;object.deployedRecorder.state=object.deployedRecorder.powered?'online':'offline';return;}
        if(object.deployedSwitch){
          const sw=object.deployedSwitch;
          if(sw.powered){sw.powered=false;sw.state='offline';return;}
          if(!object.opened){object.opened=true;return;}
          object.opened=false;
          sw.powered=object.components.length===5&&object.components.every(part=>!part.recovered&&part.condition>=0.2&&part.faults.length===0);
          sw.state=sw.powered?'online':'fault';
          return;
        }
        if(object.deployedCamera){object.deployedCamera.powered=!object.deployedCamera.powered;if(!object.deployedCamera.powered){object.deployedCamera.state='offline';object.deployedCamera.detectedTargets=[];object.deployedCamera.detectionCount=0;}return;}
        if (object.deployedRadio) {
          object.deployedRadio.powered = !object.deployedRadio.powered;
          if (!object.deployedRadio.powered) {
            object.deployedRadio.state = 'unpowered';
            object.deployedRadio.stationName = null;
            object.deployedRadio.signalQuality = 0;
            object.deployedRadio.audioLevel = 0;
          }
          return;
        }
        object.opened = !object.opened;
        return;
      }
      const pile = this.nearestSalvage();
      if (pile) {
        // Salvage is handled piece by piece: each interaction is a deliberate
        // pickup, rather than silently transferring an entire stockpile.
        p.inventory[pile.kind] += 1;
        pile.amount = Math.max(0, pile.amount - 1);
        pile.depleted = pile.amount === 0;
        return;
      }
      if(this.startConversation())return;
      if (this.useElectronicsBench()) return;
      if (this.useGenerator()) return;
      if (this.useAssemblyWorkbench()) return;
      if (this.useWorkbench()) return;
    }
    if (p.inVehicle) {
      const v = this.vehicle(p.inVehicle)!;
      if (Math.abs(v.speed ?? 0) > RULES.exitSpeed) return;
      const spot = this.exitSpot(v);
      if (!spot) return;
      p.inVehicle = undefined;
      p.x = spot.x;
      p.z = spot.z;
      this.velX = 0;
      this.velZ = 0;
      this.drive = { throttle: 0, steer: 0, handbrake: false };
      return;
    }
    const v = this.nearestDrivable();
    if (v) {
      p.inVehicle = v.id;
      this.drive = { throttle: 0, steer: 0, handbrake: false };
    }
  }

  private nearestGenerator(): Station | undefined {
    const p = this.state.player;
    let best: Station | undefined;
    let bestD = 1.9;
    for (const station of this.state.world.stations) {
      if (station.kind !== 'generator') continue;
      const d = Math.hypot(p.x - station.x, p.z - station.z);
      if (d < bestD) { best = station; bestD = d; }
    }
    return best;
  }

  private nearbyChargeableDevice() {
    const station = this.nearestGenerator();
    if (!station) return undefined;
    return this.state.world.objects
      .filter((object) =>
        (!!object.deployedRadio && !object.deployedRadio.powered && object.deployedRadio.battery.charge < 0.999) ||
        (!!object.deployedCamera && !object.deployedCamera.powered && object.deployedCamera.battery.charge < 0.999) ||
        (!!object.deployedRecorder && !object.deployedRecorder.powered && object.deployedRecorder.battery.charge < 0.999))
      .map((object) => ({ object, distance: Math.hypot(object.x - station.x, object.z - station.z) }))
      .filter((item) => item.distance <= 3)
      .sort((a, b) => a.distance - b.distance)[0]?.object;
  }

  private useGenerator(): boolean {
    if (!this.nearestGenerator()) return false;
    const generator = this.state.generator;
    if (generator.running) {
      generator.running = false;
      return true;
    }
    const battery = this.state.circuit.components.find((part) => part.kind === 'battery');
    const device = this.nearbyChargeableDevice();
    if ((!battery || (battery.charge ?? 1) >= 1) && !device) return true;
    if (generator.fuelHours <= 0) {
      if (this.state.player.inventory.fuel < 1) return true;
      this.state.player.inventory.fuel--;
      generator.fuelHours += 2;
    }
    generator.running = true;
    return true;
  }

  private updateGenerator(dt: number) {
    const gameHours = dt * RULES.gameHoursPerSecond;
    const wasRunning = this.state.generator.running;
    const battery = this.state.circuit.components.find((part) => part.kind === 'battery');
    advanceGenerator(this.state.generator, battery, gameHours, this.state.circuit.lastTest?.status === 'powered');
    if (wasRunning) {
      const device = this.nearbyChargeableDevice();
      if (device?.deployedRadio) device.deployedRadio.battery.charge = Math.min(1, device.deployedRadio.battery.charge + gameHours * 0.5);
      else if (device?.deployedCamera) device.deployedCamera.battery.charge = Math.min(1, device.deployedCamera.battery.charge + gameHours * 0.5);
      else if (device?.deployedRecorder) device.deployedRecorder.battery.charge = Math.min(1, device.deployedRecorder.battery.charge + gameHours * 0.5);
    }
    if (battery && (battery.charge ?? 1) < 0.05 && this.state.circuit.lastTest?.status === 'powered') {
      this.state.circuit.lastTest = testCircuit(this.state.circuit, this.state.clock);
    }
  }

  private generatorHint(): string | undefined {
    if (!this.nearestGenerator()) return undefined;
    const generator = this.state.generator;
    const battery = this.state.circuit.components.find((part) => part.kind === 'battery');
    const device = this.nearbyChargeableDevice();
    if (generator.running) return `Stop generator (${generator.fuelHours.toFixed(1)} in-game hours fuel remaining)`;
    if (!battery && !device) return 'Fit a battery at the electronics bench before charging';
    if (battery && (battery.charge ?? 1) >= 0.999 && !device) return 'Generator idle: circuit battery is fully charged';
    if (generator.fuelHours <= 0 && this.state.player.inventory.fuel < 1) return 'Generator: collect a fuel can';
    const target = device?.deployedRadio ? 'radio' : device?.deployedCamera ? 'camera' : device?.deployedRecorder ? 'recorder' : '';
    const charge = device?.deployedRadio?.battery.charge ?? device?.deployedCamera?.battery.charge ?? device?.deployedRecorder?.battery.charge;
    return device && target ? `Start generator to charge nearby ${target} (${Math.round((charge ?? 0) * 100)}% battery)` : `Start generator (${generator.fuelHours.toFixed(1)} hours stored)`;
  }

  private nearestElectronicsBench(): Station | undefined {
    const p = this.state.player;
    let best: Station | undefined;
    let bestD = 1.9;
    for (const station of this.state.world.stations) {
      if (station.kind !== 'electronicsBench') continue;
      const d = Math.hypot(p.x - station.x, p.z - station.z);
      if (d < bestD) { best = station; bestD = d; }
    }
    return best;
  }

  private useElectronicsBench(): boolean {
    if (!this.nearestElectronicsBench()) return false;
    const board = this.state.circuit;
    const selected = board.components[board.sourceIndex];
    if (board.components.length === CIRCUIT_BUILD_ORDER.length && selected?.kind === 'switch') {
      selected.closed = !selected.closed;
      board.lastTest = undefined;
      return true;
    }
    if (board.components.length === CIRCUIT_BUILD_ORDER.length && selected?.kind === 'fuse' && selected.condition < 0.1) {
      if (this.state.player.inventory.components < 1) return true;
      this.state.player.inventory.components--;
      selected.condition = 1;
      board.lastTest = undefined;
      return true;
    }
    if (board.components.length === CIRCUIT_BUILD_ORDER.length && selected?.kind === 'resistor') {
      const values = [47, 470, 1000];
      const index = values.indexOf(selected.resistanceOhms ?? 470);
      selected.resistanceOhms = values[(index + 1) % values.length];
      board.lastTest = undefined;
      return true;
    }
    const next = CIRCUIT_BUILD_ORDER.find((kind) => !board.components.some((part) => part.kind === kind));
    if (!next || this.state.player.inventory.components < CIRCUIT_COMPONENTS[next].cost) return true;
    this.state.player.inventory.components -= CIRCUIT_COMPONENTS[next].cost;
    const item = { id: `circuit-${next}`, kind: next, condition: 1, ...(next === 'battery' ? { charge: 1 } : {}), ...(next === 'resistor' ? { resistanceOhms: 470 } : {}), ...(next === 'switch' ? { closed: false } : {}) };
    board.components.push(item);
    board.sourceIndex = board.components.length - 1;
    board.targetIndex = board.components.length > 1 ? board.components.length - 2 : 0;
    board.lastTest = undefined;
    return true;
  }

  private cycleCircuitSelection(which: 'source' | 'target') {
    if (!this.nearestElectronicsBench()) return;
    const board = this.state.circuit;
    if (!board.components.length) return;
    if (which === 'source') board.sourceIndex = (board.sourceIndex + 1) % board.components.length;
    else board.targetIndex = (board.targetIndex + 1) % board.components.length;
  }

  private connectCircuit() {
    if (!this.nearestElectronicsBench()) return;
    const board = this.state.circuit;
    if (connectCircuitComponents(board)) board.lastTest = undefined;
    else board.lastTest = {
      status: 'open',
      message: 'No connection made: choose two different components with free terminals',
      voltage: 0,
      testedAt: this.state.clock,
    };
  }

  private testElectronicsBench(): boolean {
    if (!this.nearestElectronicsBench()) return false;
    this.state.circuit.lastTest = testCircuit(this.state.circuit, this.state.clock);
    return true;
  }

  private electronicsHint(): Hint[] {
    if (!this.nearestElectronicsBench()) return [];
    const board = this.state.circuit;
    const source = board.components[board.sourceIndex];
    const target = board.components[board.targetIndex];
    const result: Hint[] = [
      { control: 'interact', text: board.components.length < CIRCUIT_BUILD_ORDER.length ? `Fit next component (parts stock: ${this.state.player.inventory.components})` : source?.kind === 'switch' ? `Toggle switch (${source.closed ? 'closed' : 'open'})` : source?.kind === 'fuse' && source.condition < 0.1 ? `Replace blown fuse (parts stock: ${this.state.player.inventory.components})` : source?.kind === 'resistor' ? `Change resistor value (${source.resistanceOhms ?? 470} Ω)` : 'Select switch, fuse or resistor with Q' },
    ];
    if (board.components.length) {
      result.push({ control: 'circuitSource', text: `Source: ${source?.kind ?? 'none'}` });
      result.push({ control: 'circuitTarget', text: `Target: ${target?.kind ?? 'none'}` });
      result.push({ control: 'circuitConnect', text: 'Connect / disconnect selected pair' });
    }
    result.push({ control: 'inspect', text: board.lastTest?.message ?? 'Test circuit continuity and polarity' });
    return result;
  }

  /** Fit, swap or remove recovered modules and small service parts. */
  private useWorkbench(): boolean {
    const p = this.state.player;
    const station = this.nearestWorkbench();
    if (!station) return false;
    let target: Vehicle | undefined;
    let best = 4.5;
    for (const v of this.state.world.vehicles) {
      if (v.wreck || v.owner !== 'player') continue;
      const d = distanceToBox(station.x, station.z, vehicleBox(v));
      if (d < best) { target = v; best = d; }
    }
    if (!target) return false;

    // Major modules are handled first. The recovered wheel remembers its corner.
    if (p.inventory.modules.length) {
      const item = p.inventory.modules[0];
      const ref = item.ref;
      const slot = MODULES[ref.def].slot;
      if (slot === 'frame') return false; // Frames are structural foundations, not loose modules.
      let previous: typeof ref | null | undefined;
      if (slot === 'engine') {
        previous = target.engine;
        target.engine = { ...ref };
      } else if (slot === 'drivetrain') {
        previous = target.drivetrain;
        target.drivetrain = { ...ref };
      } else if (slot === 'body') {
        previous = target.body;
        target.body = { ...ref };
      } else if (slot === 'wheel') {
        const index = item.wheelIndex ?? target.wheels.findIndex((wheel) => !wheel);
        const wheelIndex = index >= 0 ? index : 0;
        previous = target.wheels[wheelIndex];
        target.wheels[wheelIndex] = { ...ref };
        if (previous) p.inventory.modules.push({ ref: { ...previous }, wheelIndex: wheelIndex as 0 | 1 | 2 | 3 });
      }
      if (slot !== 'wheel' && previous) p.inventory.modules.push({ ref: { ...previous } });
      p.inventory.modules.shift();
      target.rev++;
      return true;
    }

    // A recovered service part is fitted into its matching slot. If occupied,
    // the old part returns to inventory, making the bench a real swap point.
    if (p.inventory.parts.length) {
      const part = p.inventory.parts[0];
      const slot = PARTS[part.def].slot;
      const previous = target.parts[slot];
      if (previous) p.inventory.parts.push({ ...previous });
      target.parts[slot] = { ...part };
      p.inventory.parts.shift();
      target.rev++;
      return true;
    }

    // With no recovered item selected, remove small service parts first.
    const slots = ['battery', 'exhaust', 'brakePads', 'caliper'] as const;
    for (const slot of slots) {
      const part = target.parts[slot];
      if (!part) continue;
      p.inventory.parts.push({ ...part });
      target.parts[slot] = null;
      target.rev++;
      return true;
    }
    // Major modules can then be stripped individually, with wheel positions preserved.
    for (const i of [0, 1, 2, 3] as const) {
      const wheel = target.wheels[i];
      if (!wheel) continue;
      p.inventory.modules.push({ ref: { ...wheel }, wheelIndex: i });
      target.wheels[i] = null;
      target.rev++;
      return true;
    }
    for (const slot of ['engine', 'drivetrain', 'body'] as const) {
      const module = target[slot];
      if (!module) continue;
      p.inventory.modules.push({ ref: { ...module } });
      target[slot] = null;
      target.rev++;
      return true;
    }
    return false;
  }

  private nearestWorkbench(): Station | undefined {
    const p = this.state.player;
    let best: Station | undefined;
    let bestD = 1.9;
    for (const station of this.state.world.stations) {
      if (station.kind !== 'workbench') continue;
      const d = Math.hypot(p.x - station.x, p.z - station.z);
      if (d < bestD) { best = station; bestD = d; }
    }
    return best;
  }

  private nearestDeviceWorkbench(): Station | undefined {
    const p = this.state.player;
    let best: Station | undefined;
    let bestD = 1.9;
    for (const station of this.state.world.stations) {
      if (station.kind !== 'deviceWorkbench') continue;
      const d = Math.hypot(p.x - station.x, p.z - station.z);
      if (d < bestD) { best = station; bestD = d; }
    }
    return best;
  }

  private useAssemblyWorkbench(): boolean {
    if (!this.nearestDeviceWorkbench()) return false;
    this.assemblyWorkbenchRequested = true;
    return true;
  }

  private workbenchHint(): string | undefined {
    const station = this.nearestWorkbench();
    if (!station) return undefined;
    const target = this.state.world.vehicles
      .filter((v) => !v.wreck && v.owner === 'player')
      .map((v) => ({ v, d: distanceToBox(station.x, station.z, vehicleBox(v)) }))
      .filter((x) => x.d < 4.5)
      .sort((a, b) => a.d - b.d)[0]?.v;
    if (!target) return 'Open device assembly workbench';
    const module = this.state.player.inventory.modules[0];
    if (module) return `Fit or swap ${MODULES[module.ref.def].name} on ${called(target)}`;
    const part = this.state.player.inventory.parts[0];
    if (part) return `Fit or swap ${PARTS[part.def].name} on ${called(target)}`;
    const serviceSlot = (['battery', 'exhaust', 'brakePads', 'caliper'] as const).find((key) => !!target.parts[key]);
    if (serviceSlot) return `Remove ${PARTS[target.parts[serviceSlot]!.def].name} from ${called(target)}`;
    const wheel = target.wheels.find(Boolean);
    if (wheel) return `Remove ${MODULES[wheel.def].name} from ${called(target)}`;
    for (const slot of ['engine', 'drivetrain', 'body'] as const) {
      const item = target[slot];
      if (item) return `Remove ${MODULES[item.def].name} from ${called(target)}`;
    }
    return 'Workbench: no removable components fitted';
  }

  /** Where you step out: the driver's door (right-hand drive), else the other side, else behind. */
  private exitSpot(v: Vehicle) {
    const m = rigStats(v);
    const fx = Math.sin(v.rot);
    const fz = Math.cos(v.rot);
    const rx = -fz;
    const rz = fx;
    const side = m.width / 2 + 0.6;
    const ends = m.length / 2 + 0.6;
    const tries = [
      { x: v.x + rx * side + fx * 0.6, z: v.z + rz * side + fz * 0.6 },
      { x: v.x - rx * side + fx * 0.6, z: v.z - rz * side + fz * 0.6 },
      { x: v.x - fx * ends, z: v.z - fz * ends },
      { x: v.x + fx * ends, z: v.z + fz * ends },
    ];
    const obstacles = this.obstacles();
    for (const t of tries) {
      const r = resolveCircle(t.x, t.z, RULES.playerRadius, obstacles);
      if (Math.hypot(r.x - t.x, r.z - t.z) < 0.05) return t;
    }
    return undefined;
  }

  /** Recover one reusable module or small part from the nearest wreck. */
  private stripWreckPart() {
    const p = this.state.player;
    if (p.inVehicle) return;
    const object = this.nearestWorldObject();
    if(object?.deployedRecorder){const d=object.deployedRecorder,recovered=object.components.map(v=>({...structuredClone(v),recovered:true,interfaces:[...v.interfaces],faults:[...v.faults]}));if(p.inventory.recoveredComponents.length+recovered.length>500||p.inventory.parts.length>=100)return;p.inventory.recoveredComponents.push(...recovered);p.inventory.parts.push({def:d.battery.def,condition:d.battery.condition,charge:d.battery.charge});this.state.world.objects=this.state.world.objects.filter(v=>v.id!==object.id);return;}
    if(object?.deployedCamera){const c=object.deployedCamera,recovered=object.components.map(v=>({...structuredClone(v),recovered:true,interfaces:[...v.interfaces],faults:[...v.faults]}));if(p.inventory.recoveredComponents.length+recovered.length>500||p.inventory.parts.length>=100)return;p.inventory.recoveredComponents.push(...recovered);p.inventory.parts.push({def:c.battery.def,condition:c.battery.condition,charge:c.battery.charge});this.state.world.objects=this.state.world.objects.filter(v=>v.id!==object.id);return;}
    if (object?.deployedRadio) {
      const radio = object.deployedRadio;
      const recovered = object.components.map((component) => ({
        ...structuredClone(component), recovered: true,
        interfaces: [...component.interfaces], faults: [...component.faults],
      }));
      if (p.inventory.recoveredComponents.length + recovered.length > 500 ||
          p.inventory.parts.length >= 100) return;
      p.inventory.recoveredComponents.push(...recovered);
      p.inventory.parts.push({
        def: radio.battery.def, condition: radio.battery.condition, charge: radio.battery.charge,
      });
      this.state.world.objects = this.state.world.objects.filter((item) => item.id !== object.id);
      return;
    }
    if (object?.opened) {
      const component = object.components.find((part) => !part.recovered);
      if (component) {
        component.recovered = true;
        p.inventory.recoveredComponents.push({ ...component, interfaces: [...component.interfaces], faults: [...component.faults] });
        object.dismantled = object.components.every((part) => part.recovered);
      }
      return;
    }
    if (this.testElectronicsBench()) return;
    const wreck = this.nearestWreck();
    if (!wreck) return;

    // Wheels retain their original corner so they can be fitted back where they came from.
    const wheelSlots = [0, 1, 2, 3] as const;
    for (const index of wheelSlots) {
      const wheel = wreck.wheels[index];
      if (!wheel) continue;
      p.inventory.modules.push({ ref: { ...wheel }, wheelIndex: index });
      wreck.wheels[index] = null;
      wreck.rev++;
      return;
    }
    for (const slot of ['engine', 'drivetrain', 'body'] as const) {
      const module = wreck[slot];
      if (!module) continue;
      p.inventory.modules.push({ ref: { ...module } });
      wreck[slot] = null;
      wreck.rev++;
      return;
    }
    const slots = ['battery', 'exhaust', 'brakePads', 'caliper'] as const;
    for (const slot of slots) {
      const part = wreck.parts[slot];
      if (!part) continue;
      p.inventory.parts.push({ ...part });
      wreck.parts[slot] = null;
      wreck.rev++;
      return;
    }
  }

  /** Nearest wreck close enough to work on by hand. */
  private nearestWreck(): Vehicle | undefined {
    const p = this.state.player;
    let best: Vehicle | undefined;
    let bestD = 2.2;
    for (const v of this.state.world.vehicles) {
      if (!v.wreck) continue;
      const d = distanceToBox(p.x, p.z, vehicleBox(v));
      if (d < bestD) { best = v; bestD = d; }
    }
    return best;
  }

  /** Nearest intact or partially dismantled world object within reach. */
  private nearestNpc(): Npc | undefined {
    const p=this.state.player;
    let best:Npc|undefined,bestDistance=2.35;
    for(const npc of this.state.world.npcs){
      const distance=Math.hypot(p.x-npc.x,p.z-npc.z);
      if(distance<bestDistance){best=npc;bestDistance=distance;}
    }
    return best;
  }

  /** Read the current short conversation for the HUD without exposing mutable state. */
  getConversation() {
    if(!this.activeConversation)return undefined;
    const npc=this.state.world.npcs.find(person=>person.id===this.activeConversation?.npcId);
    if(!npc){this.activeConversation=undefined;return undefined;}
    const lines=npc.dialogue?.length?npc.dialogue:[npc.name+' has nothing more to add right now.'];
    return {npcId:npc.id,name:npc.name,role:npc.role,text:lines[Math.min(this.activeConversation.lineIndex,lines.length-1)],lineIndex:this.activeConversation.lineIndex,total:lines.length,populationOrigin:npc.populationOrigin,recruitmentStatus:npc.recruitmentStatus};
  }

  dismissConversation(){this.activeConversation=undefined;}

  getRecruitmentInfo(npcId: string) {
    const npc = this.state.world.npcs.find((person) => person.id === npcId);
    if (!npc || npc.populationOrigin !== 'generated') return undefined;
    const recruitedCount = this.state.world.npcs.filter((person) => person.populationOrigin === 'generated' && person.recruitmentStatus === 'recruited').length;
    return { eligible: npc.recruitmentStatus === 'unrecruited' && recruitedCount < MAX_RECRUITED_SURVIVORS, recruited: npc.recruitmentStatus === 'recruited', recruitedCount, capacity: MAX_RECRUITED_SURVIVORS };
  }

  recruitNpc(npcId: string) {
    const result = recruitSurvivor(this.state.world, this.state.player, npcId);
    if (result.ok) this.activeConversation = undefined;
    return result;
  }

  foundSettlement(name: string) { return foundSettlement(this.state.world, this.state.player, this.state.clock, name); }
  buildSettlementShelter(settlementId: string) { return buildSettlementShelter(this.state.world, this.state.player, settlementId); }
  assignSurvivorToSettlement(settlementId: string, npcId: string) { return assignSurvivorToSettlement(this.state.world, this.state.player, settlementId, npcId); }
  transferSettlementSupplies(settlementId: string, direction: 'deposit' | 'withdraw') { return transferSettlementSupplies(this.state.world, this.state.player, settlementId, direction); }
  setSettlementResidentDuty(settlementId: string, npcId: string, duty: 'idle' | 'mechanic' | 'builder') { return setSettlementResidentDuty(this.state.world, this.state.player, settlementId, npcId, duty); }
  startSettlementWorkOrder(settlementId: string, kind: 'fabricate_components' | 'expand_storage') { return startSettlementWorkOrder(this.state.world, this.state.player, settlementId, kind); }

  getJobOfferForNpc(npcId:string){
    return getJobOffer(this.state.jobs??[],npcId);
  }

  acceptJob(jobId:string){
    const next=acceptJobState(this.state.jobs??[],jobId,this.state.clock);
    if(!next)return{ok:false as const,message:'That job is no longer available.'};
    this.state.jobs=next;
    return{ok:true as const,message:'Job accepted. '+(jobId==='tomasz-recovery'?"Tow Tomasz's cab into your yard to complete the recovery.":'Check your job tracker for the next objective.')};
  }

  getJobTracker(){
    const jobs=this.state.jobs??[];
    const active=jobs.find(job=>job.status==='active');
    if(active&&active.id==='tomasz-recovery')return{status:'active' as const,title:"Tomasz's stranded cab",objective:'Tow Tomasz\'s cab into your yard with your van still attached.',reward:'4 scrap · 2 components'};
    const completed=jobs.find(job=>job.status==='completed'&&job.id==='tomasz-recovery');
    if(completed)return{status:'completed' as const,title:'Recovery complete',objective:"Tomasz's cab is safely back in your yard.",reward:'Reward delivered · 4 scrap · 2 components'};
    return undefined;
  }

  private updateJobs(){
    const result=evaluateJobs(this.state.jobs??[],this.state.world,this.state.tow,this.state.clock);
    this.state.jobs=result.jobs;
    for(const job of result.completed){
      this.state.player.inventory.scrap+=job.reward.scrap;
      this.state.player.inventory.components+=job.reward.components;
    }
  }

  private advanceConversation(){
    const conversation=this.getConversation();
    if(!conversation){this.activeConversation=undefined;return;}
    const npc=this.state.world.npcs.find(person=>person.id===conversation.npcId);
    if(!npc||Math.hypot(this.state.player.x-npc.x,this.state.player.z-npc.z)>3.5){this.activeConversation=undefined;return;}
    if(conversation.lineIndex+1>=conversation.total)this.activeConversation=undefined;
    else this.activeConversation!.lineIndex++;
  }

  private startConversation():boolean {
    const npc=this.nearestNpc();
    if(!npc)return false;
    this.activeConversation={npcId:npc.id,lineIndex:0};
    return true;
  }

  private nearestWorldObject(): WorldObjectInstance | undefined {
    const p = this.state.player;
    let best: WorldObjectInstance | undefined;
    let bestD = 1.7;
    for (const object of this.state.world.objects ?? []) {
      if (object.dismantled) continue;
      const d = Math.hypot(p.x - object.x, p.z - object.z);
      if (d < bestD) { best = object; bestD = d; }
    }
    return best;
  }

  /** Nearest uncollected resource pile within arm's reach. */
  private nearestSalvage() {
    const p = this.state.player;
    let best: SalvagePile | undefined;
    let bestD = 1.8;
    for (const pile of this.state.world.salvage) {
      if (pile.depleted || pile.amount <= 0) continue;
      const d = Math.hypot(p.x - pile.x, p.z - pile.z);
      if (d < bestD) { best = pile; bestD = d; }
    }
    return best;
  }

  private nearestDrivable(): Vehicle | undefined {
    const p = this.state.player;
    let best: Vehicle | undefined;
    let bestD = RULES.reachVehicle;
    for (const v of this.state.world.vehicles) {
      if (v.owner !== 'player' || v.wreck) continue;
      const d = distanceToBox(p.x, p.z, vehicleBox(v));
      if (d < bestD) {
        best = v;
        bestD = d;
      }
    }
    return best;
  }

  vehicle(id: string): Vehicle | undefined {
    return this.state.world.vehicles.find((v) => v.id === id);
  }

  /** What each key would do right now (for the HUD prompts). */
  hints(): Hint[] {
    const out: Hint[] = [];
    const p = this.state.player;
    if(this.activeConversation){
      const conversation=this.getConversation();
      if(conversation){out.push({control:'interact',text:(conversation.lineIndex+1>=conversation.total?'Finish conversation with ':'Continue talking to ')+conversation.name+' · '+(conversation.lineIndex+1)+'/'+conversation.total});return out;}
    }
    if (!p.inVehicle) {
      const object = this.nearestWorldObject();
      if(object?.deployedSwitch){
        const sw=object.deployedSwitch;
        out.push({control:'interact',text:(sw.powered?'Switch network bridge off':object.opened?'Close housing and test bridge':'Open switch housing')+' · '+sw.state.toUpperCase()+' · '+sw.portCount+' ports · '+sw.relayRangeMetres+' m bridge range'});
        if(object.opened){
          const next=object.components.find(part=>!part.recovered);
          out.push({control:'inspect',text:next?'Recover '+next.name+' · '+Math.round(next.condition*100)+'% condition'+(next.faults.length?' · faults: '+next.faults.join(', '):''):'Switch fully dismantled'});
        }else out.push({control:'inspect',text:'Switch the bridge off and open its housing before recovering components'});
        return out;
      }
      if(object?.deployedRecorder){
        const d=object.deployedRecorder,b=Math.round(d.battery.charge*100),cameras=this.recorderCameras(object.id),station=this.nearestGenerator(),charging=!d.powered&&this.state.generator.running&&!!station&&Math.hypot(object.x-station.x,object.z-station.z)<=3;
        out.push({control:'interact',text:(d.powered?'Switch recorder off':'Switch recorder on')+' · '+d.state.toUpperCase()+' · battery '+b+'% · '+cameras.length+' camera(s) on network'+(charging?' · CHARGING':'')});
        out.push({control:'inspect',text:'Pick up recorder and recover its components and battery'});
        if(d.powered&&d.state==='online'&&cameras.length)out.push({control:'cameraView',text:'Open remote CCTV console'});
        return out;
      }
      if(object?.deployedCamera){
        const c=object.deployedCamera,b=Math.round(c.battery.charge*100),targets=c.detectedTargets.length?c.detectedTargets.join(', '):'no targets in view';
        const station=this.nearestGenerator(),charging=!c.powered&&this.state.generator.running&&!!station&&Math.hypot(object.x-station.x,object.z-station.z)<=3;
        out.push({control:'interact',text:(c.powered?'Switch camera off':'Switch camera on')+' · '+c.state.toUpperCase()+' · battery '+b+'% · '+targets+(charging?' · CHARGING':'')});
        out.push({control:'inspect',text:'Pick up camera and recover its components and battery'});
        if(c.powered&&c.state==='online')out.push({control:'cameraView',text:'Open live camera feed'});
        return out;
      }
      if (object?.deployedRadio) {
        const radio = object.deployedRadio;
        const battery = Math.round(radio.battery.charge * 100);
        const reception = radio.stationName ? radio.stationName + ' · ' + radio.frequencyMHz.toFixed(1) + ' MHz' : radio.state.toUpperCase();
        const generator = this.nearestGenerator();
        const charging = !radio.powered && this.state.generator.running && !!generator
          && Math.hypot(object.x - generator.x, object.z - generator.z) <= 3;
        const performance = 'signal ' + Math.round(radio.signalQuality * 100) + '% · output ' + Math.round(radio.audioLevel * 100) + '%';
        out.push({ control: 'interact', text: (radio.powered ? 'Switch radio off' : 'Switch radio on') + ' · ' + reception + ' · ' + performance + ' · battery ' + battery + '%' + (charging ? ' · CHARGING' : '') });
        out.push({ control: 'inspect', text: 'Pick up radio and recover its components and battery' });
        out.push({ control: 'radioTuneDown', text: 'Tune down 0.1 MHz' });
        out.push({ control: 'radioTuneUp', text: 'Tune up 0.1 MHz' });
        out.push({ control: 'radioVolumeDown', text: 'Lower volume 5%' });
        out.push({ control: 'radioVolumeUp', text: 'Raise volume 5%' });
        return out;
      }
      if (object) {
        const next = object.components.find((part) => !part.recovered);
        out.push({ control: 'interact', text: object.opened ? `Close ${object.name}` : `Open ${object.name} for inspection (${Math.round(object.condition * 100)}% condition)` });
        if (object.opened) {
          const faults = next?.faults.length ? ` · faults: ${next.faults.join(', ')}` : ' · no detected fault';
          const interfaces = next?.interfaces.length ? ` · interfaces: ${next.interfaces.join(', ')}` : '';
          out.push({ control: 'inspect', text: next ? `Recover ${next.name} · ${next.material} · ${Math.round(next.condition * 100)}%${faults}${interfaces}` : `${object.name} is fully dismantled` });
        }
        return out;
      }
      const pile = this.nearestSalvage();
      if (pile) {
        out.push({
          control: 'interact',
          text: `Collect 1 ${pile.kind === 'cables' ? 'Ethernet patch lead' : pile.kind} (${pile.amount} remaining)`,
        });
        return out;
      }
      const npc=this.nearestNpc();
      if(npc){out.push({control:'interact',text:'Talk to '+npc.name+' · '+npc.role});return out;}
    }
    if (p.inVehicle) {
      const v = this.vehicle(p.inVehicle)!;
      if (Math.abs(v.speed ?? 0) > RULES.exitSpeed) out.push({ control: 'interact', text: 'Stop to get out' });
      else out.push({ control: 'interact', text: this.exitSpot(v) ? 'Get out' : 'No room to get out' });
      return out;
    }
    const electronics = this.electronicsHint();
    if (electronics.length) return electronics;
    const generator = this.generatorHint();
    if (generator) { out.push({ control: 'interact', text: generator }); return out; }
    if (this.nearestDeviceWorkbench()) {
      out.push({ control: 'interact', text: 'Open recovered-device assembly workbench' });
      return out;
    }
    const bench = this.workbenchHint();
    if (bench) { out.push({ control: 'interact', text: bench }); return out; }
    const v = this.nearestDrivable();
    if (v) out.push({ control: 'interact', text: `Get in ${called(v)}` });
    const wreck = this.nearestWreck();
    if (wreck) {
      const hasModule = !!wreck.engine || !!wreck.drivetrain || !!wreck.body || wreck.wheels.some(Boolean);
      const hasPart = ['battery', 'exhaust', 'brakePads', 'caliper'].some((slot) => !!wreck.parts[slot as 'battery' | 'exhaust' | 'brakePads' | 'caliper']);
      if (hasModule || hasPart) out.push({ control: 'inspect', text: `Recover a component from ${called(wreck)}` });
      else out.push({ control: 'inspect', text: `${called(wreck)} has no recoverable components` });
    }
    const tow = this.towOption();
    if (tow) out.push({ control: 'tow', text: tow.text });
    return out;
  }

  // ── Towing ────────────────────────────────────────────────
  /** World position of a vehicle's front or rear tow eye. */
  towEye(v: Vehicle, end: 'front' | 'rear') {
    const half = rigStats(v).length / 2 + 0.05;
    const s = end === 'front' ? half : -half;
    return { x: v.x + Math.sin(v.rot) * s, z: v.z + Math.cos(v.rot) * s };
  }

  /** How towing changes a vehicle's handling. */
  private towLoad(v: Vehicle) {
    const tow = this.state.tow;
    if (!tow || tow.towing !== v.id) return { towing: false, accel: 1, brake: 1, fuel: 1, steerHold: 0.6 };
    // The physics engine already makes the rope drag on the van (a heavy lorry cab
    // pulls back much harder than a Kestrel), so engine and brakes stay as they are.
    return {
      towing: true,
      accel: 1,
      brake: 1,
      fuel: RULES.towFuelFactor,
      // Hold on to more of whatever the rope does to the van's back end: that's the twitch.
      steerHold: 0.3,
    };
  }

  /**
   * The towed car has nobody driving it hard: its front wheels follow the rope (a step behind,
   * so it wanders), it sways a little at speed, and its driver brakes when the rope goes slack
   * so it doesn't roll into the van.
   */
  private controlTowed(v: Vehicle, dt: number) {
    const tow = this.state.tow!;
    const body = this.physics.bodies.get(v.id);
    if (!body) return;
    const m = rigStats(v);
    const rot = bodyYaw(body);
    const fx = Math.sin(rot);
    const fz = Math.cos(rot);
    const rx = -fz;
    const rz = fx;
    const lv = body.linvel();
    let vF = lv.x * fx + lv.z * fz;
    let vR = lv.x * rx + lv.z * rz;

    const front = this.towEye(v, 'front');
    const eye = this.towEye(this.vehicle(tow.towing)!, 'rear');
    const dx = eye.x - front.x;
    const dz = eye.z - front.z;
    const dist = Math.hypot(dx, dz);

    // Steer the front wheels towards the rope, with a wobble that grows with speed.
    const err = Math.atan2(Math.sin(Math.atan2(dx, dz) - rot), Math.cos(Math.atan2(dx, dz) - rot));
    const sway = RULES.towedSway * Math.sin(this.time * 2.3) * Math.min(1, Math.abs(vF) / 8);
    const want = clamp(-err / m.maxSteer + sway, -1, 1);
    const cur = v.steer ?? 0;
    v.steer = cur + clamp(want - cur, -RULES.towedSteerRate * dt, RULES.towedSteerRate * dt);

    // No engine: it rolls, and its driver brakes as soon as the gap starts closing
    // (the van is slowing), harder the closer it gets.
    const closing = this.lastRopeSpan !== undefined && dist < this.lastRopeSpan - 0.002;
    this.lastRopeSpan = dist;
    const room = clamp((dist - 1.2) / (tow.length - 1.2), 0, 1); // 1 = rope tight, 0 = nearly touching
    // Locked wheels (seized brakes, a missing wheel) skid instead of rolling.
    let decel = canRoll(v) ? 0.3 : 7;
    if (vF > 0.2 && (closing || room < 0.8)) decel = m.brake * (0.5 + 0.5 * (1 - room)) + 2;
    const nextF = vF - Math.sign(vF) * decel * dt;
    vF = Math.sign(nextF) !== Math.sign(vF) ? 0 : nextF;
    vR *= 1 - m.grip * 0.75;

    const lock = v.steer * m.maxSteer / (1 + Math.abs(vF) / 9);
    const yawRate = (-vF * Math.tan(lock)) / m.wheelbase;
    const av = body.angvel().y;
    body.setAngvel({ x: 0, y: av + (yawRate - av) * 0.5, z: 0 }, true);
    body.setLinvel({ x: fx * vF + rx * vR, y: 0, z: fz * vF + rz * vR }, true);
    v.speed = vF;
  }

  /** What the tow key would do where you're standing, if anything. */
  private towOption():
    | { kind: 'hook'; text: string; towing: Vehicle; towed: Vehicle }
    | { kind: 'unhook'; text: string }
    | { kind: 'tooFar'; text: string }
    | undefined {
    const p = this.state.player;
    if (p.inVehicle) return undefined;
    const near = (pt: { x: number; z: number }) => Math.hypot(pt.x - p.x, pt.z - p.z) <= RULES.towReach;
    const tow = this.state.tow;
    if (tow) {
      const a = this.towEye(this.vehicle(tow.towing)!, 'rear');
      const b = this.towEye(this.vehicle(tow.towed)!, 'front');
      return near(a) || near(b) ? { kind: 'unhook', text: 'Unhook the tow rope' } : undefined;
    }
    // Any drivable vehicle's back end, and any other working vehicle's front end, near you.
    let best: { towing: Vehicle; towed: Vehicle; gap: number } | undefined;
    for (const t of this.state.world.vehicles) {
      if (t.owner !== 'player' || t.wreck) continue;
      const rear = this.towEye(t, 'rear');
      for (const c of this.state.world.vehicles) {
        if (c === t || c.wreck) continue;
        const front = this.towEye(c, 'front');
        if (!near(rear) && !near(front)) continue;
        const gap = Math.hypot(rear.x - front.x, rear.z - front.z);
        if (gap > RULES.ropeLength * 2.5) continue;
        if (!best || gap < best.gap) best = { towing: t, towed: c, gap };
      }
    }
    if (!best) return undefined;
    if (best.gap > RULES.ropeLength) {
      return { kind: 'tooFar', text: `Back the van closer to tow (${best.gap.toFixed(1)} m, rope is ${RULES.ropeLength} m)` };
    }
    return { kind: 'hook', text: `Hook up the tow rope to ${called(best.towed)}`, towing: best.towing, towed: best.towed };
  }

  private toggleTow() {
    const opt = this.towOption();
    if (!opt) return;
    if (opt.kind === 'unhook') {
      this.physics.removeRope();
      this.state.tow = undefined;
      return;
    }
    if (opt.kind !== 'hook') return;
    const lt = rigStats(opt.towing).length / 2 + 0.05;
    const lc = rigStats(opt.towed).length / 2 + 0.05;
    this.physics.addRope(opt.towing.id, { x: 0, z: -lt }, opt.towed.id, { x: 0, z: lc }, RULES.ropeLength);
    this.state.tow = { towing: opt.towing.id, towed: opt.towed.id, length: RULES.ropeLength, tension: 0 };
  }

  /** Will this rig start, and can it move? For the dashboard. */
  rigCheck(id: string) {
    const v = this.vehicle(id);
    return {
      starts: !!v && canStart(v),
      rolls: !!v && canRoll(v),
      problems: v ? rigProblems(v) : [],
      stats: v ? rigStats(v) : undefined,
    };
  }

  /**
   * Testing shortcut only (until the hands-on repair exists): make a rig roadworthy.
   * Fits matching wheels, a charged battery, fresh brakes and exhaust, half a tank.
   */
  debugRepair(id: string) {
    const v = this.vehicle(id);
    if (!v) return;
    const wheel = v.wheels.find((w) => w && wheelDef(w).boltPattern === frameDef(v.frame).boltPattern);
    v.wheels = v.wheels.map((w) =>
      w && wheelDef(w).boltPattern === frameDef(v.frame).boltPattern ? w : { ...(wheel ?? { def: 'brennanSteel15', condition: 0.8 }) },
    ) as Vehicle['wheels'];
    v.parts.battery = { def: 'carBattery', condition: 0.8, charge: 1 };
    v.parts.brakePads = { def: 'brakePadSet', condition: 0.8 };
    v.parts.caliper = { def: 'brakeCaliper', condition: 0.8 };
    v.parts.exhaust = { def: 'exhaustSection', condition: 0.8 };
    v.fuel = Math.max(v.fuel, rigStats(v).fuelCapacity / 2);
    v.rev++;
  }

  /** The most specific named place the player is standing in, if any. */
  placeAtPlayer(): Place | undefined {
    const { x, z } = this.state.player;
    return placeAt(this.state.world.places, x, z);
  }
}

/** How a prompt names a rig: "your box-van rig", "Tomasz's lorry cab", "the Halden Estate wreck". */
function called(v: Vehicle): string {
  if (v.name.startsWith('Your ')) return 'your ' + v.name.slice(5);
  if (/^[A-Z][a-z]+'s /.test(v.name)) return v.name;
  return 'the ' + v.name;
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

export function placeAt(places: Place[], x: number, z: number): Place | undefined {
  let best: Place | undefined;
  for (const pl of places) {
    if (Math.abs(x - pl.x) <= pl.w / 2 && Math.abs(z - pl.z) <= pl.d / 2) {
      if (!best || pl.w * pl.d < best.w * best.d) best = pl;
    }
  }
  return best;
}

/** Day number (from 1) and clock text like "08:05" for a game clock value. */
export function clockParts(clock: number) {
  const day = Math.floor(clock / 24) + 1;
  const hourOfDay = clock - (day - 1) * 24;
  const hh = Math.floor(hourOfDay);
  const mm = Math.floor((hourOfDay - hh) * 60);
  return { day, hourOfDay, text: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}` };
}
