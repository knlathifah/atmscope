import { z } from "zod";

// Jakarta study area with a margin; anything outside is a data error.
const lon = z.number().min(106.5).max(107.2);
const lat = z.number().min(-6.6).max(-5.9);
const pointGeometry = z.object({ type: z.literal("Point"), coordinates: z.tuple([lon, lat]) });
const id = z.string().regex(/^[A-Za-z0-9-]{1,24}$/);
const area = z.string().min(1).max(60);

const uniqueIds = <T extends { properties: { id: string } }>(fc: { features: T[] }) =>
  new Set(fc.features.map((f) => f.properties.id)).size === fc.features.length;

export const MACHINE_TYPES = ["ATM", "CDM", "CRM"] as const;
export const SITES = ["branch", "minimarket", "mall", "office", "gas_station", "hospital"] as const;
export const STATUSES = ["online", "offline", "fault"] as const;

export const machineCollection = z
  .object({
    type: z.literal("FeatureCollection"),
    features: z
      .array(
        z.object({
          type: z.literal("Feature"),
          geometry: pointGeometry,
          properties: z.object({
            id,
            type: z.enum(MACHINE_TYPES),
            site: z.enum(SITES),
            area,
            hours: z.enum(["24h", "10-22"]),
            tx_per_day: z.number().int().min(0).max(5000),
            deposit_share: z.number().min(0).max(1),
            availability_30d: z.number().min(0).max(1),
            status: z.enum(STATUSES),
          }),
        }),
      )
      .max(20000),
  })
  .refine(uniqueIds, { message: "Duplicate machine id" });

export const branchCollection = z
  .object({
    type: z.literal("FeatureCollection"),
    features: z
      .array(
        z.object({
          type: z.literal("Feature"),
          geometry: pointGeometry,
          properties: z.object({ id, kind: z.enum(["KC", "KCP"]), area }),
        }),
      )
      .max(5000),
  })
  .refine(uniqueIds, { message: "Duplicate branch id" });

export const demandCollection = z.object({
  type: z.literal("FeatureCollection"),
  features: z
    .array(
      z.object({
        type: z.literal("Feature"),
        geometry: z.object({
          type: z.literal("Polygon"),
          coordinates: z.array(z.array(z.tuple([lon, lat])).min(4)).length(1),
        }),
        properties: z.object({ id, score: z.number().int().min(0).max(100), area, cx: lon, cy: lat }),
      }),
    )
    .max(50000),
});

export const COMPETITOR_BRANDS = ["A", "B", "C"] as const;

export const competitorCollection = z
  .object({
    type: z.literal("FeatureCollection"),
    features: z
      .array(
        z.object({
          type: z.literal("Feature"),
          geometry: pointGeometry,
          properties: z.object({ id, brand: z.enum(COMPETITOR_BRANDS), area }),
        }),
      )
      .max(20000),
  })
  .refine(uniqueIds, { message: "Duplicate competitor id" });

export type CompetitorCollection = z.infer<typeof competitorCollection>;
export type Competitor = CompetitorCollection["features"][number];
export type MachineCollection = z.infer<typeof machineCollection>;
export type Machine = MachineCollection["features"][number];
export type MachineType = (typeof MACHINE_TYPES)[number];
export type Site = (typeof SITES)[number];
export type Status = (typeof STATUSES)[number];
export type BranchCollection = z.infer<typeof branchCollection>;
export type Branch = BranchCollection["features"][number];
export type DemandCollection = z.infer<typeof demandCollection>;
export type DemandCell = DemandCollection["features"][number];
