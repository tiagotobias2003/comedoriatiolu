import { z } from "zod";

export const neighborhoodSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(100),
  feeCents: z.number().int().min(0).max(100000),
  available: z.boolean(),
  displayOrder: z.number().int().min(0).max(999),
});

export type NeighborhoodInput = z.infer<typeof neighborhoodSchema>;

export function parseNeighborhoodFee(value: string): number | null {
  const trimmed = value.trim();
  const normalized = trimmed.includes(",")
    ? trimmed.replace(/\./g, "").replace(",", ".")
    : trimmed;
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  return Math.round(Number(normalized) * 100);
}
