// Areas offered by the guest "Choose an area" picker on /find.
//
// The coordinates below are APPROXIMATE AREA CENTRES (a point roughly in the
// middle of each district or sector). They are NOT a visitor's location and are
// never derived from one. Picking an area just uses that fixed point as the
// search origin. Improve or correct them freely; nothing depends on exact values.

export interface Area {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export interface AreaGroup {
  district: string;
  areas: Area[];
}

/** Used when no area is chosen: central Kigali. */
export const DEFAULT_AREA_ID = 'kigali-centre';

export const KIGALI_AREA_GROUPS: AreaGroup[] = [
  {
    district: 'Gasabo',
    areas: [
      { id: 'gasabo', name: 'Gasabo (whole district)', lat: -1.91, lng: 30.1 },
      { id: 'kacyiru', name: 'Kacyiru', lat: -1.936, lng: 30.06 },
      { id: 'kimihurura', name: 'Kimihurura', lat: -1.949, lng: 30.085 },
      { id: 'remera', name: 'Remera', lat: -1.957, lng: 30.11 },
      { id: 'kimironko', name: 'Kimironko', lat: -1.95, lng: 30.126 },
      { id: 'gisozi', name: 'Gisozi', lat: -1.91, lng: 30.06 },
    ],
  },
  {
    district: 'Kicukiro',
    areas: [
      { id: 'kicukiro', name: 'Kicukiro (whole district)', lat: -1.98, lng: 30.1 },
      { id: 'gikondo', name: 'Gikondo', lat: -1.97, lng: 30.075 },
      { id: 'kicukiro-centre', name: 'Kicukiro centre', lat: -1.978, lng: 30.09 },
      { id: 'niboye', name: 'Niboye', lat: -1.99, lng: 30.095 },
      { id: 'kanombe', name: 'Kanombe', lat: -1.968, lng: 30.133 },
    ],
  },
  {
    district: 'Nyarugenge',
    areas: [
      { id: 'nyarugenge', name: 'Nyarugenge (whole district)', lat: -1.965, lng: 30.05 },
      { id: 'city-centre', name: 'City centre', lat: -1.95, lng: 30.058 },
      { id: 'muhima', name: 'Muhima', lat: -1.94, lng: 30.056 },
      { id: 'nyamirambo', name: 'Nyamirambo', lat: -1.978, lng: 30.04 },
      { id: 'gitega', name: 'Gitega', lat: -1.961, lng: 30.062 },
    ],
  },
];

export const CENTRAL_KIGALI: Area = { id: DEFAULT_AREA_ID, name: 'Central Kigali', lat: -1.9441, lng: 30.0619 };

export const ALL_AREAS: Area[] = [CENTRAL_KIGALI, ...KIGALI_AREA_GROUPS.flatMap((g) => g.areas)];

export function areaById(id: unknown): Area | undefined {
  return typeof id === 'string' ? ALL_AREAS.find((a) => a.id === id) : undefined;
}

// Remembering the AREA ID (never coordinates) for the browser session only.
const KEY = 'evuze.find.area';

export function loadAreaId(): string | null {
  try {
    const v = typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem(KEY);
    return areaById(v) ? v : null;
  } catch {
    return null;
  }
}

export function saveAreaId(id: string): void {
  try {
    if (areaById(id)) sessionStorage.setItem(KEY, id);
  } catch {
    /* storage blocked: the choice simply is not remembered */
  }
}
