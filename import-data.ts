import fs from "node:fs";

const WORKER_URL = "https://googlesheet.howardzchung.workers.dev/?url=";

const SHEETS = {
  countries:
    "https://sheets.googleapis.com/v4/spreadsheets/1ncCZhTWHoeNNTK_4Jq_G_KOEKBfpNY6uMEAFO9MoAJ0/values/Sheet1",
  parks:
    "https://sheets.googleapis.com/v4/spreadsheets/1KJfvp8HqppUxf-TwxMDq-PzeWU3m0rJvNiMSbtBwe5k/values/Parks",
  states:
    "https://sheets.googleapis.com/v4/spreadsheets/1RhitMMsitwQvPf3mcYvHHXmQLV0he6UknxNsh7JK23o/values/Sheet1",
};

const GITHUB_USERS = ["howardchung", "odota"];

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
    throw new Error(`Failed to fetch GitHub repos for ${user} (HTTP ${resp.status})`);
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

async function fetchSheetValues(name: string, apiUrl: string): Promise<string[][]> {
  const resp = await fetch(`${WORKER_URL}${apiUrl}`);
  if (!resp.ok) {
    throw new Error(`Failed to fetch ${name} sheet (HTTP ${resp.status})`);
  }
  const json = await resp.json();
  if (json.error) {
    throw new Error(`Google Sheets error for ${name}: ${json.error.message}`);
  }
  if (!Array.isArray(json.values)) {
    throw new Error(`Unexpected response format for ${name}`);
  }
  return json.values;
}

const [countryRows, parkRows, stateRows, ...repoLists] = await Promise.all([
  fetchSheetValues("countries", SHEETS.countries),
  fetchSheetValues("parks", SHEETS.parks),
  fetchSheetValues("states", SHEETS.states),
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

const dataPath = "./public/data.json";
const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
data.trips.states = states;
data.trips.parks = parks;
data.trips.countries = countries;
data.projects.repos = repos;
fs.writeFileSync(dataPath, JSON.stringify(data, null, 2) + "\n");

const visitedParks = parks.filter((p) => Boolean(p.visited)).length;
console.log(
  `Imported ${states.length} states, ${parks.length} parks (${visitedParks} visited), ${countries.length} countries, ${repos.length} GitHub repos into ${dataPath}`,
);
