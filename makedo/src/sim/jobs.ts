import type { JobState, TowLink, World } from './types';

export interface JobDefinition {
  id: string;
  title: string;
  description: string;
  offerNpcId: string;
  targetVehicleId: string;
  towingVehicleId: string;
  destinationPlotId: string;
  reward: { scrap: number; components: number };
}

/** First authored recovery contract; later jobs can use the same state lifecycle. */
export const JOB_DEFINITIONS: Record<string, JobDefinition> = {
  'tomasz-recovery': {
    id: 'tomasz-recovery',
    title: "Tomasz's stranded cab",
    description: "Hook Tomasz's lorry cab to your van and tow it through the yard gate into your plot. Keep the rope attached until the cab is safely inside.",
    offerNpcId: 'nell',
    targetVehicleId: 'tomasz-cab',
    towingVehicleId: 'van',
    destinationPlotId: 'player-plot',
    reward: { scrap: 4, components: 2 },
  },
};

export function createInitialJobs(world: World): JobState[] {
  return Object.values(JOB_DEFINITIONS)
    .filter(job => world.npcs.some(npc => npc.id === job.offerNpcId) &&
      world.vehicles.some(vehicle => vehicle.id === job.targetVehicleId) &&
      world.vehicles.some(vehicle => vehicle.id === job.towingVehicleId) &&
      world.plots.some(plot => plot.id === job.destinationPlotId && plot.owner === 'player'))
    .map(job => ({ id: job.id, status: 'available' as const }));
}

export function getJobOffer(jobs: JobState[], npcId: string): JobDefinition | undefined {
  return Object.values(JOB_DEFINITIONS).find(job =>
    job.offerNpcId === npcId && jobs.some(state => state.id === job.id && state.status === 'available'));
}

export function acceptJob(jobs: JobState[], jobId: string, clock: number): JobState[] | undefined {
  if (!JOB_DEFINITIONS[jobId] || !jobs.some(job => job.id === jobId && job.status === 'available')) return undefined;
  return jobs.map(job => job.id === jobId ? { ...job, status: 'active', acceptedAtHours: clock } : job);
}

/** Complete active recovery jobs only when the correct vehicle is physically towed into the destination plot. */
export function evaluateJobs(jobs: JobState[], world: World, tow: TowLink | undefined, clock: number) {
  if (!tow) return { jobs, completed: [] as JobDefinition[] };
  const completed: JobDefinition[] = [];
  const next = jobs.map(state => {
    const definition = JOB_DEFINITIONS[state.id];
    if (state.status !== 'active' || !definition ||
        tow.towing !== definition.towingVehicleId || tow.towed !== definition.targetVehicleId) return state;
    const vehicle = world.vehicles.find(item => item.id === definition.targetVehicleId);
    const plot = world.plots.find(item => item.id === definition.destinationPlotId);
    if (!vehicle || !plot) return state;
    const inside = vehicle.x >= plot.x - plot.w / 2 && vehicle.x <= plot.x + plot.w / 2 &&
      vehicle.z >= plot.z - plot.d / 2 && vehicle.z <= plot.z + plot.d / 2;
    if (!inside) return state;
    completed.push(definition);
    return { ...state, status: 'completed' as const, completedAtHours: clock };
  });
  return { jobs: next, completed };
}
