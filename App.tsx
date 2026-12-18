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
  "tag-primary",
  "tag-link",
  "tag-info",
  "tag-warning",
  "tag-danger",
  "tag-success",
  "tag-dark",
];

const SocialIcon = ({ name }: { name: string }) => {
  switch (name.toLowerCase()) {
    case "github":
      return (
        <svg className="social-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2z" />
        </svg>
      );
    case "linkedin":
      return (
        <svg className="social-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
        </svg>
      );
    case "facebook":
      return (
        <svg className="social-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h7v-7h-2v-3h2V9.5A3.5 3.5 0 0 1 15.5 6H18v3h-2a1 1 0 0 0-1 1v1h3v3h-3v7h4a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2z" />
        </svg>
      );
    case "instagram":
      return (
        <svg className="social-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z" />
        </svg>
      );
    case "resume":
      return (
        <svg className="social-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm-1 2 5 5h-5V4zM8 13h8v1.5H8V13zm0 3h8v1.5H8V16zm0-6h3v1.5H8V10z" />
        </svg>
      );
    default:
      return (
        <svg className="social-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7zm5 16H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7h-2v7z" />
        </svg>
      );
  }
};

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

type ProjectRepo = {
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
  const githubRepos: ProjectRepo[] = [...(data?.projects?.repos ?? [])].filter(
    (repo: ProjectRepo) =>
      repo.full_name !== "odota/web" && repo.full_name !== "odota/docs",
  );
  githubRepos.sort((a: ProjectRepo, b: ProjectRepo) => {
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
    <div className="columns">
      <div className="column">
        <div className="section-block">
          <p className="title">{data.full_name}</p>
          <p className="subtitle">{data.occupation}</p>
          <div className="social-links">
            {data.links.map((l: any) => (
              <a
                key={l.url}
                href={l.url}
                target="_blank"
                rel="noreferrer"
                title={l.name}
                aria-label={l.name}
                className="social-link"
              >
                <SocialIcon name={l.name} />
              </a>
            ))}
          </div>
          <figure>
            <img
              alt="howard"
              src="./profile.jpg"
              className="profile-image"
            />
          </figure>
          <div className="profile-caption">{data.caption}</div>
          <pre className="bio-text">{data.bio}</pre>
        </div>
        <div className="section-block">
          <p className="title">{data.json.title}</p>
          <p className="subtitle">{data.json.subtitle}</p>
          <div>
            <pre>{JSON.stringify(json, null, 2)}</pre>
          </div>
        </div>
      </div>
      <div className="column">
        <div className="section-block">
          <p className="title">{data.projects.title}</p>
          <p className="subtitle">{data.projects.subtitle}</p>
          <div className="card-stack">
            {githubRepos
              .filter((repo: ProjectRepo) => repo.homepage && !repo.fork)
              .map((repo: ProjectRepo) => {
                return (
                  <div
                    key={repo.id}
                    className="project-card"
                    style={{
                      backgroundImage: `url(${repo.full_name.replace("/", "_")}.png)`,
                    }}
                  >
                    <div className="project-overlay">
                      <div className="project-header">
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
                        <span className="tag tag-dark">
                          <a href={repo.html_url} target="_blank" rel="noreferrer">
                            ★{repo?.stargazers_count}
                          </a>
                        </span>
                      </div>
                      <div className="project-description">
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
        <div className="column">
          <div className="section-block">
            <p className="title">{data.trips.title}</p>
            <p className="subtitle">{data.trips.subtitle}</p>
            {tripStats.length > 0 && (
              <div
                className="trip-stats"
                style={{
                  gridTemplateColumns: `repeat(${tripStats.length}, 1fr)`,
                }}
              >
                {tripStats.map((stat: TripStat) => (
                  <div key={stat.label} className="trip-stat-card">
                    <div className="trip-stat-value">{stat.value}</div>
                    <div className="trip-stat-label">{stat.label}</div>
                  </div>
                ))}
              </div>
            )}
            <CountriesMap visitedCountries={visitedCountries} />
            <div className="card-stack">
              {trips.map((trip) => {
                return (
                  <div
                    key={`${trip.name}-${trip.year}`}
                    className="trip-card"
                  >
                    {trip.image && (
                      <div
                        className="trip-card-image"
                        style={{
                          backgroundImage: `url(${trip.image})`,
                        }}
                      />
                    )}
                    <div className="trip-card-body">
                      <div className="trip-card-header">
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
                        <div className="trip-card-description">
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
    </div>
  );
};

export default App;
