<template>
	<div id="app">
		<!-- App-Leiste: gleich in allen Ansichten, steht auch beim Laden, wird nicht gedruckt -->
		<header class="appbar d-print-none">
			<div class="appbar__brand">
				<span class="appbar__logo" aria-hidden="true"></span>
				GitLab Triage
			</div>
			<nav class="appbar__tabs" role="tablist" aria-label="Ansicht">
				<button
						v-for="tab in TABS"
						:key="tab.id"
						type="button"
						role="tab"
						class="appbar__tab"
						:class="{'appbar__tab--on': view === tab.id && !loading}"
						:aria-selected="view === tab.id"
						:disabled="loading"
						@click="view = tab.id"
				>{{tab.label}}</button>
			</nav>
			<div class="appbar__actions">
				<template v-if="loading">
					<span class="appbar__placeholder appbar__placeholder--filter"></span>
					<span class="appbar__placeholder"></span>
				</template>
				<template v-else>
					<filter-button v-model="filterState" v-model:sort="sortState" :issues="allIssues" :context="filterContext" align="right"></filter-button>
					<button type="button" class="btn btn-outline-secondary appbar__reload" title="Alle Issues neu laden" aria-label="Alle Issues neu laden" @click="reloadIssues()">
						<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
							<path d="M13.5 3v3.5H10M13.2 6.4A5.5 5.5 0 1 0 13.5 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
						</svg>
					</button>
				</template>
			</div>
		</header>

		<!-- Beim Start und beim Neuladen -->
		<loading-screen v-if="loading" :caption="loadingCaption" :steps="loadSteps" @retry="retryLoading()"></loading-screen>

		<template v-else>
			<!-- Triage: ein Issue nach dem anderen -->
			<template v-if="view === 'triage'">
				<div class="toolbar d-print-none">
					<div class="container toolbar__inner">
						<button @click="previousIssue()" class="btn btn-outline-secondary">Zurück</button>
						<div class="form-inline">
							<label for="target-milestone" class="toolbar__label mr-2">Target Milestone:</label>
							<select id="target-milestone" v-model="selectedMilestone" class="form-control">
								<option v-for="milestone in milestones" :key="milestone.id" :value="milestone.id">{{milestone.title}}</option>
							</select>
						</div>
						<button @click="nextIssue()" class="btn btn-outline-secondary">Weiter</button>
					</div>
				</div>
				<div class="container issues">
					<div class="assign-buttons text-center">
						<span v-for="user in users" :key="user.id">
							<button
									type="button"
									class="btn mb-1"
									:disabled="!selectedIssue || issueState === 'closed'"
									:class="{'btn-primary': selectedIssueAssignee === user.id, 'btn-outline-primary': selectedIssueAssignee !== user.id}"
									@click="toggleAssignIssue(user.id)"
							>
								<img :src="user.avatar_url" class="avatar mr-1"/>
								<span class="username">
									{{user.name}}
									<span v-if="issueCountPerPerson[user.id]" class="badge badge-light">{{issueCountPerPerson[user.id]}}</span>
								</span>
							</button>
							&nbsp;
						</span>
						<button
								type="button"
								class="btn mb-1"
								:disabled="!selectedIssue || issueState === 'closed'"
								:class="{'btn-secondary': selectedIssueAssignee === 0, 'btn-outline-secondary': selectedIssueAssignee !== 0}"
								@click="assignIssue(0)"
						>
							Unassigned
						</button>
						&nbsp;
						<button v-if="issueState === 'opened'" class="btn btn-outline-danger mb-1" @click="closeIssue()">Close</button>
						<button v-if="issueState === 'closed'" class="btn btn-outline-success mb-1" @click="reopenIssue()">Reopen</button>
					</div>
					<main>
						<div v-if="assignNotice" class="assign-notice" role="status">
							<span class="assign-notice__icon">&#10003;</span>
							<span>
								<b v-if="assignNotice.assigneeName">#{{assignNotice.iid}} an {{assignNotice.assigneeName}} zugewiesen.</b>
								<b v-else>Zuweisung von #{{assignNotice.iid}} entfernt.</b>
								Passt nicht mehr zum Filter ({{assignNotice.reasons.join(', ')}}) und ist ausgeblendet.
							</span>
							<a class="assign-notice__undo" @click="undoAssign()">Rückgängig</a>
						</div>
						<transition :name="animation">
							<issue-viewer v-if="selectedIssue" :issue="selectedIssue" :key="selectedIssue.id"></issue-viewer>
						</transition>
						<empty-state v-if="!selectedIssue" :description="filterDescription" @reset="resetFilter()"></empty-state>
					</main>
					<footer class="text-muted text-center pb-2">
						<template v-if="selectedIssue">
							Issue {{selectedIndex + 1}} von {{issues.length}} &middot;
							<a @click="reloadIssue()">Issue neu laden</a>
						</template>
						<template v-else>Keine Issues</template>
					</footer>
				</div>
			</template>

			<!-- Team: Spalten pro Person -->
			<template v-if="view === 'team'">
				<div class="toolbar d-print-none">
					<div class="container-fluid toolbar__inner">
						<span class="toolbar__label"><b>{{issues.length}}</b> Issues &middot; Klick auf einen Titel öffnet das Issue in der Triage</span>
					</div>
				</div>
				<main class="container-fluid pt-3">
					<issue-list @open="goToIssue"></issue-list>
				</main>
			</template>

			<!-- Prio: Issues einer Person per Drag & Drop in Prio 1, 2 oder 3 ziehen -->
			<template v-if="view === 'prio'">
				<div class="toolbar d-print-none">
					<div class="container-fluid toolbar__inner">
						<span class="toolbar__label">Person wählen, dann Issues per Drag &amp; Drop in eine Prio ziehen &middot; zurück nach „Ohne Prio“ entfernt die Prio</span>
					</div>
				</div>
				<main class="container-fluid pt-3">
					<prio-board @open="goToIssue"></prio-board>
				</main>
			</template>

			<!-- Liste: alle gefilterten Issues, durchsuchbar -->
			<template v-if="view === 'list'">
				<div class="toolbar d-print-none">
					<div class="container toolbar__inner">
						<input type="search" class="form-control issue-search__input" placeholder="In der Liste suchen …" v-model="search" ref="searchInput"/>
						<span class="toolbar__label"><b>{{searchResults.length}}</b> von {{issues.length}} Issues</span>
					</div>
				</div>
				<main class="container pt-3">
					<empty-state v-if="!issues.length" :description="filterDescription" @reset="resetFilter()"></empty-state>
					<div class="issue-list">
						<div v-for="issue in searchResults" :key="issue.iid">
							<div class="issue-list__item" title="In der Triage öffnen" @click="goToIssue(issue.iid)">
								<div class="row">
									<div class="col-11">
										<h5>
											<span class="issue-list__iid">#{{issue.iid}}</span>
											{{issue.title}}
										</h5>
									</div>
									<div class="col text-right">
										<a v-if="project" :href="project.web_url + '/-/issues/' + issue.iid" target="_blank" @click.stop>Gitlab</a>
									</div>
								</div>
								<div>
									<span v-if="issue.weight" class="badge badge-light mr-2">🕑 {{issue.weight}}</span>
									<span v-if="issue.assignees.nodes.length > 0" class="mr-2">
										<span v-for="assignee in issue.assignees.nodes" :key="assignee.id">
											<img :src="prepareAvatarUrl(assignee.avatarUrl)" class="avatar"/>
											{{assignee.name}}
										</span>
									</span>
									<span v-if="issue.milestone" class="mr-2">Milestone {{issue.milestone.title}}</span>
									<span v-for="label in issue.labels.nodes" :key="label.title">
										<span class="badge badge-pill badge-dark" :style="{backgroundColor: label.color ? label.color : 'inherit'}">{{label.title}}</span>&nbsp;
									</span>
								</div>
							</div>
						</div>
					</div>
				</main>
			</template>

			<!-- Drucken: gefilterte Issues als Karten. Nur die Karten werden gedruckt. -->
			<template v-if="view === 'print'">
				<div class="toolbar d-print-none">
					<div class="container-fluid toolbar__inner">
						<span class="toolbar__label"><b>{{issues.length}}</b> Issues als Karten &middot; App-Leiste und diese Zeile werden nicht mitgedruckt</span>
						<button type="button" class="btn btn-primary" :disabled="!issues.length" @click="printPage()">
							<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" class="mr-1" style="vertical-align: -2px">
								<path d="M4 1.5h8v4H4zM2 6h12a1 1 0 0 1 1 1v5h-3v2.5H4V12H1V7a1 1 0 0 1 1-1zm3 5v2.5h6V11z" fill="currentColor"/>
							</svg>
							Drucken
						</button>
					</div>
				</div>
				<main class="container-fluid">
					<empty-state v-if="!issues.length" :description="filterDescription" @reset="resetFilter()"></empty-state>
					<print-view :issues="issues"></print-view>
				</main>
			</template>
		</template>
	</div>
</template>

<script setup lang="ts">
	import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue';
	import FilterButton from "@/components/FilterButton.vue";
	import EmptyState from "@/components/EmptyState.vue";
	import PrioBoard from "@/components/PrioBoard.vue";
	import LoadingScreen from "@/components/LoadingScreen.vue";
	import ILoadStep from "@/interfaces/ILoadStep";
	import IssueViewer from "@/components/IssueViewer.vue";
	import axios from 'axios';
	import IIssue from "@/interfaces/IIssue";
	import IssueList from "@/components/IssueList.vue";
	import IUser from "@/interfaces/IUser";
	import PrintView from "@/components/PrintView.vue";
	import useStore from '@/useStore'
	import { FilterState } from '@/filters/types';
	import { SortState } from '@/filters/sort';
	import { describeFilter, failingFilters, matchesFilters } from '@/filters';
	import { idFromGid } from '@/utils/idFromGid';

	interface AssignNotice {
		iid: number;
		assigneeName: string | null;
		reasons: string[];
		// Zustand vor der Zuweisung, für "Rückgängig"
		previous: { user: number; milestone: number };
	}

	const searchInput = ref<HTMLInputElement | null>(null);

	type View = 'triage' | 'team' | 'prio' | 'list' | 'print';
	const TABS: { id: View; label: string }[] = [
		{ id: 'triage', label: 'Triage' },
		{ id: 'team', label: 'Team' },
		{ id: 'prio', label: 'Prio' },
		{ id: 'list', label: 'Liste' },
		{ id: 'print', label: 'Drucken' },
	];

	const view = ref<View>('triage');
	// Ladescreen: beim Start alles, beim Neuladen nur die Issues
	type LoadTask = [label: string, load: () => Promise<unknown>];
	const loading = ref(true);
	const loadingCaption = ref('');
	const loadSteps = ref<ILoadStep[]>([]);
	let lastLoad: { caption: string; tasks: LoadTask[] } | null = null;
	const animation = ref('forward');
	const search = ref('');
	const assignNotice = ref<AssignNotice | null>(null);

	const API_PATH = computed(() => useStore.state.API_PATH);

	// alle geladenen offenen Issues
	const allIssues = computed(() => useStore.state.issues);
	// gefiltert, gilt für Triage, Suche, Liste und Print
	const issues = computed(() => useStore.filteredIssues.value);

	const filterState = computed({
		get: () => useStore.state.filterState,
		set: (value: FilterState) => useStore.setFilterState(value)
	});
	const sortState = computed({
		get: () => useStore.state.sortState,
		set: (value: SortState) => useStore.setSortState(value)
	});
	const filterContext = computed(() => useStore.filterContext.value);
	const filterDescription = computed(() => describeFilter(filterState.value, allIssues.value, filterContext.value).join(' · '));

	const users = computed(() => useStore.state.users);
	const milestones = computed(() => useStore.state.milestones);
	const project = computed(() => useStore.state.project);

	const selectedMilestone = computed({
		get: () => useStore.state.selectedMilestone,
		set: (value) => useStore.setSelectedMilestone(value)
	});

	const selectedIndex = computed(() => issues.value.findIndex(issue => issue.iid === useStore.state.selectedIssueIid));

	const selectedIssue = computed<IIssue | undefined>(() => selectedIndex.value >= 0 ? issues.value[selectedIndex.value] : undefined);

	const issueState = computed(() => selectedIssue.value ? selectedIssue.value.state : '');

	const selectedIssueAssignee = computed(() => {
		if (selectedIssue.value) {
			if (selectedIssue.value.assignees && selectedIssue.value.assignees.nodes.length > 0) {
				return idFromGid(selectedIssue.value.assignees.nodes[0].id);
			} else {
				return 0;
			}
		}
		return null;
	});

	const issueCountPerPerson = computed(() => useStore.issueCountPerPerson.value);

	function selectIssue(iid: number) {
		assignNotice.value = null;
		useStore.setSelectedIssueIid(iid);
	}

	function previousIssue() {
		animation.value = 'back';
		if (selectedIndex.value > 0) {
			selectIssue(issues.value[selectedIndex.value - 1].iid);
		}
	}

	function nextIssue() {
		animation.value = 'forward';
		if (selectedIndex.value >= 0 && selectedIndex.value < issues.value.length - 1) {
			selectIssue(issues.value[selectedIndex.value + 1].iid);
		}
	}

	function resetFilter() {
		filterState.value = {};
	}

	function prepareAvatarUrl(url: string): string {
		if (url.startsWith('/')) {
			// relative url, add project domain
			if (project.value) {
				let domain = new URL(project.value.web_url).origin;
				return domain + url;
			}
		}
		return url;
	}

	// Aus Team oder Liste: Issue in der Triage öffnen
	function goToIssue(issueId: number) {
		selectIssue(issueId);
		view.value = 'triage';
		window.scrollTo(0, 0);
	}

	function printPage() {
		window.print();
	}

	// Lädt alle offenen Issues. Gefiltert wird danach nur noch im Browser.
	async function loadIssues() {
		let response = await axios.get(API_PATH.value + '/graphql/issues');
		useStore.setIssues(response.data);
	}

	async function loadUsers() {
		let response = await axios.get(API_PATH.value + '/users');
		let filtered = response.data.filter((user: IUser) => {
			return user.state === 'active';
		});
		useStore.setUsers(filtered);
	}

	async function loadLabels() {
		let response = await axios.get(API_PATH.value + '/labels');
		useStore.setLabels(response.data);
	}

	async function loadProject() {
		let response = await axios.get(API_PATH.value + '/project');
		useStore.setProject(response.data);
	}

	async function loadMilestones() {
		let response = await axios.get(API_PATH.value + '/milestones');
		useStore.setMilestones(response.data);
		if (milestones.value.length) {
			selectedMilestone.value = milestones.value[0].id;
		}
	}

	function closeIssue() {
		const issue = selectedIssue.value;
		if (!issue) {
			return;
		}
		axios.post(API_PATH.value + '/close_issue/' + issue.iid).then((response) => {
			useStore.setIssueByIid(issue.iid, response.data);
		})
	}

	function reopenIssue() {
		const issue = selectedIssue.value;
		if (!issue) {
			return;
		}
		axios.post(API_PATH.value + '/reopen_issue/' + issue.iid).then((response) => {
			useStore.setIssueByIid(issue.iid, response.data);
		})
	}

	function toggleAssignIssue(userId: number) {
		if (selectedIssueAssignee.value === userId) {
			assignIssue(0);
		} else {
			assignIssue(userId);
		}
	}

	function assignIssue(userId: number) {
		const issue = selectedIssue.value;
		if (!issue) {
			return;
		}
		const previous = {
			user: issue.assignees?.nodes?.length ? idFromGid(issue.assignees.nodes[0].id) : 0,
			milestone: issue.milestone ? idFromGid(issue.milestone.id) : 0
		};
		let postdata = {
			milestone: selectedMilestone.value,
			user: userId
		};
		if (userId == 0) {
			postdata.milestone = 0;
		}

		axios.post(API_PATH.value + '/assign_issue/' + issue.iid, postdata).then((response) => {
			const updated: IIssue = response.data;
			const dropsOut = !matchesFilters(updated, filterState.value);
			animation.value = 'forward';
			// springt automatisch zum nächsten Issue, falls dieses nicht mehr zum Filter passt
			useStore.setIssueByIid(issue.iid, updated);
			assignNotice.value = dropsOut ? {
				iid: issue.iid,
				assigneeName: updated.assignees?.nodes?.[0]?.name ?? null,
				reasons: failingFilters(updated, filterState.value, allIssues.value, filterContext.value),
				previous
			} : null;
		})
	}

	function undoAssign() {
		const notice = assignNotice.value;
		if (!notice) {
			return;
		}
		axios.post(API_PATH.value + '/assign_issue/' + notice.iid, notice.previous).then((response) => {
			useStore.setIssueByIid(notice.iid, response.data);
			assignNotice.value = null;
			if (matchesFilters(response.data, filterState.value)) {
				animation.value = 'back';
				useStore.setSelectedIssueIid(notice.iid);
			}
		})
	}

	function reloadIssue() {
		const issue = selectedIssue.value;
		if (!issue) {
			return false;
		}
		axios.get(API_PATH.value + '/graphql/issue/' + issue.iid).then((response) => {
			useStore.setIssueByIid(issue.iid, response.data);
		});
		return false;
	}

	watch(filterState, () => {
		assignNotice.value = null;
	});

	watch(view, () => {
		if (view.value === 'list') {
			nextTick(() => {
				if (searchInput.value) {
					searchInput.value.focus();
				}
			});
		}
	});

	const keyHandler = (e: KeyboardEvent) => {
		// Pfeiltasten blättern nur in der Triage, und nicht, während im Filter-Panel gearbeitet wird
		if (view.value !== 'triage' || (e.target as HTMLElement | null)?.closest?.('.filter')) {
			return;
		}
		if (e.key === 'ArrowLeft') {
			previousIssue();
		}
		if (e.key === 'ArrowRight') {
			nextIssue();
		}
	};

	// Zeigt den Ladescreen, bis alle Schritte fertig sind. Schlägt einer fehl,
	// bleibt der Ladescreen mit Fehler und "Nochmals versuchen" stehen.
	async function runLoading(caption: string, tasks: LoadTask[]) {
		lastLoad = { caption, tasks };
		loadingCaption.value = caption;
		loadSteps.value = tasks.map(([label]) => ({ label, status: 'pending' }));
		loading.value = true;
		const results = await Promise.allSettled(tasks.map(([label, load], index) => load().then(
			() => {
				loadSteps.value[index].status = 'done';
			},
			(error) => {
				loadSteps.value[index].status = 'error';
				console.error('Laden fehlgeschlagen: ' + label, error);
				throw error;
			}
		)));
		if (results.every(result => result.status === 'fulfilled')) {
			loading.value = false;
		}
	}

	function loadAll() {
		return runLoading('Daten werden aus GitLab geladen …', [
			['Personen', loadUsers],
			['Labels', loadLabels],
			['Projekt', loadProject],
			['Milestones', loadMilestones],
			['Issues', loadIssues],
		]);
	}

	function reloadIssues() {
		return runLoading('Issues werden neu geladen …', [
			['Issues', loadIssues],
		]);
	}

	function retryLoading() {
		if (lastLoad) {
			runLoading(lastLoad.caption, lastLoad.tasks);
		}
	}

	onMounted(() => {
		window.addEventListener('keyup', keyHandler);
		loadAll();
	});

	onBeforeUnmount(() => {
		window.removeEventListener('keyup', keyHandler);
	});

	const searchResults = computed(() => {
		if (search.value === '') {
			return issues.value;
		}
		let searchWords = search.value.split(' ');
		return issues.value.filter(issue => {
			return searchWords.every(word => {
				return issue.title.toLowerCase().includes(word.toLowerCase());
			});
		});
	});
</script>

<style lang="less">
	#app {
		font-family: 'Avenir', Helvetica, Arial, sans-serif;
		-webkit-font-smoothing: antialiased;
		-moz-osx-font-smoothing: grayscale;
		color: #2c3e50;
	}

	// Beim Drucken nur den Inhalt, App-Leiste und Werkzeugleisten haben d-print-none
	@media print {
		body {
			background: #fff;
		}
	}

	// overwrite default bootstrap styles
	a:not([href]):not([tabindex]) {
		color: #007bff;
		cursor: pointer;
	}
	a:not([href]):not([tabindex]):focus,
	a:not([href]):not([tabindex]):hover {
		color: #0056b3;
		text-decoration: underline;
	}
</style>

<style lang="less" scoped>
	// App-Leiste (Variante B aus design/views.html)
	.appbar {
		position: sticky;
		top: 0;
		z-index: 1020;
		display: flex;
		align-items: center;
		gap: 24px;
		height: 56px;
		padding: 0 20px;
		background: #fff;
		border-bottom: 1px solid #e9ecef;
	}

	.appbar__brand {
		display: flex;
		align-items: center;
		gap: 8px;
		font-weight: 700;
		font-size: 16px;
		color: #1b2733;
		white-space: nowrap;
	}

	.appbar__logo {
		width: 22px;
		height: 22px;
		border-radius: 6px;
		background: linear-gradient(135deg, #fc6d26, #e24329);
	}

	.appbar__tabs {
		display: flex;
		gap: 4px;
		align-self: stretch;
	}

	.appbar__tab {
		padding: 3px 12px 0;
		border: 0;
		border-bottom: 3px solid transparent;
		background: none;
		color: #6c757d;
		font-size: 15px;
		cursor: pointer;

		&:hover {
			color: #212529;
		}
		&:focus {
			outline: none;
		}
		&:focus-visible {
			background: #f1f7ff;
		}
	}

	.appbar__tab:disabled {
		color: #ced4da;
		cursor: default;
	}

	.appbar__tab--on {
		color: #212529;
		font-weight: 600;
		border-bottom-color: #007bff;
	}

	.appbar__actions {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-left: auto;
	}

	// solange geladen wird, statt Filter und Reload
	.appbar__placeholder {
		width: 38px;
		height: 38px;
		border-radius: .25rem;
		background: #f1f3f5;
	}

	.appbar__placeholder--filter {
		width: 160px;
	}

	.appbar__reload {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 38px;
		height: 38px;
		padding: 0;
	}

	// Werkzeugleiste: was nur in der jeweiligen Ansicht gilt
	.toolbar {
		background: #f8f9fa;
		border-bottom: 1px solid #eef0f2;
	}

	.toolbar__inner {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-height: 62px;
		padding-top: 12px;
		padding-bottom: 12px;
	}

	.toolbar__label {
		margin: 0;
		color: #6c757d;
		white-space: nowrap;

		b {
			color: #212529;
		}
	}

	.assign-buttons {
		padding: 20px 0 10px;
	}

	@media (max-width: 767px) {
		.username {
			display: none;
		}
	}

	.avatar {
		width: 16px;
		border-radius: 10px;
		position: relative;
		top: -2px;
	}

	// App-Leiste 56px + Werkzeugleiste 63px
	.issues {
		display: flex;
		flex-direction: column;
		min-height: calc(100vh - 119px);
		main {
			flex: 1;
			overflow: hidden;
			max-width: 1070px;
		}
	}

	.assign-notice {
		display: flex;
		align-items: center;
		gap: 10px;
		margin: 0 20px;
		padding: 9px 14px;
		background: #ebf7ef;
		border: 1px solid #b9e2c6;
		border-radius: 8px;
		color: #1e5631;
		font-size: 14px;
	}

	.assign-notice__icon {
		flex: none;
		width: 20px;
		height: 20px;
		border-radius: 50%;
		background: #28a745;
		color: #fff;
		font-size: 12px;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.assign-notice__undo {
		margin-left: auto;
		white-space: nowrap;
	}

	.forward-enter-active,
	.forward-leave-active,
	.back-enter-active,
	.back-leave-active {
		transition: opacity 0.4s, transform 0.4s;
		transform: translateX(0);
	}
	.back-enter-from,
	.forward-leave-to {
		position: fixed;
		opacity: 0;
		transform: translateX(-1100px);
	}
	.back-leave-to,
	.forward-enter-from {
		position: fixed;
		opacity: 0;
		transform: translateX(1100px);
	}

	.issue-search__input {
		max-width: 520px;
	}

	.issue-list__item {
		box-shadow: 1px 1px 6px rgba(0, 0, 0, 0.2);
		border-radius: 6px;
		padding: 10px;
		margin-bottom: 10px;
		cursor: pointer;
		transition: box-shadow .15s;

		&:hover {
			box-shadow: 1px 1px 8px rgba(0, 123, 255, .35);
		}
	}

	.issue-list__iid {
		color: #007bff;
	}
</style>
