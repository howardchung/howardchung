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

const [countryRows, parkRows, stateRows] = await Promise.all([
  fetchSheetValues("countries", SHEETS.countries),
  fetchSheetValues("parks", SHEETS.parks),
  fetchSheetValues("states", SHEETS.states),
]);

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
fs.writeFileSync(dataPath, JSON.stringify(data, null, 2) + "\n");

const visitedParks = parks.filter((p) => Boolean(p.visited)).length;
console.log(
  `Imported ${states.length} states, ${parks.length} parks (${visitedParks} visited), ${countries.length} countries into ${dataPath}`,
);
