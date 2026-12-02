import { FilterDefinition } from '@/filters/types';
import { ANY, NONE } from '@/filters/constants';
import { idFromGid } from '@/utils/idFromGid';

export const assigneeFilter: FilterDefinition = {
	id: 'assignee',
	label: 'Assignee',
	pinned: true,
	options: () => [
		{ value: NONE, label: 'Unassigned', color: '#495057' },
		{ value: ANY, label: 'Assigned', color: '#495057' },
	],
	matches(issue, value) {
		const assignees = issue.assignees?.nodes ?? [];
		if (value === NONE) {
			return assignees.length === 0;
		}
		if (value === ANY) {
			return assignees.length > 0;
		}
		return assignees.some(assignee => String(idFromGid(assignee.id)) === value);
	},
};
