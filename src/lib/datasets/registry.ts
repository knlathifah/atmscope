import { branchCollection, demandCollection, machineCollection } from "./schemas";
import type { BranchCollection, DemandCollection, MachineCollection } from "./schemas";

export type NetworkData = { machines: MachineCollection; branches: BranchCollection; demand: DemandCollection };

// Swap this for an authenticated API provider when real data is used; components only see NetworkData.
export interface NetworkDataProvider {
  load(signal?: AbortSignal): Promise<NetworkData>;
}

async function getJson(url: string, signal?: AbortSignal): Promise<unknown> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

export const sampleProvider: NetworkDataProvider = {
  async load(signal) {
    const [machines, branches, demand] = await Promise.all([
      getJson("/data/machines.geojson", signal),
      getJson("/data/branches.geojson", signal),
      getJson("/data/demand.geojson", signal),
    ]);
    return {
      machines: machineCollection.parse(machines),
      branches: branchCollection.parse(branches),
      demand: demandCollection.parse(demand),
    };
  },
};
