<template>
	<div class="issue-list">
		<div class="row">
			<template v-for="user in users">
				<div class="col" v-if="hasIssues(user.id)" :key="user.id">
					<div class="username">
						<img :src="user.avatar_url" class="avatar"/>
						{{user.name}}
						<span v-if="issueCountPerPerson[user.id]" class="badge badge-primary float-right">{{issueCountPerPerson[user.id]}}</span>
					</div>
					<div class="list">
						<template v-for="(issue, index) in issues">
							<div class="issue" v-if="issue.assignees.nodes && issue.assignees.nodes.length > 0 && idFromGid(issue.assignees.nodes[0].id) === user.id" :key="issue.iid">
								<span v-if="project">
									<a :href="project.web_url + '/issues/' + issue.iid" target="_blank">
										#{{issue.iid}}
									</a>
								</span>
								<a @click="unassignIssue(index)" class="float-right">&#10005;</a>
								<span class="badge badge-secondary float-right mr-1">{{issue.weight}}</span>
								<span v-for="label in prioLabels(issue)" :key="label.title" class="badge float-right mr-1 prio" :style="{backgroundColor: label.color}">{{label.title}}</span>
								{{issue.title}}
							</div>
						</template>
					</div>
				</div>
			</template>
		</div>
	</div>
</template>

<script setup lang="ts">
	import { computed } from 'vue';
	import axios from 'axios';
	import useStore from '@/useStore'
	import IIssue from '@/interfaces/IIssue';

	const issues = computed(() => useStore.state.issues);
	const users = computed(() => useStore.state.users);
	const project = computed(() => useStore.state.project);
	const issueCountPerPerson = computed(() => useStore.issueCountPerPerson.value);

	const PRIO_LABELS = ['Prio 1', 'Prio 2', 'Prio 3'];

	function prioLabels(issue: IIssue) {
		return issue.labels?.nodes.filter(label => PRIO_LABELS.includes(label.title)) || [];
	}

	function hasIssues(userId: number): boolean {
		return issues.value.some(issue => issue.assignees.nodes?.length > 0 && issue.assignees.nodes.some(assignee => idFromGid(assignee.id) === userId));
	}

	function idFromGid(gid: string): number {
		// parse id from GraphQL node id string, example: "gid://gitlab/User/42"
		let parts = gid.split('/');
		if (parts.length > 0) {
			let id = parseInt(parts[parts.length - 1]);
			if (!isNaN(id)) {
				return id;
			}
		}
		return 0;
	}

	function unassignIssue(index: number) {
		let selectedIssue = issues.value[index];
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
</style>
