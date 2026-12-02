// useStore.js
import { reactive, computed, watch, UnwrapNestedRefs } from 'vue'
import IIssue from '@/interfaces/IIssue';
import IUser from '@/interfaces/IUser';
import { FilterContext, FilterState } from '@/filters/types';
import { applyFilters, startFilterState } from '@/filters';
import { SortState, sortIssues, startSortState } from '@/filters/sort';
import { idFromGid } from '@/utils/idFromGid';

// State (reactive)
const state: UnwrapNestedRefs<{
	labels: any;
	project: any;
	issues: IIssue[];
	users: IUser[];
	milestones: any[];
	selectedMilestone: number;
	selectedIssueIid: number | null;
	filterState: FilterState;
	sortState: SortState;
	prioUserId: number | null;
	API_PATH: string
}> = reactive({
	labels: {},
	project: null,
	issues: [],
	users: [],
	milestones: [],
	selectedMilestone: 0,
	selectedIssueIid: null,
	filterState: startFilterState(),
	sortState: startSortState(),
	prioUserId: null,
	API_PATH: import.meta.env.VITE_APP_API_PATH || 'http://localhost/projects/gitlab-triage/backend/api.php',
})

// Getter equivalent (use computed)
const targetMilestoneTitle = computed<string | null>(() => {
	return state.milestones.find(milestone => milestone.id == state.selectedMilestone)?.title ?? null;
});

const filterContext = computed<FilterContext>(() => ({
	milestones: state.milestones,
	targetMilestoneTitle: targetMilestoneTitle.value,
}));

// Gilt für alle Ansichten: Triage, Suche, Liste, Print. Gefiltert und sortiert.
const filteredIssues = computed(() => sortIssues(applyFilters(state.issues, state.filterState), state.sortState));

// Zählt wie bisher Issues im Target Milestone und ohne Milestone
// (früher die vom Server geladene Menge, jetzt werden alle offenen Issues geladen)
const issueCountPerPerson = computed(() => {
	const counts: {[userId: number]: number } = {}
	state.issues.forEach(issue => {
		if (issue.milestone && issue.milestone.title !== targetMilestoneTitle.value) {
			return;
		}
		issue.assignees?.nodes?.forEach(assignee => {
			const userId = idFromGid(assignee.id)
			counts[userId] = (counts[userId] || 0) + 1
		})
	})
	return counts
})

// Mutations (plain functions that modify the state)
function setLabels(value: any) {
	state.labels = value
}

function setProject(value: any) {
	state.project = value
}

function setIssues(value: any[]) {
	state.issues = value
}

function setUsers(value: any[]) {
	state.users = value
}

function setMilestones(value: any) {
	state.milestones = value
}

function setSelectedMilestone(value: number) {
	state.selectedMilestone = value
}

function setSelectedIssueIid(value: number | null) {
	state.selectedIssueIid = value
}

function setFilterState(value: FilterState) {
	state.filterState = value
}

// Nach dem Umsortieren beginnt die Triage beim ersten Issue der neuen Reihenfolge
function setSortState(value: SortState) {
	state.sortState = value
	state.selectedIssueIid = filteredIssues.value[0]?.iid ?? null
}

// Person, deren Issues in der Prio-Ansicht bearbeitet werden
function setPrioUserId(value: number | null) {
	state.prioUserId = value
}

function setIssue(index: number, value: IIssue): void {
	state.issues[index] = value
}

// Ersetzt ein Issue. Fällt das aktuell angezeigte Issue dadurch aus dem Filter,
// springt die Auswahl zum nächsten Treffer (am Ende zum vorherigen).
function setIssueByIid(iid: number, value: IIssue): void {
	const index = state.issues.findIndex(issue => issue.iid === iid);
	if (index === -1) {
		return;
	}
	const before = filteredIssues.value;
	const position = before.findIndex(issue => issue.iid === state.selectedIssueIid);

	setIssue(index, value);

	const after = filteredIssues.value;
	if (position === -1 || after.some(issue => issue.iid === state.selectedIssueIid)) {
		return;
	}
	const remaining = new Set(after.map(issue => issue.iid));
	const next = before.slice(position + 1).find(issue => remaining.has(issue.iid))
		?? before.slice(0, position).reverse().find(issue => remaining.has(issue.iid));
	state.selectedIssueIid = next ? next.iid : null;
}

// Ist das ausgewählte Issue nicht (mehr) in der gefilterten Liste, z.B. nach einem
// Filterwechsel oder Reload, wird das erste Treffer-Issue ausgewählt.
watch(filteredIssues, (issues) => {
	if (!issues.some(issue => issue.iid === state.selectedIssueIid)) {
		state.selectedIssueIid = issues.length ? issues[0].iid : null;
	}
}, { immediate: true });

// Export everything we need to interact with our “store”
export default {
	state,
	setLabels,
	setProject,
	setIssues,
	setUsers,
	setMilestones,
	setSelectedMilestone,
	setSelectedIssueIid,
	setFilterState,
	setSortState,
	setPrioUserId,
	setIssue,
	setIssueByIid,
	issueCountPerPerson,
	filteredIssues,
	filterContext
}
