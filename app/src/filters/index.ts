import IIssue from '@/interfaces/IIssue';
import { FilterContext, FilterDefinition, FilterState } from '@/filters/types';
import { milestoneFilter } from '@/filters/milestoneFilter';
import { statusFilter } from '@/filters/statusFilter';
import { assigneeFilter } from '@/filters/assigneeFilter';
import { labelFilter } from '@/filters/labelFilter';

// Reihenfolge = Reihenfolge im Panel
export const FILTERS: FilterDefinition[] = [milestoneFilter, statusFilter, assigneeFilter, labelFilter];

// Startzustand wie bisher ("NEXT")
export const startFilterState = (): FilterState => ({ status: ['Next Release'] });

// Feste Gruppen plus hinzugefügte optionale Gruppen
export function activeFilters(state: FilterState): FilterDefinition[] {
	return FILTERS.filter(filter => filter.pinned || filter.id in state);
}

// Innerhalb einer Gruppe ODER, zwischen Gruppen UND, leere Gruppe filtert nicht
export function matchesFilters(issue: IIssue, state: FilterState, exceptId?: string): boolean {
	return activeFilters(state).every(filter => {
		if (filter.id === exceptId) {
			return true;
		}
		const selected = state[filter.id] ?? [];
		return selected.length === 0 || selected.some(value => filter.matches(issue, value));
	});
}

export function applyFilters(issues: IIssue[], state: FilterState): IIssue[] {
	return issues.filter(issue => matchesFilters(issue, state));
}

// Treffer mit dieser Option unter den anderen aktiven Gruppen
export function facetCount(issues: IIssue[], state: FilterState, filter: FilterDefinition, value: string): number {
	return issues.filter(issue => matchesFilters(issue, state, filter.id) && filter.matches(issue, value)).length;
}

export function isFilterEmpty(state: FilterState): boolean {
	return FILTERS.every(filter => filter.pinned ? !(state[filter.id]?.length) : !(filter.id in state));
}

// Labels der gewählten Werte, in Optionsreihenfolge
function selectedLabels(filter: FilterDefinition, state: FilterState, issues: IIssue[], ctx: FilterContext): string[] {
	const selected = state[filter.id] ?? [];
	const options = filter.options(issues, ctx);
	const known = options.filter(option => selected.includes(option.value)).map(option => option.label);
	const unknown = selected.filter(value => !options.some(option => option.value === value));
	return [...known, ...unknown];
}

function groupsWithSelection(state: FilterState): FilterDefinition[] {
	return activeFilters(state).filter(filter => (state[filter.id] ?? []).length > 0);
}

// Text für den zugeklappten Button, z.B. "Ready, Next Release · Unassigned"
export function summarizeFilter(state: FilterState, issues: IIssue[], ctx: FilterContext): string {
	const parts = groupsWithSelection(state).map(filter => selectedLabels(filter, state, issues, ctx).join(', '));
	return parts.length ? parts.join(' · ') : 'Alle';
}

// z.B. ["Status: New", "Label: Prio 1"]
export function describeFilter(state: FilterState, issues: IIssue[], ctx: FilterContext): string[] {
	return groupsWithSelection(state).map(filter => `${filter.label}: ${selectedLabels(filter, state, issues, ctx).join(' / ')}`);
}

// Gruppen, an denen ein Issue scheitert
export function failingFilters(issue: IIssue, state: FilterState, issues: IIssue[], ctx: FilterContext): string[] {
	return groupsWithSelection(state)
		.filter(filter => !state[filter.id].some(value => filter.matches(issue, value)))
		.map(filter => `${filter.label}: ${selectedLabels(filter, state, issues, ctx).join(' / ')}`);
}

export function toggleFilterValue(state: FilterState, id: string, value: string): FilterState {
	const selected = state[id] ?? [];
	return {
		...state,
		[id]: selected.includes(value) ? selected.filter(v => v !== value) : [...selected, value],
	};
}

export function addFilter(state: FilterState, id: string): FilterState {
	return { ...state, [id]: state[id] ?? [] };
}

export function removeFilter(state: FilterState, id: string): FilterState {
	const { [id]: _removed, ...rest } = state;
	return rest;
}
