import IIssue from '@/interfaces/IIssue';

export interface FilterOption {
	value: string;
	label: string;
	color?: string;
	tag?: string;
}

export interface FilterContext {
	milestones: { id: number; title: string }[];
	targetMilestoneTitle: string | null;
}

/**
 * Ein Filter = eine Definition. Panel, Button-Text und Zähler werden daraus erzeugt.
 * Neuer Filter: Datei anlegen und in FILTERS (filters/index.ts) eintragen.
 */
export interface FilterDefinition {
	id: string;
	label: string;
	// true = immer im Panel, false = unter "Weitere" hinzufügbar
	pinned: boolean;
	options(issues: IIssue[], ctx: FilterContext): FilterOption[];
	matches(issue: IIssue, value: string): boolean;
}

// Fehlender Key: optionale Gruppe nicht aktiv bzw. feste Gruppe ohne Auswahl. [] = keine Auswahl.
export type FilterState = Record<string, string[]>;
