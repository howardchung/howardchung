import React, { useMemo, useState } from "react";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import worldData from "world-atlas/countries-110m.json";

const SHEET_TO_GEO_NAME: Record<string, string> = {
  "United States": "United States of America",
  "Korea, South": "South Korea",
  "Korea, North": "North Korea",
  "The Bahamas": "Bahamas",
  "Bosnia and Herzegovina": "Bosnia and Herz.",
  "Central African Republic": "Central African Rep.",
  "Congo, Republic of the": "Congo",
  "Congo, Democratic Republic of the": "Dem. Rep. Congo",
  "Cote d'Ivoire": "Côte d'Ivoire",
  "Czech Republic": "Czechia",
  "Dominican Republic": "Dominican Rep.",
  "East Timor": "Timor-Leste",
  "Equatorial Guinea": "Eq. Guinea",
  "The Gambia": "Gambia",
  "Myanmar (Burma)": "Myanmar",
  "Serbia (Yugoslavia)": "Serbia",
  "Solomon Islands": "Solomon Is.",
  "South Sudan": "S. Sudan",
  Swaziland: "eSwatini",
};

// Coordinates [lon, lat] for microstates and small islands omitted from 110m polygons
const MICROSTATE_COORDS: Record<string, [number, number]> = {
  Andorra: [1.5218, 42.5063],
  "Antigua and Barbuda": [-61.7964, 17.0608],
  Bahrain: [50.5577, 26.0667],
  Barbados: [-59.5432, 13.1939],
  "Cape Verde": [-23.6052, 15.1201],
  Comoros: [43.3333, -11.6455],
  Dominica: [-61.371, 15.415],
  "Federated States of Micronesia": [158.215, 6.8874],
  Grenada: [-61.679, 12.1165],
  Kiribati: [-157.363, 1.8709],
  Liechtenstein: [9.5554, 47.166],
  Maldives: [73.2207, 3.2028],
  Malta: [14.3754, 35.9375],
  "Marshall Islands": [171.1845, 7.1315],
  Mauritius: [57.5522, -20.3484],
  Monaco: [7.4246, 43.7384],
  Nauru: [166.9315, -0.5228],
  Palau: [134.5825, 7.515],
  "Saint Kitts and Nevis": [-62.783, 17.3578],
  "Saint Lucia": [-60.9789, 13.9094],
  "Saint Vincent and the Grenadines": [-61.2872, 12.9843],
  Samoa: [-172.1046, -13.759],
  "San Marino": [12.4578, 43.9424],
  "Sao Tome and Principe": [6.6131, 0.1864],
  Seychelles: [55.492, -4.6796],
  Singapore: [103.8198, 1.3521],
  Tonga: [-175.1982, -21.179],
  Tuvalu: [177.6493, -7.1095],
  "Vatican City": [12.4534, 41.9029],
};

export type CountryVisit = {
  name: string;
  visited: string;
  note?: string;
};

type CountryFeature = Feature<Geometry, { name: string }>;

const MAP_WIDTH = 640;
const MAP_HEIGHT = 330;

export const CountriesMap: React.FC<{
  visitedCountries: CountryVisit[];
}> = ({ visitedCountries }) => {
  const [hovered, setHovered] = useState<{
    name: string;
    visited?: string;
    note?: string;
  } | null>(null);
  const [isTableExpanded, setIsTableExpanded] = useState(false);

  const { countries, projection, pathGenerator } = useMemo(() => {
    const topology = worldData as unknown as Topology<{
      countries: GeometryCollection<{ name: string }>;
    }>;
    const fc = feature(
      topology,
      topology.objects.countries,
    ) as unknown as FeatureCollection<Geometry, { name: string }>;
    const filtered: CountryFeature[] = fc.features.filter(
      (f) => f.properties?.name !== "Antarctica",
    );
    const proj = geoNaturalEarth1().fitExtent(
      [
        [8, 8],
        [MAP_WIDTH - 8, MAP_HEIGHT - 8],
      ],
      { type: "FeatureCollection", features: filtered },
    );
    return {
      countries: filtered,
      projection: proj,
      pathGenerator: geoPath(proj),
    };
  }, []);

  const visitedByGeoName = useMemo(() => {
    const map = new Map<string, CountryVisit>();
    for (const c of visitedCountries) {
      map.set(SHEET_TO_GEO_NAME[c.name] ?? c.name, c);
    }
    return map;
  }, [visitedCountries]);

  const visitedMicrostates = useMemo(
    () => visitedCountries.filter((c) => c.name in MICROSTATE_COORDS),
    [visitedCountries],
  );

  return (
    <div className="map-card">
      <svg
        viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        className="map-svg"
        role="img"
        aria-label="World map of visited countries"
      >
        {countries.map((country, idx) => {
          const geoName = country.properties?.name ?? "";
          const match = visitedByGeoName.get(geoName);
          const isHovered = hovered?.name === (match?.name ?? geoName);
          const d = pathGenerator(country) ?? "";
          const className = [
            "map-country",
            match ? "is-visited" : "",
            isHovered ? "is-hovered" : "",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <path
              key={`${country.id ?? geoName}-${idx}`}
              d={d}
              className={className}
              onMouseEnter={() =>
                setHovered({
                  name: match?.name ?? geoName,
                  visited: match?.visited,
                  note: match?.note,
                })
              }
              onMouseLeave={() => setHovered(null)}
            />
          );
        })}
        {visitedMicrostates.map((c) => {
          const coords = projection(MICROSTATE_COORDS[c.name]);
          if (!coords) return null;
          const isHovered = hovered?.name === c.name;
          return (
            <circle
              key={c.name}
              cx={coords[0]}
              cy={coords[1]}
              r={isHovered ? 4.5 : 3.2}
              className={`map-microstate${isHovered ? " is-hovered" : ""}`}
              onMouseEnter={() =>
                setHovered({
                  name: c.name,
                  visited: c.visited,
                  note: c.note,
                })
              }
              onMouseLeave={() => setHovered(null)}
            />
          );
        })}
      </svg>
      <div className="map-status">
        {hovered ? (
          <span>
            <strong>{hovered.name}</strong>
            {hovered.visited
              ? ` · Visited ${hovered.visited}${hovered.note ? ` (${hovered.note})` : ""}`
              : " · Not yet visited"}
          </span>
        ) : (
          <span>
            {visitedCountries.length} countries visited · Hover a country for
            details
          </span>
        )}
      </div>
      {visitedCountries.length > 0 && (
        <div className="map-table-section">
          <button
            type="button"
            aria-expanded={isTableExpanded}
            onClick={() => setIsTableExpanded((prev) => !prev)}
            className="map-toggle-btn"
          >
            <span>
              {isTableExpanded ? "Hide" : "Show"} visited countries (
              {visitedCountries.length})
            </span>
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className={`map-toggle-chevron${isTableExpanded ? " is-expanded" : ""}`}
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>
          {isTableExpanded && (
            <div className="countries-table-wrap">
              <table className="countries-table">
                <thead>
                  <tr>
                    <th className="countries-col-index">#</th>
                    <th>Country</th>
                    <th className="countries-col-date">Date Visited</th>
                  </tr>
                </thead>
                <tbody>
                  {visitedCountries.map((c, idx) => {
                    const isHovered = hovered?.name === c.name;
                    return (
                      <tr
                        key={`${c.name}-${c.visited}`}
                        className={isHovered ? "is-hovered" : undefined}
                        onMouseEnter={() =>
                          setHovered({
                            name: c.name,
                            visited: c.visited,
                            note: c.note,
                          })
                        }
                        onMouseLeave={() => setHovered(null)}
                      >
                        <td className="countries-col-index">{idx + 1}</td>
                        <td>
                          {c.name}
                          {c.note && (
                            <span className="countries-note"> ({c.note})</span>
                          )}
                        </td>
                        <td className="countries-col-date">{c.visited}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
