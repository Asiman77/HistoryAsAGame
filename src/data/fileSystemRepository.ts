import fs from "node:fs/promises";
import path from "node:path";
import {
  Battle,
  CommandersFile,
  CommemorationsFile,
  Conflict,
  CurriculumGrade,
  DEFAULT_SUBJECT,
  Era,
  EventsFile,
  GlossaryFile,
  HeroesFile,
  type LifeEvent,
  Person,
  PlacesFile,
  PlannedFile,
  Polity,
  ReignsFile,
  type Relation,
  RelationsFile,
  RulersFile,
  Settlement,
  SoundtrackFile,
  State,
  type StateStep,
  StateStepsFile,
  TerritoryRegistryFile,
  TerritorySnapshot,
  type TerritorySnapshotMeta,
  TerritorySnapshotSource,
  ThemeFile,
  type WarDay,
  WarDaysFile,
  WorldEventsFile,
} from "@/domain/schema";
import { buildRegistry, entityPath, type Registry } from "@/domain/registry";
import { resolveThemes, type ThemeMap } from "@/lib/theme";
import { buildHistoryIndex, type IndexedEvent } from "@/lib/historyIndex";
import type { HistoryRepository, PersonFilter } from "./repository";

/**
 * Reads data/ at build time. Persons are discovered by scanning
 * data/persons/<id>/, so adding a person means adding a folder.
 */
export class FileSystemRepository implements HistoryRepository {
  private cache = new Map<string, Promise<unknown>>();

  constructor(private readonly root: string = path.join(process.cwd(), "data")) {}

  private memo<T>(key: string, load: () => Promise<T>): Promise<T> {
    if (!this.cache.has(key)) this.cache.set(key, load());
    return this.cache.get(key) as Promise<T>;
  }

  private async readJson(...segments: string[]): Promise<unknown> {
    const file = path.join(this.root, ...segments);
    return JSON.parse(await fs.readFile(file, "utf8"));
  }

  private async exists(...segments: string[]): Promise<boolean> {
    try {
      await fs.access(path.join(this.root, ...segments));
      return true;
    } catch {
      return false;
    }
  }

  private async jsonFiles(dir: string): Promise<string[]> {
    const entries = await fs.readdir(path.join(this.root, dir));
    return entries.filter((f) => f.endsWith(".json")).sort();
  }

  listEras(): Promise<Era[]> {
    return this.memo("eras", async () => {
      const files = await this.jsonFiles("eras");
      const eras = await Promise.all(files.map(async (f) => Era.parse(await this.readJson("eras", f))));
      return eras.sort((a, b) => a.startYear - b.startYear);
    });
  }

  listThemes(): Promise<ThemeMap> {
    return this.memo("themes", async () => {
      const files = await this.jsonFiles("themes");
      return resolveThemes(await Promise.all(files.map(async (f) => ThemeFile.parse(await this.readJson("themes", f)))));
    });
  }

  private allPersons(): Promise<Person[]> {
    return this.memo("persons", async () => {
      const dirs = await fs.readdir(path.join(this.root, "persons"), { withFileTypes: true });
      const persons = await Promise.all(
        dirs
          .filter((d) => d.isDirectory())
          .map(async (d) => Person.parse(await this.readJson("persons", d.name, "person.json"))),
      );
      return persons.sort(
        (a, b) =>
          (a.featuredOrder ?? Infinity) - (b.featuredOrder ?? Infinity) ||
          a.birth.date.year - b.birth.date.year,
      );
    });
  }

  async listPersons(filter?: PersonFilter): Promise<Person[]> {
    const persons = await this.allPersons();
    return persons.filter(
      (p) =>
        (!filter?.eraId || p.eraIds.includes(filter.eraId)) &&
        (!filter?.tag || p.tags.includes(filter.tag)),
    );
  }

  async getPerson(id: string): Promise<Person | null> {
    return (await this.allPersons()).find((p) => p.id === id) ?? null;
  }

  getEvents(personId: string): Promise<LifeEvent[]> {
    return this.memo(`events:${personId}`, async () => {
      if (!(await this.exists("persons", personId, "events.json"))) return [];
      const { events } = EventsFile.parse(await this.readJson("persons", personId, "events.json"));
      return [...events].sort((a, b) => a.order - b.order);
    });
  }

  async getRelations(personId: string): Promise<Relation[]> {
    const all = await this.memo("relations", async () =>
      (await this.exists("relations.json"))
        ? RelationsFile.parse(await this.readJson("relations.json")).relations
        : [],
    );
    return all.filter((r) => r.from === personId || r.to === personId);
  }

  getGlossary() {
    return this.memo("glossary", async () =>
      (await this.exists("glossary.json"))
        ? GlossaryFile.parse(await this.readJson("glossary.json")).entries
        : [],
    );
  }

  listCommemorations() {
    return this.memo("commemorations", async () =>
      (await this.exists("commemorations.json")) ? CommemorationsFile.parse(await this.readJson("commemorations.json")).days : [],
    );
  }

  listPlaces() {
    return this.memo("places", async () =>
      (await this.exists("places.json")) ? PlacesFile.parse(await this.readJson("places.json")).places : [],
    );
  }

  private registry() {
    return this.memo("territory-registry", async () =>
      TerritoryRegistryFile.parse(await this.readJson("territories", "registry.json")),
    );
  }

  listPolities(): Promise<Polity[]> {
    return this.memo("polities", async () => {
      const files = await this.jsonFiles("polities");
      return Promise.all(files.map(async (f) => Polity.parse(await this.readJson("polities", f))));
    });
  }

  listRulers() {
    return this.memo("rulers", async () =>
      (await this.exists("rulers.json")) ? RulersFile.parse(await this.readJson("rulers.json")).rulers : [],
    );
  }

  listReigns() {
    return this.memo("reigns", async () =>
      (await this.exists("reigns.json")) ? ReignsFile.parse(await this.readJson("reigns.json")).reigns : [],
    );
  }

  listTerritorySnapshots(): Promise<TerritorySnapshotMeta[]> {
    return this.memo("territory-snapshots", async () => {
      if (!(await this.exists("territories", "snapshots"))) return [];
      const polities = await this.listPolities();
      const byId = new Map(polities.map((p) => [p.id, p]));
      const files = await this.jsonFiles(path.join("territories", "snapshots"));
      const metas = await Promise.all(
        files.map(async (f): Promise<TerritorySnapshotMeta> => {
          const s = TerritorySnapshotSource.parse(await this.readJson("territories", "snapshots", f));
          return {
            id: s.id,
            year: s.year,
            title: s.title,
            certainty: s.certainty,
            ...(s.note ? { note: s.note } : {}),
            sources: s.sources,
            polities: s.polities.map((p) => {
              const meta = byId.get(p.polityId);
              return {
                id: p.polityId,
                name: p.name ?? meta?.name ?? { az: p.polityId },
                color: meta?.color ?? "#888888",
                ...(p.capitalId ? { capitalId: p.capitalId } : {}),
                ...(p.vassalOf ? { vassalOf: p.vassalOf } : {}),
                ...(p.regions ? { regions: p.regions } : {}),
                ...(p.iso ? { iso: p.iso } : {}),
              };
            }),
          };
        }),
      );
      return metas.sort((a, b) => a.year - b.year);
    });
  }

  listWorldEvents() {
    return this.memo("world-events", async () =>
      (await this.exists("world-events.json"))
        ? WorldEventsFile.parse(await this.readJson("world-events.json")).events
        : [],
    );
  }

  listStates(): Promise<State[]> {
    return this.memo("states", async () => {
      if (!(await this.exists("states"))) return [];
      const dirs = await fs.readdir(path.join(this.root, "states"), { withFileTypes: true });
      return Promise.all(dirs.filter((d) => d.isDirectory()).map(async (d) => State.parse(await this.readJson("states", d.name, "state.json"))));
    });
  }

  async getState(id: string): Promise<State | null> {
    return (await this.listStates()).find((s) => s.id === id) ?? null;
  }

  getStateSteps(id: string): Promise<StateStep[]> {
    return this.memo(`state-steps:${id}`, async () => {
      if (!(await this.exists("states", id, "steps.json"))) return [];
      const { steps } = StateStepsFile.parse(await this.readJson("states", id, "steps.json"));
      return [...steps].sort((a, b) => a.order - b.order);
    });
  }

  listConflicts(): Promise<Conflict[]> {
    return this.memo("conflicts", async () => {
      if (!(await this.exists("conflicts"))) return [];
      const dirs = await fs.readdir(path.join(this.root, "conflicts"), { withFileTypes: true });
      return Promise.all(dirs.filter((d) => d.isDirectory()).map(async (d) => Conflict.parse(await this.readJson("conflicts", d.name, "conflict.json"))));
    });
  }

  async getConflict(id: string): Promise<Conflict | null> {
    return (await this.listConflicts()).find((c) => c.id === id) ?? null;
  }

  getConflictDays(id: string): Promise<WarDay[]> {
    return this.memo(`war-days:${id}`, async () => {
      const { days } = WarDaysFile.parse(await this.readJson("conflicts", id, "days.json"));
      return [...days].sort((a, b) => a.order - b.order);
    });
  }

  async getConflictExtras(id: string) {
    const read = async <T>(file: string, parse: (raw: unknown) => T, fallback: T): Promise<T> =>
      (await this.exists("conflicts", id, file)) ? parse(await this.readJson("conflicts", id, file)) : fallback;
    const [settlements, heroes, commanders, tracks] = await Promise.all([
      read("settlements.json", (r) => Settlement.array().parse((r as { settlements: unknown }).settlements), []),
      read("heroes.json", (r) => HeroesFile.parse(r).heroes, []),
      read("commanders.json", (r) => CommandersFile.parse(r).commanders, []),
      read("soundtrack.json", (r) => SoundtrackFile.parse(r).tracks, []),
    ]);
    return { settlements, heroes, commanders, tracks };
  }

  listBattles(): Promise<Battle[]> {
    return this.memo("battles", async () => {
      const out: Battle[] = [];
      for (const c of await this.listConflicts()) {
        if (!(await this.exists("conflicts", c.id, "battles"))) continue;
        for (const f of await this.jsonFiles(path.join("conflicts", c.id, "battles")))
          out.push(Battle.parse(await this.readJson("conflicts", c.id, "battles", f)));
      }
      return out;
    });
  }

  listCurriculum(subject = DEFAULT_SUBJECT): Promise<CurriculumGrade[]> {
    return this.memo(`curriculum:${subject}`, async () => {
      if (!(await this.exists("curriculum", subject))) return [];
      const files = await this.jsonFiles(path.join("curriculum", subject));
      const grades = await Promise.all(files.map(async (f) => CurriculumGrade.parse(await this.readJson("curriculum", subject, f))));
      return grades.sort((a, b) => a.grade - b.grade);
    });
  }

  listPlanned() {
    return this.memo("planned", async () =>
      (await this.exists("planned.json")) ? PlannedFile.parse(await this.readJson("planned.json")).entities : [],
    );
  }

  getHistoryIndex(): Promise<IndexedEvent[]> {
    return this.memo("history-index", async () => {
      const [eras, places, persons, states, conflicts] = await Promise.all([
        this.listEras(),
        this.listPlaces(),
        this.allPersons(),
        this.listStates(),
        this.listConflicts(),
      ]);
      return buildHistoryIndex({
        eras,
        places,
        persons: await Promise.all(persons.map(async (person) => ({ person, events: await this.getEvents(person.id) }))),
        states: await Promise.all(states.map(async (state) => ({ state, steps: await this.getStateSteps(state.id) }))),
        conflicts: await Promise.all(conflicts.map(async (conflict) => ({ conflict, days: await this.getConflictDays(conflict.id) }))),
      });
    });
  }

  getTerritorySnapshot(id: string): Promise<TerritorySnapshot | null> {
    return this.memo(`territory:${id}`, async () => {
      const file = path.join(this.root, "..", "public", "data", "territories", `${id}.json`);
      try {
        return TerritorySnapshot.parse(JSON.parse(await fs.readFile(file, "utf8")));
      } catch {
        return null;
      }
    });
  }

  getRegistry(): Promise<Registry> {
    return this.memo("registry", async () => {
      const [persons, places, planned, states, conflicts, battles] = await Promise.all([
        this.allPersons(),
        this.listPlaces(),
        this.listPlanned(),
        this.listStates(),
        this.listConflicts(),
        this.listBattles(),
      ]);
      const conflictSims = await Promise.all(
        conflicts.map(async (c) => ({
          type: "conflict" as const,
          id: c.id,
          title: c.name,
          steps: (await this.getConflictDays(c.id)).map((d) => ({ id: d.id, title: d.title, year: d.date.year })),
        })),
      );
      const stateSims = await Promise.all(
        states.map(async (st) => ({
          type: "state" as const,
          id: st.id,
          title: st.name,
          ...(st.image ? { image: st.image } : {}),
          steps: (await this.getStateSteps(st.id)).map((x) => ({ id: x.id, title: x.title, year: x.date.year })),
        })),
      );
      const personSims = await Promise.all(
        persons.map(async (p) => ({
          type: "person" as const,
          id: p.id,
          title: p.shortName ?? p.name,
          ...(p.portrait ? { image: p.portrait } : {}),
          steps: (await this.getEvents(p.id)).map((e) => ({ id: e.id, title: e.title, year: e.date.year })),
        })),
      );
      return buildRegistry({
        simulations: [...personSims, ...stateSims, ...conflictSims],
        others: [
          ...places.map((pl) => ({ type: "place" as const, id: pl.id, title: pl.names.historical, url: entityPath("place", pl.id)! })),
          ...battles.map((b) => ({ type: "battle" as const, id: b.id, title: b.name, url: entityPath("conflict", b.conflictId, b.stepId)! })),
        ],
        planned,
      });
    });
  }
}
