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
    <div
      style={{
        backgroundColor: "black",
        borderRadius: "4px",
        padding: "8px",
        marginBottom: "12px",
      }}
    >
      <svg
        viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        style={{ width: "100%", height: "auto", display: "block" }}
        role="img"
        aria-label="World map of visited countries"
      >
        {countries.map((country, idx) => {
          const geoName = country.properties?.name ?? "";
          const match = visitedByGeoName.get(geoName);
          const isHovered = hovered?.name === (match?.name ?? geoName);
          const d = pathGenerator(country) ?? "";
          return (
            <path
              key={`${country.id ?? geoName}-${idx}`}
              d={d}
              fill={
                match
                  ? isHovered
                    ? "#36f5d6"
                    : "#00d1b2"
                  : isHovered
                    ? "#3a414d"
                    : "#242933"
              }
              stroke="#0d1015"
              strokeWidth={0.5}
              style={{ cursor: "pointer", transition: "fill 120ms ease" }}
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
              fill={isHovered ? "#36f5d6" : "#00d1b2"}
              stroke="#0d1015"
              strokeWidth={0.75}
              style={{ cursor: "pointer", transition: "r 120ms ease" }}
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
      <div
        style={{
          fontSize: "0.75rem",
          opacity: 0.8,
          marginTop: "4px",
          minHeight: "1.2em",
          textAlign: "center",
        }}
      >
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
        <div
          style={{
            marginTop: "8px",
            borderTop: "1px solid #242933",
            paddingTop: "6px",
          }}
        >
          <button
            type="button"
            aria-expanded={isTableExpanded}
            onClick={() => setIsTableExpanded((prev) => !prev)}
            style={{
              width: "100%",
              background: "transparent",
              border: "none",
              color: "inherit",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "4px 6px",
              fontSize: "0.8rem",
              opacity: 0.85,
            }}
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
              style={{
                transform: isTableExpanded ? "rotate(180deg)" : "rotate(0deg)",
                transition: "transform 150ms ease",
              }}
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>
          {isTableExpanded && (
            <div style={{ marginTop: "6px", overflowX: "auto" }}>
              <table className="countries-table">
                <thead>
                  <tr>
                    <th
                      style={{
                        borderColor: "#242933",
                        width: "1%",
                        whiteSpace: "nowrap",
                      }}
                    >
                      #
                    </th>
                    <th style={{ borderColor: "#242933" }}>Country</th>
                    <th
                      style={{
                        borderColor: "#242933",
                        textAlign: "right",
                      }}
                    >
                      Date Visited
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visitedCountries.map((c, idx) => {
                    const isHovered = hovered?.name === c.name;
                    return (
                      <tr
                        key={`${c.name}-${c.visited}`}
                        onMouseEnter={() =>
                          setHovered({
                            name: c.name,
                            visited: c.visited,
                            note: c.note,
                          })
                        }
                        onMouseLeave={() => setHovered(null)}
                        style={{
                          backgroundColor: isHovered
                            ? "rgba(0, 209, 178, 0.12)"
                            : "transparent",
                          transition: "background-color 120ms ease",
                        }}
                      >
                        <td
                          style={{
                            borderColor: "#1a1f27",
                            opacity: 0.65,
                            fontVariantNumeric: "tabular-nums",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {idx + 1}
                        </td>
                        <td style={{ borderColor: "#1a1f27" }}>
                          {c.name}
                          {c.note && (
                            <span style={{ opacity: 0.65 }}> ({c.note})</span>
                          )}
                        </td>
                        <td
                          style={{
                            borderColor: "#1a1f27",
                            textAlign: "right",
                            fontVariantNumeric: "tabular-nums",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {c.visited}
                        </td>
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
