import { FilterDefinition } from '@/filters/types';
import { NONE } from '@/filters/constants';

export const milestoneFilter: FilterDefinition = {
	id: 'milestone',
	label: 'Milestone',
	pinned: true,
	options(issues, ctx) {
		const active = ctx.milestones.map(milestone => milestone.title);
		// Milestones an geladenen Issues, die nicht (mehr) aktiv sind
		const other = [...new Set(issues.map(issue => issue.milestone?.title))]
			.filter((title): title is string => !!title && !active.includes(title))
			.sort()
			.reverse();
		return [...active, ...other]
			.map(title => ({ value: title, label: title, tag: title === ctx.targetMilestoneTitle ? 'Target' : undefined }))
			.concat({ value: NONE, label: 'Ohne Milestone', tag: undefined });
	},
	matches: (issue, value) => (issue.milestone?.title ?? NONE) === value,
};
