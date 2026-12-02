<template>
	<div class="issue-list">
		<div v-if="columns.length === 0" class="text-center text-muted py-5">
			Keine Issues für diese Filter.
		</div>
		<div class="row">
			<div class="col" v-for="column in columns" :key="column.key">
				<div class="username">
					<img v-if="column.user" :src="column.user.avatar_url" class="avatar"/>
					{{column.title}}
					<span class="badge float-right" :class="column.user ? 'badge-primary' : 'badge-secondary'">{{column.issues.length}}</span>
				</div>
				<div class="list">
					<div class="issue" v-for="issue in column.issues" :key="issue.iid">
						<span v-if="project">
							<a :href="project.web_url + '/issues/' + issue.iid" target="_blank">
								#{{issue.iid}}
							</a>
						</span>
						<a v-if="column.user" @click="unassignIssue(issue)" class="float-right">&#10005;</a>
						<span class="badge badge-secondary float-right mr-1">{{issue.weight}}</span>
						<span v-for="label in prioLabels(issue)" :key="label.title" class="badge float-right mr-1 prio" :style="{backgroundColor: label.color}">{{label.title}}</span>
						<span class="issue__title" title="In der Triage öffnen" @click="emit('open', issue.iid)">{{issue.title}}</span>
					</div>
				</div>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
	import { computed } from 'vue';
	import axios from 'axios';
	import useStore from '@/useStore'
	import IIssue from '@/interfaces/IIssue';
	import IUser from '@/interfaces/IUser';
	import { idFromGid } from '@/utils/idFromGid';

	interface Column {
		key: string;
		title: string;
		user: IUser | null;
		issues: IIssue[];
	}

	const emit = defineEmits<{
		(e: 'open', iid: number): void
	}>();

	// gleicher Filter wie in der Triage-Ansicht
	const issues = computed(() => useStore.filteredIssues.value);
	const users = computed(() => useStore.state.users);
	const project = computed(() => useStore.state.project);

	const PRIO_LABELS = ['Prio 1', 'Prio 2', 'Prio 3'];

	// Eine Spalte pro Person mit Treffern, plus "Unassigned", falls es unassigned Treffer gibt
	const columns = computed<Column[]>(() => {
		const result: Column[] = users.value
			.map(user => ({
				key: 'user-' + user.id,
				title: user.name,
				user,
				issues: issues.value.filter(issue => issue.assignees?.nodes?.length > 0 && idFromGid(issue.assignees.nodes[0].id) === user.id)
			}))
			.filter(column => column.issues.length > 0);

		const unassigned = issues.value.filter(issue => !issue.assignees?.nodes?.length);
		if (unassigned.length > 0) {
			result.push({ key: 'unassigned', title: 'Unassigned', user: null, issues: unassigned });
		}
		return result;
	});

	function prioLabels(issue: IIssue) {
		return issue.labels?.nodes.filter(label => PRIO_LABELS.includes(label.title)) || [];
	}

	function unassignIssue(selectedIssue: IIssue) {
		let postData: any = {
			milestone: 0,
			user: 0
		};

		// remove Prio Labels when unassigning
		if (selectedIssue.labels) {
			postData.labels = selectedIssue.labels.nodes
				.filter(label => !PRIO_LABELS.includes(label.title))
				.map(label => label.title);
		}

		axios.post(useStore.state.API_PATH + '/assign_issue/' + selectedIssue.iid, postData).then((response) => {
			useStore.setIssueByIid(selectedIssue.iid, response.data);
		})
	}
</script>

<style scoped lang="less">
	.avatar {
		width: 16px;
		border-radius: 10px;
	}

	.username {
		font-weight: bold;
		margin-bottom: 10px;
	}

	.prio {
		color: #fff;
	}

	.issue {
		border: 1px solid #eee;
		border-radius: 5px;
		padding: 4px 10px;
		margin-bottom: 3px;
	}

	.issue__title {
		cursor: pointer;

		&:hover {
			color: #007bff;
		}
	}
</style>
