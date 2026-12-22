import fs from "node:fs";
import zlib from "node:zlib";

const SHEETS = {
  countries:
    "https://docs.google.com/spreadsheets/d/1ncCZhTWHoeNNTK_4Jq_G_KOEKBfpNY6uMEAFO9MoAJ0/export?format=csv&gid=0",
  parks:
    "https://docs.google.com/spreadsheets/d/1KJfvp8HqppUxf-TwxMDq-PzeWU3m0rJvNiMSbtBwe5k/export?format=csv&gid=1731024116",
  states:
    "https://docs.google.com/spreadsheets/d/1RhitMMsitwQvPf3mcYvHHXmQLV0he6UknxNsh7JK23o/export?format=csv&gid=0",
};

const GITHUB_USERS = ["howardchung", "odota"];
const TRIPS_REPO_BASE =
  "https://raw.githubusercontent.com/howardchung/trips/main/public";
const TRIPS_ANNOTATIONS_URL = `${TRIPS_REPO_BASE}/trips.json`;
const TIMELINE_URL = `${TRIPS_REPO_BASE}/Timeline.json.gz`;
const LOCAL_TRIPS_ANNOTATIONS_PATH = "../trips/public/trips.json";
const LOCAL_TIMELINE_PATH = "../trips/public/Timeline.json.gz";

const KM_TO_MILES = 0.621371;
const DEFAULT_HOME: [number, number] = [47.61, -122.33]; // Seattle fallback [lat, lng]

type LatLng = [number, number]; // [lat, lng]
type LngLat = [number, number]; // [lng, lat] (GeoJSON order)

type GitHubRepo = {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  homepage: string | null;
  description: string | null;
  fork: boolean;
  created_at: string;
  language: string | null;
  stargazers_count: number;
};

type TripAnnotation = {
  name: string;
  start: string;
  duration_days?: number;
  description?: string;
  url?: string;
  image?: string;
  hideFromSite?: boolean;
};

type TrackSegment = {
  flight?: true;
  points: LngLat[];
};

type EnrichedTrip = {
  name: string;
  start: string;
  end?: string;
  duration_days?: number;
  distance_miles?: number;
  description?: string;
  url?: string;
  image?: string;
  track?: TrackSegment[];
  stops?: LngLat[];
};

type RawVisit = {
  lat: number;
  lng: number;
  startTime: string;
  endTime: string;
  startMs: number;
  endMs: number;
  distFromHomeKm: number;
};

type RawActivity = {
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  startTime: string;
  endTime: string;
  startMs: number;
  endMs: number;
  distFromHomeStartKm: number;
  distFromHomeEndKm: number;
  isFlight: boolean;
  distanceKm: number;
};

type TimelineEvent =
  | ({ kind: "visit" } & RawVisit)
  | ({ kind: "activity" } & RawActivity);

type PathPoint = {
  lat: number;
  lng: number;
  ms: number;
};

async function fetchGitHubRepos(user: string): Promise<GitHubRepo[]> {
  const resp = await fetch(
    `https://api.github.com/users/${user}/repos?per_page=100`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "howardchung-site-import",
      },
    },
  );
  if (!resp.ok) {
    throw new Error(
      `Failed to fetch GitHub repos for ${user} (HTTP ${resp.status})`,
    );
  }
  const json = await resp.json();
  if (!Array.isArray(json)) {
    throw new Error(`Unexpected GitHub response format for ${user}`);
  }
  return json.map((r) => ({
    id: r.id,
    name: r.name,
    full_name: r.full_name,
    html_url: r.html_url,
    homepage: r.homepage ?? null,
    description: r.description ?? null,
    fork: Boolean(r.fork),
    created_at: r.created_at,
    language: r.language ?? null,
    stargazers_count: r.stargazers_count ?? 0,
  }));
}

function parseCsv(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && input[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

async function fetchSheetValues(
  name: string,
  csvUrl: string,
): Promise<string[][]> {
  const resp = await fetch(csvUrl);
  if (!resp.ok) {
    throw new Error(`Failed to fetch ${name} sheet (HTTP ${resp.status})`);
  }
  return parseCsv(await resp.text());
}

async function fetchTripAnnotations(): Promise<TripAnnotation[]> {
  if (
    process.argv.includes("--local") &&
    fs.existsSync(LOCAL_TRIPS_ANNOTATIONS_PATH)
  ) {
    return JSON.parse(
      fs.readFileSync(LOCAL_TRIPS_ANNOTATIONS_PATH, "utf8"),
    ) as TripAnnotation[];
  }
  const resp = await fetch(TRIPS_ANNOTATIONS_URL, {
    headers: { "User-Agent": "howardchung-site-import" },
  }).catch(() => null);
  if (resp && resp.ok) {
    return (await resp.json()) as TripAnnotation[];
  }
  if (fs.existsSync(LOCAL_TRIPS_ANNOTATIONS_PATH)) {
    console.log(
      `Remote ${TRIPS_ANNOTATIONS_URL} unavailable; reading ${LOCAL_TRIPS_ANNOTATIONS_PATH}`,
    );
    return JSON.parse(
      fs.readFileSync(LOCAL_TRIPS_ANNOTATIONS_PATH, "utf8"),
    ) as TripAnnotation[];
  }
  throw new Error(
    `Failed to fetch ${TRIPS_ANNOTATIONS_URL} (HTTP ${resp?.status ?? "network error"})`,
  );
}

async function fetchTimeline(): Promise<any> {
  const resp = await fetch(TIMELINE_URL, {
    headers: { "User-Agent": "howardchung-site-import" },
  }).catch(() => null);
  let compressed: Buffer;
  if (resp && resp.ok) {
    compressed = Buffer.from(await resp.arrayBuffer());
  } else if (fs.existsSync(LOCAL_TIMELINE_PATH)) {
    console.log(
      `Remote ${TIMELINE_URL} unavailable; reading ${LOCAL_TIMELINE_PATH}`,
    );
    compressed = fs.readFileSync(LOCAL_TIMELINE_PATH);
  } else {
    throw new Error(
      `Failed to fetch ${TIMELINE_URL} (HTTP ${resp?.status ?? "network error"})`,
    );
  }
  return JSON.parse(zlib.gunzipSync(compressed).toString("utf8"));
}

function isValidCoord(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(Math.abs(lat) < 0.001 && Math.abs(lng) < 0.001)
  );
}

function parseLatLng(input: unknown): LatLng | null {
  if (!input) return null;
  if (typeof input === "string") {
    const cleaned = input.replace(/^geo:/i, "").replace(/°/g, "").trim();
    const parts = cleaned.split(/[,\s]+/).filter(Boolean);
    if (parts.length >= 2) {
      const lat = parseFloat(parts[0]);
      const lng = parseFloat(parts[1]);
      if (isValidCoord(lat, lng)) return [lat, lng];
    }
    return null;
  }
  if (typeof input === "object") {
    const obj = input as Record<string, unknown>;
    if (typeof obj.latLng === "string") return parseLatLng(obj.latLng);
    if (
      typeof obj.latitudeE7 === "number" &&
      typeof obj.longitudeE7 === "number"
    ) {
      const lat = obj.latitudeE7 / 1e7;
      const lng = obj.longitudeE7 / 1e7;
      if (isValidCoord(lat, lng)) return [lat, lng];
    }
    if (typeof obj.latitude === "number" && typeof obj.longitude === "number") {
      if (isValidCoord(obj.latitude, obj.longitude)) {
        return [obj.latitude, obj.longitude];
      }
    }
  }
  return null;
}

function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function extractLocalDate(iso: string): string {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(iso.trim());
  return m ? m[1] : new Date(iso).toISOString().slice(0, 10);
}

function sanitizeActivityDistanceKm(
  rawDistMeters: number,
  straightKm: number,
  isFlight: boolean,
): number {
  if (!(rawDistMeters > 0)) return straightKm;
  const rawKm = rawDistMeters / 1000;
  const maxRatio = isFlight ? 1.45 : 2.2;
  const maxExcess = isFlight ? 250 : 300;
  if (straightKm < 5 && rawKm > 250) return straightKm;
  if (rawKm > straightKm * maxRatio && rawKm - straightKm > maxExcess) {
    return straightKm;
  }
  return rawKm;
}

function isFlightActivity(
  rawType: string | undefined,
  straightKm: number,
  durationHours: number,
): boolean {
  const t = (rawType || "").toUpperCase();
  if (t.includes("FLY")) return straightKm >= 80;
  if (
    straightKm >= 180 &&
    durationHours > 0.2 &&
    durationHours <= 18 &&
    straightKm / durationHours >= 250
  ) {
    return true;
  }
  return false;
}

function recoverMissingFlights(
  visits: RawVisit[],
  activities: RawActivity[],
  home: LatLng,
): void {
  if (visits.length < 2) return;
  const existingFlights = activities.filter((a) => a.isFlight);
  const sortedVisits = [...visits].sort((a, b) => a.startMs - b.startMs);
  const WINDOW_PAD_MS = 3 * 3_600_000;
  const OVERLAP_TOLERANCE_MS = 15 * 60_000;

  for (let i = 0; i < sortedVisits.length - 1; i++) {
    const cur = sortedVisits[i];
    const next = sortedVisits[i + 1];
    const distKm = haversineKm(cur.lat, cur.lng, next.lat, next.lng);
    if (distKm < 350) continue;

    const gapHrs = (next.startMs - cur.endMs) / 3_600_000;
    const spanHrs = (next.endMs - cur.endMs) / 3_600_000;
    const effectiveHrs = gapHrs >= 0.25 ? gapHrs : Math.max(0.5, spanHrs);
    if (effectiveHrs <= 0 || effectiveHrs > 20) continue;
    if (distKm / effectiveHrs < 210) continue;

    const recStartTime = cur.endTime;
    const recEndTime = gapHrs >= 0.25 ? next.startTime : next.endTime;
    const recStartMs = Date.parse(recStartTime);
    const recEndMs = Date.parse(recEndTime);

    const alreadyCovered = existingFlights.some((f) => {
      const overlapMs =
        Math.min(f.endMs, recEndMs) - Math.max(f.startMs, recStartMs);
      if (overlapMs > OVERLAP_TOLERANCE_MS) return true;
      return (
        f.startMs <= next.endMs + WINDOW_PAD_MS &&
        f.endMs >= cur.startMs - WINDOW_PAD_MS &&
        haversineKm(f.startLat, f.startLng, cur.lat, cur.lng) < 250 &&
        haversineKm(f.endLat, f.endLng, next.lat, next.lng) < 250
      );
    });
    if (alreadyCovered) continue;

    const recovered: RawActivity = {
      startLat: cur.lat,
      startLng: cur.lng,
      endLat: next.lat,
      endLng: next.lng,
      startTime: recStartTime,
      endTime: recEndTime,
      startMs: recStartMs,
      endMs: recEndMs,
      distFromHomeStartKm: haversineKm(home[0], home[1], cur.lat, cur.lng),
      distFromHomeEndKm: haversineKm(home[0], home[1], next.lat, next.lng),
      isFlight: true,
      distanceKm: distKm,
    };
    activities.push(recovered);
    existingFlights.push(recovered);
  }
}

function roundCoord(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function toLngLat(lat: number, lng: number): LngLat {
  return [roundCoord(lng), roundCoord(lat)];
}

function pointToSegmentDistDeg(p: LngLat, a: LngLat, b: LngLat): number {
  const cosLat = Math.cos(((a[1] + b[1]) * 0.5 * Math.PI) / 180);
  let dx = b[0] - a[0];
  if (dx > 180) dx -= 360;
  if (dx < -180) dx += 360;
  let px = p[0] - a[0];
  if (px > 180) px -= 360;
  if (px < -180) px += 360;

  const bx = dx * cosLat;
  const by = b[1] - a[1];
  const qx = px * cosLat;
  const qy = p[1] - a[1];

  const lenSq = bx * bx + by * by;
  if (lenSq === 0) return Math.hypot(qx, qy);
  const t = Math.max(0, Math.min(1, (qx * bx + qy * by) / lenSq));
  return Math.hypot(qx - t * bx, qy - t * by);
}

function simplifyLine(points: LngLat[], epsilonDeg: number): LngLat[] {
  if (points.length <= 2) return points;
  let maxDist = 0;
  let maxIdx = 0;
  const first = points[0];
  const last = points[points.length - 1];
  for (let i = 1; i < points.length - 1; i++) {
    const d = pointToSegmentDistDeg(points[i], first, last);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }
  if (maxDist > epsilonDeg) {
    const left = simplifyLine(points.slice(0, maxIdx + 1), epsilonDeg);
    const right = simplifyLine(points.slice(maxIdx), epsilonDeg);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

function buildTripTrack(
  tripEvents: TimelineEvent[],
  tripPathPoints: PathPoint[],
): TrackSegment[] {
  const flights = tripEvents
    .filter(
      (e): e is { kind: "activity" } & RawActivity =>
        e.kind === "activity" && e.isFlight,
    )
    .sort((a, b) => a.startMs - b.startMs);

  const groundSamples: PathPoint[] = [...tripPathPoints];
  for (const ev of tripEvents) {
    if (ev.kind === "visit") {
      groundSamples.push({ lat: ev.lat, lng: ev.lng, ms: ev.startMs });
    } else if (!ev.isFlight) {
      groundSamples.push({ lat: ev.startLat, lng: ev.startLng, ms: ev.startMs });
      groundSamples.push({ lat: ev.endLat, lng: ev.endLng, ms: ev.endMs });
    }
  }
  groundSamples.sort((a, b) => a.ms - b.ms);

  const isDuringFlight = (ms: number) =>
    flights.some((f) => ms > f.startMs + 60_000 && ms < f.endMs - 60_000);

  const rawGroundLegs: { startMs: number; points: LngLat[] }[] = [];
  let curLeg: LngLat[] = [];
  let curLegStartMs = 0;
  let prevPt: PathPoint | null = null;

  for (const pt of groundSamples) {
    if (isDuringFlight(pt.ms)) {
      if (curLeg.length >= 2) {
        rawGroundLegs.push({ startMs: curLegStartMs, points: curLeg });
      }
      curLeg = [];
      prevPt = null;
      continue;
    }
    if (prevPt) {
      const jumpKm = haversineKm(prevPt.lat, prevPt.lng, pt.lat, pt.lng);
      const crossedFlight = flights.some(
        (f) => f.startMs >= prevPt!.ms - 60_000 && f.endMs <= pt.ms + 60_000,
      );
      if (crossedFlight || jumpKm > 150) {
        if (curLeg.length >= 2) {
          rawGroundLegs.push({ startMs: curLegStartMs, points: curLeg });
        }
        curLeg = [];
      } else if (jumpKm < 0.5) {
        continue;
      }
    }
    if (curLeg.length === 0) curLegStartMs = pt.ms;
    curLeg.push(toLngLat(pt.lat, pt.lng));
    prevPt = pt;
  }
  if (curLeg.length >= 2) {
    rawGroundLegs.push({ startMs: curLegStartMs, points: curLeg });
  }

  let totalGroundPts = rawGroundLegs.reduce(
    (sum, l) => sum + l.points.length,
    0,
  );
  let epsilon = 0.015;
  let simplifiedGround = rawGroundLegs;
  while (totalGroundPts > 140 && epsilon < 0.5) {
    simplifiedGround = rawGroundLegs.map((leg) => ({
      startMs: leg.startMs,
      points: simplifyLine(leg.points, epsilon),
    }));
    totalGroundPts = simplifiedGround.reduce(
      (sum, l) => sum + l.points.length,
      0,
    );
    epsilon *= 1.5;
  }

  const timedSegments: { startMs: number; seg: TrackSegment }[] = [];
  for (const leg of simplifiedGround) {
    if (leg.points.length >= 2) {
      timedSegments.push({ startMs: leg.startMs, seg: { points: leg.points } });
    }
  }
  for (const f of flights) {
    timedSegments.push({
      startMs: f.startMs,
      seg: {
        flight: true,
        points: [toLngLat(f.startLat, f.startLng), toLngLat(f.endLat, f.endLng)],
      },
    });
  }
  timedSegments.sort((a, b) => a.startMs - b.startMs);
  return timedSegments.map((t) => t.seg);
}

function extractTripStops(tripEvents: TimelineEvent[]): LngLat[] {
  // Collect away-from-home visits weighted by dwell duration, plus flight arrival endpoints
  const candidates: { lat: number; lng: number; weight: number; ms: number }[] =
    [];
  let maxDistFromHomeKm = 0;

  for (const ev of tripEvents) {
    if (ev.kind === "visit" && ev.distFromHomeKm >= 60) {
      const dwellMin = Math.max(0, (ev.endMs - ev.startMs) / 60_000);
      maxDistFromHomeKm = Math.max(maxDistFromHomeKm, ev.distFromHomeKm);
      if (dwellMin >= 20) {
        candidates.push({
          lat: ev.lat,
          lng: ev.lng,
          weight: dwellMin,
          ms: ev.startMs,
        });
      }
    } else if (ev.kind === "activity" && ev.isFlight) {
      if (ev.distFromHomeEndKm >= 60) {
        maxDistFromHomeKm = Math.max(maxDistFromHomeKm, ev.distFromHomeEndKm);
        candidates.push({
          lat: ev.endLat,
          lng: ev.endLng,
          weight: 180, // Ensure every flown destination is represented
          ms: ev.endMs,
        });
      }
    }
  }

  if (candidates.length === 0) return [];

  // Cluster by dwell-weight priority with adaptive radius scaled to trip extent
  const clusterRadiusKm = Math.max(40, Math.min(220, maxDistFromHomeKm * 0.035));
  const byWeight = [...candidates].sort((a, b) => b.weight - a.weight);
  const picked: typeof candidates = [];

  for (const c of byWeight) {
    const tooClose = picked.some(
      (p) => haversineKm(p.lat, p.lng, c.lat, c.lng) < clusterRadiusKm,
    );
    if (!tooClose) {
      picked.push(c);
    }
  }

  picked.sort((a, b) => a.ms - b.ms);
  return picked.map((p) => toLngLat(p.lat, p.lng));
}

function enrichTripsFromTimeline(
  annotations: TripAnnotation[],
  rawTimeline: any,
): EnrichedTrip[] {
  let home: LatLng = DEFAULT_HOME;
  const frequentPlaces = rawTimeline?.userLocationProfile?.frequentPlaces;
  if (Array.isArray(frequentPlaces)) {
    for (const fp of frequentPlaces) {
      if (
        typeof fp?.label === "string" &&
        fp.label.toUpperCase() === "HOME"
      ) {
        const coord = parseLatLng(fp.placeLocation) || parseLatLng(fp);
        if (coord) {
          home = coord;
          break;
        }
      }
    }
  }

  const visits: RawVisit[] = [];
  const activities: RawActivity[] = [];
  const allPathPoints: PathPoint[] = [];

  for (const seg of rawTimeline.semanticSegments ?? []) {
    const startMs = Date.parse(seg.startTime);
    const endMs = Date.parse(seg.endTime);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) continue;

    if (seg.visit?.topCandidate?.placeLocation?.latLng) {
      const p = parseLatLng(seg.visit.topCandidate.placeLocation.latLng);
      if (p) {
        visits.push({
          lat: p[0],
          lng: p[1],
          startTime: seg.startTime,
          endTime: seg.endTime,
          startMs,
          endMs,
          distFromHomeKm: haversineKm(home[0], home[1], p[0], p[1]),
        });
      }
    } else if (seg.activity) {
      const s = parseLatLng(seg.activity.start?.latLng);
      const e = parseLatLng(seg.activity.end?.latLng);
      if (s && e) {
        const straightKm = haversineKm(s[0], s[1], e[0], e[1]);
        const durHours = Math.max((endMs - startMs) / 3_600_000, 0.01);
        const isFlight = isFlightActivity(
          seg.activity.topCandidate?.type,
          straightKm,
          durHours,
        );
        const distanceKm = sanitizeActivityDistanceKm(
          seg.activity.distanceMeters || 0,
          straightKm,
          isFlight,
        );
        activities.push({
          startLat: s[0],
          startLng: s[1],
          endLat: e[0],
          endLng: e[1],
          startTime: seg.startTime,
          endTime: seg.endTime,
          startMs,
          endMs,
          distFromHomeStartKm: haversineKm(home[0], home[1], s[0], s[1]),
          distFromHomeEndKm: haversineKm(home[0], home[1], e[0], e[1]),
          isFlight,
          distanceKm,
        });
      }
    }

    if (Array.isArray(seg.timelinePath)) {
      for (const tp of seg.timelinePath) {
        const p = parseLatLng(tp.point);
        const ms = Date.parse(tp.time);
        if (p && Number.isFinite(ms)) {
          allPathPoints.push({ lat: p[0], lng: p[1], ms });
        }
      }
    }
  }

  recoverMissingFlights(visits, activities, home);
  allPathPoints.sort((a, b) => a.ms - b.ms);

  const events: TimelineEvent[] = [
    ...visits.map((v) => ({ kind: "visit" as const, ...v })),
    ...activities.map((a) => ({ kind: "activity" as const, ...a })),
  ].sort((a, b) => a.startMs - b.startMs);

  type Span = { startIdx: number; endIdx: number; maxDistKm: number };
  const rawSpans: Span[] = [];
  let curSpan: Span | null = null;

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    const isHome =
      ev.kind === "visit"
        ? ev.distFromHomeKm < 60
        : ev.distFromHomeStartKm < 60 && ev.distFromHomeEndKm < 60;
    const maxEvDist =
      ev.kind === "visit"
        ? ev.distFromHomeKm
        : Math.max(ev.distFromHomeStartKm, ev.distFromHomeEndKm);

    if (!isHome) {
      if (!curSpan) {
        curSpan = { startIdx: i, endIdx: i, maxDistKm: maxEvDist };
      } else {
        curSpan.endIdx = i;
        curSpan.maxDistKm = Math.max(curSpan.maxDistKm, maxEvDist);
      }
    } else if (curSpan) {
      rawSpans.push(curSpan);
      curSpan = null;
    }
  }
  if (curSpan) rawSpans.push(curSpan);

  const mergedSpans: Span[] = [];
  for (const s of rawSpans.filter((sp) => sp.maxDistKm > 300)) {
    const prev = mergedSpans[mergedSpans.length - 1];
    if (
      prev &&
      events[s.startIdx].startMs - events[prev.endIdx].endMs < 48 * 3_600_000
    ) {
      prev.endIdx = s.endIdx;
      prev.maxDistKm = Math.max(prev.maxDistKm, s.maxDistKm);
    } else {
      mergedSpans.push({ ...s });
    }
  }

  return annotations
    .filter((ann) => !ann.hideFromSite)
    .map((ann) => {
      const trip: EnrichedTrip = {
        name: ann.name,
        start: ann.start,
        ...(ann.duration_days !== undefined
          ? { duration_days: ann.duration_days }
          : {}),
        ...(ann.description ? { description: ann.description } : {}),
        ...(ann.url ? { url: ann.url } : {}),
        ...(ann.image ? { image: ann.image } : {}),
      };

      const tStart = Date.parse(ann.start);
      const tEnd = tStart + (ann.duration_days || 1) * 86_400_000;
      const span = mergedSpans.find((sp) => {
        const spStart = events[sp.startIdx].startMs;
        const spEnd = events[sp.endIdx].endMs;
        return (
          spStart <= tEnd + 4 * 86_400_000 && spEnd >= tStart - 4 * 86_400_000
        );
      });

      if (!span) {
        console.warn(`No timeline match found for trip: ${ann.name}`);
        return trip;
      }

      const tripEvents = events.slice(span.startIdx, span.endIdx + 1);
      const first = tripEvents[0];
      const last = tripEvents[tripEvents.length - 1];
      const durationDays = Math.max(
        1,
        Math.round((last.endMs - first.startMs) / 86_400_000),
      );

      let totalKm = 0;
      for (const ev of tripEvents) {
        if (ev.kind === "activity") totalKm += ev.distanceKm;
      }
      const distanceMiles = Math.round(totalKm * KM_TO_MILES);
      const tripPathPoints = allPathPoints.filter(
        (p) => p.ms >= first.startMs && p.ms <= last.endMs,
      );
      const track = buildTripTrack(tripEvents, tripPathPoints);
      const stops = extractTripStops(tripEvents);

      return {
        ...trip,
        start: extractLocalDate(first.startTime),
        end: extractLocalDate(last.endTime),
        duration_days: durationDays,
        distance_miles: distanceMiles,
        track,
        stops,
      };
    });
}

const [
  countryRows,
  parkRows,
  stateRows,
  tripAnnotations,
  rawTimeline,
  ...repoLists
] = await Promise.all([
  fetchSheetValues("countries", SHEETS.countries),
  fetchSheetValues("parks", SHEETS.parks),
  fetchSheetValues("states", SHEETS.states),
  fetchTripAnnotations(),
  fetchTimeline(),
  ...GITHUB_USERS.map((user) => fetchGitHubRepos(user)),
]);

const repos = repoLists
  .flat()
  .filter(
    (repo) =>
      repo.homepage &&
      !repo.fork &&
      repo.full_name !== "odota/web" &&
      repo.full_name !== "odota/docs",
  );

const countries = countryRows
  .slice(1)
  .map((r) => {
    const name = (r[0] ?? "").trim();
    const visited = (r[1] ?? "").trim();
    const note = (r[2] ?? "").trim();
    if (!name || !visited) return null;
    return note ? { name, visited, note } : { name, visited };
  })
  .filter((c): c is NonNullable<typeof c> => c !== null);

const parks = parkRows
  .slice(1)
  .filter((r) => (r[0] ?? "").trim() !== "")
  .map((r) => {
    const obj: Record<string, string | number | boolean> = {
      name: r[0].trim(),
      state: (r[1] ?? "").trim(),
    };
    if (r[2]?.trim()) obj.visited = r[2].trim();
    if (r[3]?.trim()) obj.flight = true;
    if (r[4]?.trim()) obj.boat = true;
    if (r[5]?.trim()) obj.visuals = Number(r[5]);
    if (r[6]?.trim()) obj.vibes = Number(r[6]);
    if (r[7]?.trim()) obj.activities = Number(r[7]);
    if (r[8]?.trim()) obj.total = Number(r[8]);
    return obj;
  });

const seenStates = new Map<string, Record<string, string | number>>();
for (const r of stateRows.slice(1)) {
  const state = (r[4] ?? "").trim();
  if (state && !seenStates.has(state)) {
    const entry: Record<string, string | number> = {
      state,
      day: Number(r[0]),
      city: (r[3] ?? "").trim(),
      arrive: (r[1] ?? "").trim(),
    };
    const poi = (r[13] ?? "").trim();
    if (poi) entry.poi = poi;
    seenStates.set(state, entry);
  }
}
const states = [...seenStates.values()];

const tripsContent = enrichTripsFromTimeline(tripAnnotations, rawTimeline);

const dataPath = "./public/data.json";
const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
data.trips.content = tripsContent;
data.trips.states = states;
data.trips.parks = parks;
data.trips.countries = countries;
data.projects.repos = repos;
fs.writeFileSync(dataPath, JSON.stringify(data, null, 2) + "\n");

const visitedParks = parks.filter((p) => Boolean(p.visited)).length;
const matchedTrips = tripsContent.filter((t) => Boolean(t.track?.length)).length;
console.log(
  `Imported ${tripsContent.length} trips (${matchedTrips} with tracks), ${states.length} states, ${parks.length} parks (${visitedParks} visited), ${countries.length} countries, ${repos.length} GitHub repos into ${dataPath}`,
);
