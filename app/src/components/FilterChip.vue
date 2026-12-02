<template>
	<button
			type="button"
			class="filter-chip"
			:class="{'filter-chip--on': active, 'filter-chip--zero': !active && count === 0}"
			:style="{'--chip-color': option.color || '#343a40'}"
			:aria-pressed="active"
			@click="$emit('toggle')"
	>
		<span class="filter-chip__mark">
			<svg v-if="active" viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">
				<path d="M2.5 6.3l2.3 2.2 4.7-4.9" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
			</svg>
		</span>
		{{option.label}}
		<span v-if="option.tag" class="filter-chip__tag">{{option.tag}}</span>
		<span class="filter-chip__count">{{count}}</span>
	</button>
</template>

<script setup lang="ts">
	import { FilterOption } from '@/filters/types';

	defineProps<{
		option: FilterOption;
		active: boolean;
		count: number;
	}>();
	defineEmits(['toggle']);
</script>

<style scoped lang="less">
	.filter-chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 28px;
		padding: 0 6px 0 9px;
		border: 1px solid #ced4da;
		border-radius: 14px;
		background: #fff;
		color: #495057;
		font-size: 13px;
		font-weight: 500;
		line-height: 1;
		white-space: nowrap;
		cursor: pointer;
		transition: background-color .12s, border-color .12s;

		&:hover {
			border-color: #adb5bd;
		}
		&:focus {
			outline: none;
		}
		&:focus-visible {
			box-shadow: 0 0 0 3px rgba(0, 123, 255, .3);
		}
	}

	.filter-chip__mark {
		flex: none;
		width: 14px;
		height: 14px;
		border-radius: 50%;
		border: 2px solid var(--chip-color);
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.filter-chip__count {
		flex: none;
		min-width: 20px;
		height: 18px;
		padding: 0 6px;
		border-radius: 9px;
		background: #f1f3f5;
		color: #6c757d;
		font-size: 11px;
		font-weight: 600;
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.filter-chip__tag {
		font-size: 10px;
		font-weight: 700;
		letter-spacing: .04em;
		text-transform: uppercase;
		color: #1f75cb;
		background: #e7f1fb;
		border-radius: 4px;
		padding: 2px 5px;
	}

	.filter-chip--on {
		border-color: var(--chip-color);
		background: color-mix(in srgb, var(--chip-color) 10%, #fff);
		color: #212529;

		.filter-chip__mark {
			background: var(--chip-color);
		}
		.filter-chip__count {
			background: var(--chip-color);
			color: #fff;
		}
	}

	.filter-chip--zero {
		color: #adb5bd;

		.filter-chip__mark {
			opacity: .45;
		}
	}
</style>
