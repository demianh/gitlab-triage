import { FilterDefinition } from '@/filters/types';

export const labelFilter: FilterDefinition = {
	id: 'label',
	label: 'Label',
	pinned: false,
	options(issues) {
		const colors = new Map<string, string>();
		issues.forEach(issue => issue.labels?.nodes?.forEach(label => {
			if (!colors.has(label.title)) {
				colors.set(label.title, label.color);
			}
		}));
		return [...colors.entries()]
			.sort((a, b) => a[0].localeCompare(b[0]))
			.map(([title, color]) => ({ value: title, label: title, color }));
	},
	matches: (issue, value) => issue.labels?.nodes?.some(label => label.title === value) ?? false,
};
