import { FilterDefinition } from '@/filters/types';
import { STATUS_OPTIONS } from '@/filters/constants';

const FALLBACK_COLOR = '#6c757d';

export const statusFilter: FilterDefinition = {
	id: 'status',
	label: 'Status',
	pinned: true,
	options(issues) {
		return STATUS_OPTIONS.map(name => ({
			value: name,
			label: name,
			// Farbe aus GitLab übernehmen, sobald ein Issue diesen Status hat
			color: issues.find(issue => issue.status?.name === name)?.status?.color || FALLBACK_COLOR,
		}));
	},
	matches: (issue, value) => issue.status?.name === value,
};
