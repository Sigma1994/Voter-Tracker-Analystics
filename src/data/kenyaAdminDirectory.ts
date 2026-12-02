import rawKenyaLocations from './kenyaLocations.json';
import { CONSTITUENCIES, ConstituencyProfile, WardMetric } from './civicData';
import {
  createCustomConstituencyProfile,
  DEFAULT_SECTORS,
} from '../engine/civicAnalyticsEngine';

export interface KenyaWardEntry {
  code: number;
  slug: string;
  name: string;
}

export interface KenyaConstituencyEntry {
  code: number;
  id: string;
  name: string;
  areaKm2: number;
  estVoters: number;
  estBudgetM: number;
  wards: KenyaWardEntry[];
}

export interface KenyaCountyEntry {
  code: number;
  slug: string;
  name: string;
  displayName: string;
  capital: string;
  region: string;
  population2019: number;
  constituencies: KenyaConstituencyEntry[];
}

export interface ConstituencyDirectoryItem {
  id: string;
  code: number;
  name: string;
  county: string;
  countySlug: string;
  countyCode: number;
  region: string;
  wardCount: number;
  wardNames: string[];
  estVoters: number;
  estBudgetM: number;
  isFeatured: boolean;
  isCustomOrCloud?: boolean;
}

export const KENYA_COUNTIES: KenyaCountyEntry[] = rawKenyaLocations as KenyaCountyEntry[];

export const TOTAL_COUNTIES = KENYA_COUNTIES.length;

const featuredById = new Map<string, ConstituencyProfile>(
  CONSTITUENCIES.map((c) => [c.id, c])
);

const entryById = new Map<
  string,
  { county: KenyaCountyEntry; constituency: KenyaConstituencyEntry }
>();

export const KENYA_CONSTITUENCY_INDEX: ConstituencyDirectoryItem[] = [];

let wardCounter = 0;
for (const county of KENYA_COUNTIES) {
  for (const con of county.constituencies) {
    entryById.set(con.id, { county, constituency: con });
    wardCounter += con.wards.length;
    KENYA_CONSTITUENCY_INDEX.push({
      id: con.id,
      code: con.code,
      name: con.name,
      county: county.displayName,
      countySlug: county.slug,
      countyCode: county.code,
      region: county.region,
      wardCount: con.wards.length,
      wardNames: con.wards.map((w) => w.name),
      estVoters: con.estVoters,
      estBudgetM: con.estBudgetM,
      isFeatured: featuredById.has(con.id),
    });
  }
}

export const TOTAL_CONSTITUENCIES = KENYA_CONSTITUENCY_INDEX.length;
export const TOTAL_WARDS = wardCounter;

const profileCache = new Map<string, ConstituencyProfile>();

function enrichFeaturedWards(
  featured: ConstituencyProfile,
  official: KenyaConstituencyEntry
): ConstituencyProfile {
  const existingByName = new Map(
    featured.wards.map((w) => [w.name.trim().toLowerCase(), w])
  );
  if (featured.wards.length === official.wards.length) {
    return featured;
  }

  const perMissingVoters = Math.round(
    official.estVoters / Math.max(1, official.wards.length)
  );
  const fullWards: WardMetric[] = official.wards.map((ow, idx) => {
    const existing = existingByName.get(ow.name.trim().toLowerCase());
    if (existing) return existing;
    const base = Number((featured.baselineApproval + ((idx % 3) - 1) * 1.4).toFixed(1));
    const mrp = Number((base + 3.8).toFixed(1));
    return {
      id: ow.slug,
      name: ow.name,
      registeredVoters: perMissingVoters,
      swingElasticity: Number((0.72 + ((idx * 5) % 18) / 100).toFixed(2)),
      baselineSupport: base,
      mrpApproval: mrp,
      bym2SpatialResidual: Number((((idx % 4) - 1.5) * 0.8).toFixed(1)),
      topPainPoint: `${featured.causalSectors[idx % featured.causalSectors.length]?.sector ?? 'Local service delivery'} access`,
      mandateGap: 'County vs. NG-CDF project visibility overlap',
    };
  });

  return {
    ...featured,
    wards: fullWards,
  };
}

/**
 * Lazily retrieves or deterministically hydrates a complete ConstituencyProfile
 * for any of Kenya's 290 official IEBC constituencies and its exact wards.
 */
export function getOrHydrateKenyaConstituency(id: string): ConstituencyProfile | null {
  const cached = profileCache.get(id);
  if (cached) return cached;

  const featured = featuredById.get(id);
  const official = entryById.get(id);

  if (featured) {
    const enriched = official
      ? enrichFeaturedWards(featured, official.constituency)
      : featured;
    profileCache.set(id, enriched);
    return enriched;
  }

  if (!official) return null;

  const { county, constituency } = official;
  // Seeded realistic baseline (46.5% to 56.8%) by official constituency code
  const seededBaseline = Number((46.5 + ((constituency.code * 17) % 104) / 10).toFixed(1));

  const hydrated = createCustomConstituencyProfile({
    id: constituency.id,
    name: constituency.name,
    county: county.displayName,
    registeredVoters: constituency.estVoters,
    discretionaryBudgetM: constituency.estBudgetM,
    wardNames: constituency.wards.map((w) => w.name),
    sectorNames: [...DEFAULT_SECTORS],
    baselineApprovalPct: seededBaseline,
  });

  profileCache.set(id, hydrated);
  return hydrated;
}

export function getKenyaConstituencyMeta(id: string): ConstituencyDirectoryItem | undefined {
  return KENYA_CONSTITUENCY_INDEX.find((c) => c.id === id);
}
