# Filter-Konzept (Entwurf v3)

Visueller Entwurf: [filter-ui.html](filter-ui.html). Lokal ansehen mit `python3 -m http.server 8765 --directory design` und dann http://localhost:8765/filter-ui.html öffnen. Als `file://` lädt Bootstrap je nach Browser nicht.

Status: **umgesetzt** (`app/src/filters/`, `FilterButton.vue`, `FilterChip.vue`). Nur Desktop, keine eigene Mobile-Variante. Optionale Filter in der App: Label. Weight, Autor usw. sind im Mockup nur als „später“ angedeutet.

## Ziele

1. Status frei kombinierbar: New, Ready, Next Release
2. Filter „nur unassigned“
3. Milestone als Filter (mehrere gleichzeitig)
4. Filtern rein im Browser
5. Filter gilt auch für die Listenansicht
6. Weitere Filter ohne Umbau ergänzbar

## Heute

- `StatusFilter.vue`: `<select>` mit drei festen Werten `all | next | ready`, Start `next`
- `App.vue` → `issues` computed: zwei hartcodierte `if`-Zweige
- `IssueList.vue` liest `state.issues` direkt, der Filter wirkt dort nicht
- `selectedMilestone` hat zwei Aufgaben:
  - Server-Filter: `GET /graphql/issues?milestone=…`, neu geladen bei jedem Wechsel
  - Ziel beim Zuweisen: `assignIssue()` setzt diesen Milestone
- Backend (`api.php`, `/graphql/issues`): `fetchOpenIssues()` lädt **alle** offenen Issues und filtert erst danach in PHP auf „Milestone = X oder kein Milestone“.

## UI

- **Ort:** rechts in der App-Leiste, in allen Ansichten gleich (siehe [views.html](views.html), Variante B). Das Panel klappt nach links auf. Target Milestone steht in der Werkzeugleiste der Triage.
- **Zugeklappt:** Button im Stil eines Selects. Zeigt die Auswahl als Text (`Ready, Next Release · Unassigned`), dahinter die Trefferzahl als Badge. Leerer Filter → „Alle“. Ist etwas gewählt, ist der Button leicht blau hinterlegt. Zu lange Texte werden mit „…“ gekürzt, der volle Text steht im Tooltip.
- **Aufgeklappt:** Panel unter dem Button, überlagert die Seite. Pro Gruppe eine Zeile mit Toggle-Chips (Haken + Zahl). Darunter „Weitere“ mit optionalen Filtern. Fuss: „9 von 16 Issues“ + „Fertig“. „Zurücksetzen“ oben rechts, nur wenn etwas gewählt ist.
- **Änderungen wirken sofort**, ohne „Anwenden“. Schliessen über „Fertig“, Klick daneben oder Esc.
- **Sortierung:** letzte Zeile im Panel, etwas abgesetzt: `Alter · Weight · Zufall` als Einfachauswahl, daneben die Richtung als Link (`⇅ Neueste zuerst`, bei Zufall `⟳ Neu mischen`). Ersetzt „Sort by: …“ im Footer aller Ansichten.
- **Team, Liste, Drucken:** gleicher Button, gleicher Zustand. In Team neue Spalte „Unassigned“, nur sichtbar wenn es unassigned Treffer gibt. Drucken zeigt die gefilterten Issues als Karten.

## Verhalten

| Regel | Detail |
|---|---|
| Gruppen | Milestone · Status · Assignee (fest), weitere über „Weitere“ |
| Innerhalb einer Gruppe | ODER |
| Zwischen Gruppen | UND |
| Leere Gruppe | filtert nicht |
| Status-Optionen | fest: New, Ready, Next Release. Andere Status (z.B. In progress) sind nur sichtbar, wenn die Status-Gruppe leer ist |
| Milestone-Optionen | aktive Milestones aus `/milestones` + „Ohne Milestone“. Das Target Milestone ist mit einem Tag markiert, sonst keine Kopplung |
| Assignee-Optionen | „Unassigned“ und als Gegenstück „Assigned“ (später einzelne Personen möglich) |
| Zähler am Chip | Treffer mit dieser Option unter den *anderen* aktiven Gruppen (facettiert) |
| Start | Status = Next Release, sonst leer (wie heute) |
| Persistenz | keine. Nach einem Reload wieder Startzustand |
| Zurücksetzen | alle Gruppen leer, optionale Gruppen entfernt → „Alle“ |
| Target Milestone | nur noch Ziel beim Zuweisen. Kein Reload, kein Einfluss auf den Filter |
| Navigation | aktuelles Issue über `iid` merken statt über Index |
| Filterwechsel | aktuelles Issue bleibt, wenn es passt, sonst erstes Treffer-Issue |
| Issue passt nach Zuweisen/Unassign nicht mehr | automatisch zum nächsten Treffer (am Ende: zum vorherigen). Hinweis „#426 an Anna zugewiesen … ausgeblendet“ mit „Rückgängig“, bis zur nächsten Aktion |
| Issue passt weiterhin | Ansicht bleibt stehen (wie heute) |
| Sortierung | Alter (iid), Weight (ohne Weight = 0, bei Gleichstand neueste zuerst), Zufall (stabil pro Mischvorgang). Neue Wahl beginnt absteigend, Klick auf die aktive oder auf den Richtungs-Link dreht um bzw. mischt neu |
| Start-Sortierung | Alter, neueste zuerst (= Reihenfolge vom Server) |
| Nach dem Umsortieren | Triage beginnt beim ersten Issue der neuen Reihenfolge |
| Sortierung und „Zurücksetzen“ | Zurücksetzen betrifft nur die Filter |
| Zähler an Personen-Buttons | Issues im Target Milestone oder ohne Milestone, also dieselbe Menge, die früher vom Server geladen wurde |

## Filtern im Browser

- `loadIssues()` ruft `/graphql/issues` **ohne** `?milestone=` auf und lädt einmal alle offenen Issues.
- `watch(selectedMilestone, loadIssues)` entfällt.
- Neu vom Server nur über „Reload All“ bzw. „Reload Issue“.
- Backend: keine Änderung nötig.
- Hinweis: Die Antwort wird grösser als heute, weil auch Issues anderer Milestones kommen. Das Backend lädt sie aber heute schon alle von GitLab, nur die Übertragung zum Browser wächst.

## Datenmodell

```ts
// src/filters/types.ts
export interface FilterOption {
	value: string;          // 'Ready', '2026.12', 'none', User-ID …
	label: string;
	color?: string;
	tag?: string;           // z.B. "Target"
}

export interface FilterDefinition {
	id: string;
	label: string;
	pinned: boolean;        // true = immer im Panel, false = unter "Weitere"
	options(issues: IIssue[], ctx: FilterContext): FilterOption[];
	matches(issue: IIssue, value: string): boolean;
}

export interface FilterContext {
	milestones: any[];
	targetMilestone: number;
	users: IUser[];
}

// fehlender Key = optionale Gruppe nicht aktiv; [] = aktiv, aber keine Auswahl
export type FilterState = Record<string, string[]>;
```

```ts
// src/filters/index.ts
export const FILTERS: FilterDefinition[] = [milestoneFilter, statusFilter, assigneeFilter];

export const START_STATE: FilterState = { status: ['Next Release'] };

export function matchesFilters(issue: IIssue, state: FilterState, exceptId?: string): boolean;
export function applyFilters(issues: IIssue[], state: FilterState): IIssue[];
export function facetCount(issues: IIssue[], state: FilterState, filterId: string, value: string): number;
export function summarize(state: FilterState, issues: IIssue[], ctx: FilterContext): string;
```

**Neuer Filter** = eine Datei mit einer `FilterDefinition` + Eintrag in `FILTERS`. Panel, Button-Text und Zähler ergeben sich daraus. Kandidaten: Label, Weight, Autor, einzelne Personen in der Assignee-Gruppe.

## Betroffene Dateien

| Datei | Änderung |
|---|---|
| `src/filters/*` | neu: Typen, Registry, Definitionen; `sort.ts` für die Sortierung |
| `src/components/FilterButton.vue` | neu, ersetzt `StatusFilter.vue`: Button + Panel. Props: `modelValue: FilterState`, `issues` |
| `src/components/FilterChip.vue` | neu: Toggle-Chip mit Haken und Zähler |
| `src/useStore.ts` | `filterState`, `filteredIssues` (computed), `selectedIssueIid` statt `selectedIssueIndex`, `issueCountPerPerson` auf Target Milestone einschränken |
| `src/App.vue` | `StatusFilter` → `FilterButton`. `loadIssues()` ohne Milestone-Parameter, kein Reload bei Milestone-Wechsel. Auto-Weiter + Hinweis nach dem Zuweisen. Suche und Print nutzen `filteredIssues`. In der Listenansicht Target-Milestone-Select durch `FilterButton` ersetzen |
| `src/components/IssueList.vue` | nutzt `filteredIssues`. Neue Spalte „Unassigned“ |
| `backend/` | keine Änderung |

## Entscheidungen

| Frage | Entschieden |
|---|---|
| Welche Status als Chips? | New, Ready, Next Release |
| Startzustand? | wie heute: Next Release, nichts gespeichert |
| Wo steht Target Milestone? | in der Kopfzeile, wie heute |
| Milestone-Filter voreingestellt / folgt Target? | nein, beides nicht |
| Filter in der Listenansicht? | ja, mit Spalte „Unassigned“ |
| Nach dem Zuweisen? | automatisch weiter, aber nur wenn das Issue aus dem Filter fällt. Sonst bleibt die Ansicht stehen |
| Tastenkürzel? | nein |
| Mobile? | nein, nur Desktop |
| Filtern wo? | nur im Browser |
| Sortierung? | im Filter-Popup statt im Footer |

Keine offenen Fragen mehr.
