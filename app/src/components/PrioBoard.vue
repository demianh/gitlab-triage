<template>
	<div class="prio">
		<div v-if="error" class="prio-error" role="alert">
			<span>{{error}}</span>
			<a @click="error = null">Schliessen</a>
		</div>

		<div class="prio__layout">
			<!-- Personen-Auswahl -->
			<div class="prio__people" aria-label="Person">
				<div class="prio__heading">Person</div>
				<button
						v-for="person in people"
						:key="person.user.id"
						type="button"
						class="person"
						:class="{'person--on': person.user.id === selectedUserId}"
						:aria-pressed="person.user.id === selectedUserId"
						:title="person.open + ' ohne Prio, ' + person.total + ' insgesamt'"
						@click="useStore.setPrioUserId(person.user.id)"
				>
					<img :src="person.user.avatar_url" class="person__avatar" alt=""/>
					<span class="person__name">{{person.user.name}}</span>
					<span v-if="person.open" class="person__open">{{person.open}}</span>
					<span class="person__total">{{person.total}}</span>
				</button>
				<div v-if="!people.length" class="prio__no-people">Niemandem sind Issues aus diesem Filter zugewiesen.</div>
			</div>

			<!-- "Ohne Prio" links, die drei Prios rechts -->
			<section
					v-for="lane in lanes"
					:key="lane.key"
					class="lane"
					:class="['lane--' + lane.area, {'lane--drop': dropTarget === lane.key}]"
					:style="{gridArea: lane.area}"
					@dragover="onDragOver($event, lane.key)"
					@dragleave="onDragLeave($event, lane.key)"
					@drop="onDrop($event, lane.key)"
			>
				<header class="lane__head">
					<span class="lane__dot" :style="{background: lane.color}"></span>
					<span class="lane__title">{{lane.title}}</span>
					<span class="lane__count">{{lane.issues.length}}</span>
				</header>
				<div class="lane__cards">
					<article
							v-for="issue in lane.issues"
							:key="issue.iid"
							class="card-issue"
							:class="{'card-issue--dragging': draggingIid === issue.iid, 'card-issue--saving': savingIids.includes(issue.iid)}"
							draggable="true"
							@dragstart="onDragStart($event, issue)"
							@dragend="onDragEnd()"
					>
						<div class="card-issue__meta">
							<a v-if="project" :href="project.web_url + '/-/issues/' + issue.iid" target="_blank" draggable="false" @click.stop>#{{issue.iid}}</a>
							<span v-if="issue.status" class="card-issue__status" :style="{'--status-color': issue.status.color}">{{issue.status.name}}</span>
							<span v-if="issue.weight" class="badge badge-light ml-auto" title="Weight">{{issue.weight}}</span>
						</div>
						<div class="card-issue__title" title="In der Triage öffnen" @click="emit('open', issue.iid)">{{issue.title}}</div>
						<div v-if="otherLabels(issue).length" class="card-issue__labels">
							<span
									v-for="label in otherLabels(issue)"
									:key="label.title"
									class="card-issue__label"
									:style="{backgroundColor: label.color, color: textColor(label.color)}"
							>{{label.title}}</span>
						</div>
					</article>
					<div v-if="!lane.issues.length" class="lane__empty">
						{{lane.key === NO_PRIO ? 'Alles priorisiert' : 'Hierher ziehen'}}
					</div>
				</div>
			</section>
		</div>
	</div>
</template>

<script setup lang="ts">
	import { computed, ref } from 'vue';
	import axios from 'axios';
	import useStore from '@/useStore';
	import IIssue from '@/interfaces/IIssue';
	import { PRIO_LABELS } from '@/filters/constants';
	import { idFromGid } from '@/utils/idFromGid';

	const emit = defineEmits<{
		(e: 'open', iid: number): void
	}>();

	// Schlüssel der Lane "Ohne Prio"; die anderen Lanes heissen wie ihr Label
	const NO_PRIO = 'none';

	const project = computed(() => useStore.state.project);
	// gleicher Filter wie in den anderen Ansichten
	const issues = computed(() => useStore.filteredIssues.value);

	const draggingIid = ref<number | null>(null);
	const dropTarget = ref<string | null>(null);
	const savingIids = ref<number[]>([]);
	const error = ref<string | null>(null);

	// Labels ausser Prio, die Prio zeigt schon die Lane
	function otherLabels(issue: IIssue) {
		return (issue.labels?.nodes ?? []).filter(label => !PRIO_LABELS.includes(label.title));
	}

	// dunkle Schrift auf hellen Labelfarben, weisse auf dunklen
	function textColor(background: string): string {
		const hex = (background || '').replace('#', '');
		if (hex.length !== 6) {
			return '#fff';
		}
		const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
		return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#212529' : '#fff';
	}

	function prioOf(issue: IIssue): string {
		const titles = issue.labels?.nodes?.map(label => label.title) ?? [];
		return PRIO_LABELS.find(prio => titles.includes(prio)) ?? NO_PRIO;
	}

	function isAssignedTo(issue: IIssue, userId: number): boolean {
		return (issue.assignees?.nodes ?? []).some(assignee => idFromGid(assignee.id) === userId);
	}

	// nur Personen, denen Issues aus dem aktuellen Filter zugewiesen sind
	const people = computed(() => useStore.state.users
		.map(user => {
			const own = issues.value.filter(issue => isAssignedTo(issue, user.id));
			return {
				user,
				total: own.length,
				open: own.filter(issue => prioOf(issue) === NO_PRIO).length,
			};
		})
		.filter(person => person.total > 0));

	// gewählte Person; ohne Wahl die erste mit Issues ohne Prio
	const selectedUserId = computed<number | null>(() => {
		const list = people.value;
		if (list.some(person => person.user.id === useStore.state.prioUserId)) {
			return useStore.state.prioUserId;
		}
		const fallback = list.find(person => person.open) ?? list[0];
		return fallback ? fallback.user.id : null;
	});

	const lanes = computed(() => {
		const own = selectedUserId.value === null ? [] : issues.value.filter(issue => isAssignedTo(issue, selectedUserId.value as number));
		const lane = (key: string, title: string, area: string) => ({
			key,
			title,
			area,
			color: key === NO_PRIO ? '#adb5bd' : (useStore.state.labels?.[key]?.color ?? '#6c757d'),
			issues: own.filter(issue => prioOf(issue) === key),
		});
		return [
			lane(NO_PRIO, 'Ohne Prio', 'none'),
			...PRIO_LABELS.map((prio, index) => lane(prio, prio, 'p' + (index + 1))),
		];
	});

	// --- Drag & Drop ---

	function onDragStart(event: DragEvent, issue: IIssue) {
		draggingIid.value = issue.iid;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', String(issue.iid));
		}
	}

	function onDragEnd() {
		draggingIid.value = null;
		dropTarget.value = null;
	}

	function draggedIssue(): IIssue | undefined {
		return issues.value.find(issue => issue.iid === draggingIid.value);
	}

	function onDragOver(event: DragEvent, key: string) {
		const issue = draggedIssue();
		if (!issue) {
			return;
		}
		event.preventDefault();
		if (event.dataTransfer) {
			event.dataTransfer.dropEffect = 'move';
		}
		// die eigene Lane nicht hervorheben, dort passiert nichts
		dropTarget.value = prioOf(issue) === key ? null : key;
	}

	function onDragLeave(event: DragEvent, key: string) {
		const lane = event.currentTarget as HTMLElement;
		if (dropTarget.value === key && !lane.contains(event.relatedTarget as Node | null)) {
			dropTarget.value = null;
		}
	}

	function onDrop(event: DragEvent, key: string) {
		event.preventDefault();
		const issue = draggedIssue();
		onDragEnd();
		if (issue) {
			setPrio(issue, key);
		}
	}

	// Setzt das Prio-Label (oder entfernt es bei "Ohne Prio"). Die Karte springt sofort
	// in die neue Lane, die Antwort vom Server ersetzt das Issue danach. Bei einem
	// Fehler springt sie zurück.
	async function setPrio(issue: IIssue, key: string) {
		if (prioOf(issue) === key) {
			return;
		}
		const labels = issue.labels.nodes.filter(label => !PRIO_LABELS.includes(label.title));
		if (key !== NO_PRIO) {
			const label = useStore.state.labels?.[key];
			labels.push({ id: label ? 'gid://gitlab/ProjectLabel/' + label.id : key, title: key, color: label?.color ?? '#6c757d' });
		}
		const titles = labels.map(label => label.title);

		error.value = null;
		useStore.setIssueByIid(issue.iid, { ...issue, labels: { nodes: labels } });
		savingIids.value.push(issue.iid);
		try {
			// leerer String statt leerem Array: GitLab entfernt damit alle Labels
			const response = await axios.post(useStore.state.API_PATH + '/assign_issue/' + issue.iid, {
				labels: titles.length ? titles : ''
			});
			useStore.setIssueByIid(issue.iid, response.data);
		} catch (e) {
			useStore.setIssueByIid(issue.iid, issue);
			error.value = `Prio für #${issue.iid} konnte nicht gespeichert werden.`;
		} finally {
			savingIids.value = savingIids.value.filter(iid => iid !== issue.iid);
		}
	}
</script>

<style scoped lang="less">
	.prio-error {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 12px;
		padding: 9px 14px;
		background: #fff5f5;
		border: 1px solid #ffc9c9;
		border-radius: 8px;
		color: #c92a2a;
		font-size: 14px;
	}

	// Links Personen und "Ohne Prio" untereinander, rechts die drei Prios über die volle Höhe
	.prio__layout {
		display: grid;
		grid-template-columns: minmax(260px, 1fr) repeat(3, minmax(220px, 1fr));
		grid-template-rows: auto 1fr;
		grid-template-areas:
			"people p1 p2 p3"
			"none   p1 p2 p3";
		gap: 14px 16px;
		min-height: calc(100vh - 56px - 63px - 40px);
		padding-bottom: 20px;
	}

	.prio__people {
		grid-area: people;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.prio__heading {
		margin-bottom: 4px;
		font-size: 11px;
		font-weight: 700;
		letter-spacing: .06em;
		text-transform: uppercase;
		color: #868e96;
	}

	.person {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		padding: 5px 8px;
		border: 1px solid transparent;
		border-radius: 6px;
		background: none;
		color: #343a40;
		font-size: 14px;
		text-align: left;
		cursor: pointer;

		&:hover {
			background: #f1f3f5;
		}
		&:focus {
			outline: none;
		}
		&:focus-visible {
			box-shadow: 0 0 0 .2rem rgba(0, 123, 255, .25);
		}
	}

	.person--on {
		background: #f1f7ff;
		border-color: #80bdff;
		font-weight: 600;

		&:hover {
			background: #f1f7ff;
		}
	}

	.prio__no-people {
		padding: 6px 8px;
		color: #868e96;
		font-size: 13px;
	}

	.person__avatar {
		width: 20px;
		height: 20px;
		border-radius: 50%;
		flex: none;
	}

	.person__name {
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	// Anzahl ohne Prio (orange) und insgesamt (grau)
	.person__open,
	.person__total {
		min-width: 22px;
		height: 18px;
		padding: 0 6px;
		border-radius: 9px;
		font-size: 11px;
		font-weight: 600;
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.person__open {
		background: #fd7e14;
		color: #fff;
	}

	.person__total {
		background: #f1f3f5;
		color: #868e96;
	}

	.lane {
		display: flex;
		flex-direction: column;
		min-height: 0;
		background: #f8f9fa;
		border: 1px solid #e9ecef;
		border-radius: 10px;
		transition: background-color .15s, border-color .15s;
	}

	.lane--drop {
		background: #f1f7ff;
		border: 1px dashed #339af0;
	}

	.lane__head {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 10px 12px 6px;
		font-weight: 600;
		color: #343a40;
	}

	.lane__dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		flex: none;
	}

	.lane__count {
		margin-left: auto;
		min-width: 22px;
		height: 18px;
		padding: 0 6px;
		border-radius: 9px;
		background: #e9ecef;
		color: #495057;
		font-size: 11px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.lane__cards {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 4px 8px 10px;
	}

	.lane__empty {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 80px;
		border: 1px dashed #dee2e6;
		border-radius: 6px;
		color: #adb5bd;
		font-size: 13px;
	}

	.card-issue {
		padding: 7px 10px 8px;
		background: #fff;
		border: 1px solid #e3e6ea;
		border-radius: 6px;
		box-shadow: 0 1px 2px rgba(0, 0, 0, .04);
		font-size: 14px;
		cursor: grab;

		&:hover {
			border-color: #b9d7fb;
		}
		&:active {
			cursor: grabbing;
		}
	}

	.card-issue--dragging {
		opacity: .4;
	}

	// wird gerade gespeichert
	.card-issue--saving {
		opacity: .6;
	}

	.card-issue__meta {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-bottom: 2px;
		font-size: 12px;
	}

	.card-issue__status {
		--status-color: #6c757d;
		padding: 0 6px;
		border: 1px solid var(--status-color);
		border-radius: 4px;
		color: var(--status-color);
		font-size: 10px;
		font-weight: 700;
		white-space: nowrap;
	}

	.card-issue__labels {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
		margin-top: 6px;
	}

	.card-issue__label {
		max-width: 100%;
		padding: 1px 7px;
		border-radius: 9px;
		font-size: 11px;
		font-weight: 600;
		line-height: 16px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.card-issue__title {
		color: #343a40;
		cursor: pointer;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;

		&:hover {
			color: #007bff;
		}
	}
</style>
