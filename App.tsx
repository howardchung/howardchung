import React, { useEffect, useState } from "react";
import "./App.css";
import { CountriesMap, type CountryVisit } from "./CountriesMap";

function useFetch<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  useEffect(() => {
    if (url) {
      let ignore = false;
      fetch(url)
        .then((response) => (response.ok ? response.json() : []))
        .then((json) => {
          if (!ignore) {
            setData(json);
          }
        });
      return () => {
        ignore = true;
      };
    }
  }, [url]);
  return data;
}

const colors = [
  "is-primary",
  "is-link",
  "is-info",
  "is-warning",
  "is-danger",
  "is-success",
  "is-dark",
];

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

type StateVisit = {
  state: string;
  day?: number;
  city?: string;
  arrive?: string;
  poi?: string;
};

type Park = {
  name: string;
  state: string;
  visited?: string;
  flight?: boolean;
  boat?: boolean;
  visuals?: number;
  vibes?: number;
  activities?: number;
  total?: number;
};

type TripStat = {
  value: string;
  label: string;
};

type Trip = {
  name: string;
  year: number;
  month?: number | string;
  description?: string;
  url?: string;
  image?: string;
};

const getMonthNumber = (month?: number | string): number => {
  if (typeof month === "number") {
    return month;
  }
  if (typeof month === "string") {
    const idx = MONTHS.findIndex((m) =>
      month.toLowerCase().startsWith(m.toLowerCase()),
    );
    return idx >= 0 ? idx + 1 : 0;
  }
  return 0;
};

const formatTripDate = (trip: Trip): string => {
  if (typeof trip.month === "number" && trip.month >= 1 && trip.month <= 12) {
    return `${MONTHS[trip.month - 1]} ${trip.year}`;
  }
  if (typeof trip.month === "string" && trip.month.trim()) {
    return `${trip.month.trim()} ${trip.year}`;
  }
  return `${trip.year}`;
};

const isDevProject = (url: string | null) => url?.startsWith("https://www.npmjs.com") || url?.startsWith("https://github.com");

const App = () => {
  const data = useFetch<{ facts: string[] } & any>("/data.json");
  const howardData =
    useFetch<Repos>(
      "https://api.github.com/users/howardchung/repos?per_page=100",
    ) ?? [];
  const odotaData =
    useFetch<Repos>("https://api.github.com/users/odota/repos?per_page=100") ??
    [];
  const githubRepos = [...howardData, ...odotaData].filter(
    (repo) => repo.full_name !== "odota/web" && repo.full_name !== "odota/docs",
  );
  githubRepos.sort((a: Repo, b: Repo) => {
    const aScore = a.stargazers_count + (isDevProject(a.homepage) ? -100000 : 0);
    const bScore = b.stargazers_count + (isDevProject(b.homepage) ? -100000 : 0);
    return bScore - aScore;
  });
  const languages = new Set<string>(githubRepos.map(repo => repo.language ?? ""));
  const colorMap = new Map<string, string>();
  let i = 0;
  for (let language of languages) {
    if (language) {
      colorMap.set(language, colors[i % colors.length]);
      i += 1;
    }
  }
  // setInterval(
  //   () =>
  //     this.setState({
  //       factIndex: (this.state.factIndex + 1) % data.facts.length
  //     }),
  //   2000
  // );
  if (!data) {
    return null;
  }
  const trips: Trip[] = [...(data.trips?.content ?? [])].sort(
    (a, b) =>
      b.year - a.year || getMonthNumber(b.month) - getMonthNumber(a.month),
  );
  const tripYears = Array.from(new Set(trips.map((t) => t.year))).sort(
    (a, b) => b - a,
  );
  const yearColorMap = new Map<number, string>();
  const states: StateVisit[] = data.trips?.states ?? [];
  const parks: Park[] = data.trips?.parks ?? [];
  const visitedCountries: CountryVisit[] = data.trips?.countries ?? [];
  const visitedParksCount = parks.filter((p) => Boolean(p.visited)).length;
  const tripStats: TripStat[] = [
    ...(states.length > 0
      ? [
          {
            value: `${states.length}/50`,
            label: "States",
          },
        ]
      : []),
    ...(parks.length > 0
      ? [
          {
            value: `${visitedParksCount}/${parks.length}`,
            label: "National Parks",
          },
        ]
      : []),
    ...(visitedCountries.length > 0
      ? [
          {
            value: String(visitedCountries.length),
            label: "Countries",
          },
        ]
      : []),
  ];
  tripYears.forEach((year, idx) => {
    yearColorMap.set(year, colors[idx % colors.length]);
  });
  const json = {
    full_name: data.full_name,
    phone: data.phone,
    email: data.email,
    url: data.url,
    gender: data.gender,
    height_cm: data.height_cm,
    right_handed: data.right_handed,
    hand_span_cm: data.hand_span_cm,
    shoe_size: data.shoe_size,
    birth_time: data.birth_time,
    birth_latlng: data.birth_latlng,
    languages: data.languages,
    activities: data.activities,
    skills: data.skills,
  };
  return (
    <div data-theme="dark" className="columns is-multiline">
      <div className="column is-half-tablet is-one-quarter-widescreen">
        <div style={{ padding: "10px" }}>
          <p className="title">{data.full_name}</p>
          <p className="subtitle">{data.occupation}</p>
          <div style={{ textAlign: "center" }}>
            {data.links.map((l: any) => (
              <a
                key={l.url}
                href={l.url}
                target="_blank"
                rel="noreferrer"
                title={l.name}
              >
                <i
                  style={{ fontSize: "40px", marginRight: "16px" }}
                  className={l.fa}
                />
              </a>
            ))}
          </div>
          <figure className="image">
            <img
              alt="howard"
              src="./profile.jpg"
              style={{
                height: "400px",
                width: "initial",
                maxWidth: "100%",
                objectFit: "contain",
                paddingTop: "10px",
                margin: "0 auto",
              }}
            />
          </figure>
          <div style={{ textAlign: "center" }}>{data.caption}</div>
          <br />
          <pre
            style={{
              whiteSpace: "pre-wrap",
            }}
          >
            {data.bio}
          </pre>
        </div>
      </div>
      <div className="column is-half-tablet is-one-quarter-widescreen">
        <div style={{ padding: "10px" }}>
          <p className="title">{data.projects.title}</p>
          <p className="subtitle">{data.projects.subtitle}</p>
          <div style={{ display: "flex", gap: "8px", flexDirection: "column" }}>
            {githubRepos
              .filter((repo: Repo) => repo.homepage && !repo.fork)
              .map((repo: Repo) => {
                return (
                  <div
                    key={repo.id}
                    style={{
                      position: "relative",
                      height: 300,
                      backgroundColor: "black",
                      backgroundRepeat: "no-repeat",
                      backgroundImage: `url(${
                        repo.homepage?.endsWith(".jpg")
                          ? repo.homepage
                          : `${repo.full_name.replace("/", "_")}.png`
                      })`,
                      backgroundSize: "contain",
                    }}
                  >
                    <div
                      style={{
                        position: "absolute",
                        bottom: 0,
                        left: 0,
                        padding: "4px",
                        width: "100%",
                        background: "black",
                      }}
                    >
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <a href={repo?.homepage ?? ""}>
                          {(repo.description?.includes(":") &&
                            repo.description?.split(":")[0]) ||
                            (repo.full_name.startsWith("odota") ? repo.full_name : repo.name)}
                        </a>
                        <span>({new Date(repo.created_at).getFullYear()})</span>
                        {repo.language && (
                          <span
                            className={`tag ${colorMap.get(repo.language ?? "")}`}
                          >
                            {repo.language}
                          </span>
                        )}
                        <span className="tag is-dark">
                          <a href={repo.html_url} target="_blank">
                            ★{repo?.stargazers_count}
                          </a>
                        </span>
                      </div>
                      <div>
                        {repo.description?.split(":")[1] || repo.description}
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      </div>
      {data.trips && (
        <div className="column is-half-tablet is-one-quarter-widescreen">
          <div style={{ padding: "10px" }}>
            <p className="title">{data.trips.title}</p>
            <p className="subtitle">{data.trips.subtitle}</p>
            {tripStats.length > 0 && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: `repeat(${tripStats.length}, 1fr)`,
                  gap: "8px",
                  marginBottom: "12px",
                }}
              >
                {tripStats.map((stat: TripStat) => (
                  <div
                    key={stat.label}
                    style={{
                      backgroundColor: "black",
                      borderRadius: "4px",
                      padding: "10px 6px",
                      textAlign: "center",
                    }}
                  >
                    <div style={{ fontSize: "1.25rem", fontWeight: 700 }}>
                      {stat.value}
                    </div>
                    <div style={{ fontSize: "0.75rem", opacity: 0.75 }}>
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <CountriesMap visitedCountries={visitedCountries} />
            <div style={{ display: "flex", gap: "8px", flexDirection: "column" }}>
              {trips.map((trip) => {
                return (
                  <div
                    key={`${trip.name}-${trip.year}`}
                    style={{
                      backgroundColor: "black",
                      borderRadius: "4px",
                      overflow: "hidden",
                    }}
                  >
                    {trip.image && (
                      <div
                        style={{
                          height: 200,
                          backgroundRepeat: "no-repeat",
                          backgroundPosition: "center",
                          backgroundImage: `url(${trip.image})`,
                          backgroundSize: "cover",
                        }}
                      />
                    )}
                    <div style={{ padding: "8px 10px" }}>
                      <div
                        style={{
                          display: "flex",
                          gap: "6px",
                          alignItems: "center",
                          flexWrap: "wrap",
                        }}
                      >
                        {trip.url ? (
                          <a href={trip.url} target="_blank" rel="noreferrer">
                            {trip.name}
                          </a>
                        ) : (
                          <strong>{trip.name}</strong>
                        )}
                        <span className={`tag ${yearColorMap.get(trip.year)}`}>
                          {formatTripDate(trip)}
                        </span>
                      </div>
                      {trip.description && (
                        <div style={{ marginTop: "4px" }}>
                          {trip.description}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
      <div className="column is-half-tablet is-one-quarter-widescreen">
        <div style={{ padding: "10px" }}>
          <p className="title">{data.json.title}</p>
          <p className="subtitle">{data.json.subtitle}</p>
          <div>
            <pre>{JSON.stringify(json, null, 2)}</pre>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
