import React, { useMemo } from "react";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import type { Feature, FeatureCollection, Geometry, LineString } from "geojson";
import worldData from "world-atlas/countries-110m.json";

export type TripTrackSegment = {
  flight?: boolean;
  points: [number, number][]; // [lng, lat]
};

type CountryFeature = Feature<Geometry, { name: string }>;

const MAP_WIDTH = 400;
const MAP_HEIGHT = 150;
const PAD_X = 20;
const PAD_Y = 16;

// Decode world-atlas countries once at module load (shared with CountriesMap's bundled JSON)
const WORLD_COUNTRIES: CountryFeature[] = (() => {
  const topology = worldData as unknown as Topology<{
    countries: GeometryCollection<{ name: string }>;
  }>;
  const fc = feature(
    topology,
    topology.objects.countries,
  ) as unknown as FeatureCollection<Geometry, { name: string }>;
  return fc.features.filter((f) => f.properties?.name !== "Antarctica");
})();

function normalizeLng(lng: number): number {
  let x = ((lng + 180) % 360 + 360) % 360 - 180;
  if (x === -180) x = 180;
  return x;
}

/**
 * Finds the best central longitude to rotate the projection so the trip
 * stays contiguous (never awkwardly split across the antimeridian),
 * unless the trip spans > 220° of longitude (a global circumnavigation).
 */
function computeProjectionRotateLng(points: [number, number][]): number {
  if (points.length === 0) return 0;

  // Sort unique longitudes in [-180, 180) and find the largest empty longitudinal gap
  const lngs = points.map((p) => normalizeLng(p[0])).sort((a, b) => a - b);
  let maxGap = 0;
  let gapStart = lngs[lngs.length - 1];
  let gapEnd = lngs[0] + 360;

  for (let i = 0; i < lngs.length; i++) {
    const cur = lngs[i];
    const next = i === lngs.length - 1 ? lngs[0] + 360 : lngs[i + 1];
    const gap = next - cur;
    if (gap > maxGap) {
      maxGap = gap;
      gapStart = cur;
      gapEnd = next;
    }
  }

  const span = 360 - maxGap;
  if (span > 220) {
    // Global trip (e.g. circumnavigation): use standard world orientation
    return 0;
  }

  // Place the antimeridian in the middle of the largest empty gap
  const antiMeridian = normalizeLng((gapStart + gapEnd) / 2);
  const centerLng = normalizeLng(antiMeridian + 180);
  return -centerLng;
}

export const TripMap: React.FC<{
  track: TripTrackSegment[];
  stops?: [number, number][];
  name: string;
}> = ({ track, stops, name }) => {
  const { landPath, groundPaths, flightPaths, originPoint, stopPoints } =
    useMemo(() => {
    const allPoints = track.flatMap((seg) => seg.points);
    const rotateLng = computeProjectionRotateLng(allPoints);

    const lineFeatures: Feature<LineString>[] = track
      .filter((seg) => seg.points.length >= 2)
      .map((seg) => ({
        type: "Feature",
        properties: { flight: Boolean(seg.flight) },
        geometry: {
          type: "LineString",
          coordinates: seg.points,
        },
      }));

    const trackCollection: FeatureCollection<LineString> = {
      type: "FeatureCollection",
      features: lineFeatures,
    };

    const proj = geoNaturalEarth1().rotate([rotateLng, 0]);
    if (lineFeatures.length > 0) {
      proj.fitExtent(
        [
          [PAD_X, PAD_Y],
          [MAP_WIDTH - PAD_X, MAP_HEIGHT - PAD_Y],
        ],
        trackCollection,
      );
    } else {
      proj.fitExtent(
        [
          [4, 4],
          [MAP_WIDTH - 4, MAP_HEIGHT - 4],
        ],
        { type: "FeatureCollection", features: WORLD_COUNTRIES },
      );
    }

    const pathGen = geoPath(proj);
    const land = pathGen({
      type: "FeatureCollection",
      features: WORLD_COUNTRIES,
    });

    const ground: string[] = [];
    const flights: string[] = [];
    for (const feat of lineFeatures) {
      const d = pathGen(feat);
      if (!d) continue;
      if (feat.properties?.flight) {
        flights.push(d);
      } else {
        ground.push(d);
      }
    }

    const firstPt = allPoints[0];
    const origin = firstPt ? proj(firstPt) : null;

    // Project stop markers and suppress visual overlaps within 8px
    const projectedStops: [number, number][] = [];
    for (const s of stops ?? []) {
      const pt = proj(s);
      if (!pt) continue;
      if (origin && Math.hypot(pt[0] - origin[0], pt[1] - origin[1]) < 9) {
        continue;
      }
      const overlaps = projectedStops.some(
        (p) => Math.hypot(pt[0] - p[0], pt[1] - p[1]) < 8,
      );
      if (!overlaps) {
        projectedStops.push(pt);
      }
    }

    return {
      landPath: land ?? "",
      groundPaths: ground,
      flightPaths: flights,
      originPoint: origin,
      stopPoints: projectedStops,
    };
  }, [track, stops]);

  return (
    <div className="trip-card-map">
      <svg
        viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        className="trip-map-svg"
        role="img"
        aria-label={`Route map for ${name}`}
      >
        <path d={landPath} className="trip-map-land" />
        {flightPaths.map((d, idx) => (
          <path key={`f-${idx}`} d={d} className="trip-map-flight" />
        ))}
        {groundPaths.map((d, idx) => (
          <path key={`g-${idx}`} d={d} className="trip-map-ground" />
        ))}
        {stopPoints.map(([cx, cy], idx) => (
          <g key={`s-${idx}`} className="trip-map-stop">
            <circle cx={cx} cy={cy} r={6.5} className="trip-map-stop-halo" />
            <circle cx={cx} cy={cy} r={3.2} className="trip-map-stop-dot" />
          </g>
        ))}
        {originPoint && (
          <circle
            cx={originPoint[0]}
            cy={originPoint[1]}
            r={3.5}
            className="trip-map-origin"
          />
        )}
      </svg>
    </div>
  );
};
