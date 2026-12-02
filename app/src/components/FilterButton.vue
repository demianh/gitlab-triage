<template>
	<div class="filter" ref="root">
		<button
				type="button"
				class="filter-button"
				:class="{'filter-button--active': !isEmpty}"
				:aria-expanded="open"
				:title="'Filter: ' + summary + ' – ' + shownCount + ' von ' + issues.length + ' Issues · ' + sortText"
				@click="open = !open"
		>
			<svg class="filter-button__icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
				<path d="M1.5 2.5h13L9.5 8.6v4.4l-3 1.5V8.6z" fill="currentColor"/>
			</svg>
			<span class="filter-button__summary">{{summary}}</span>
			<span class="filter-button__count">{{shownCount}}</span>
			<svg class="filter-button__caret" viewBox="0 0 10 6" width="10" height="6" aria-hidden="true">
				<path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
			</svg>
		</button>

		<div v-if="open" class="filter-panel" :class="{'filter-panel--right': align === 'right'}" role="dialog" aria-label="Filter">
			<div class="filter-panel__head">
				<b>Filter</b>
				<button v-if="!isEmpty" type="button" class="link-button" @click="reset()">Zurücksetzen</button>
			</div>
			<div class="filter-panel__body">
				<div v-for="group in groups" :key="group.filter.id" class="filter-row">
					<div class="filter-row__label">
						{{group.filter.label}}
						<button
								v-if="!group.filter.pinned"
								type="button"
								class="filter-row__remove"
								:title="group.filter.label + '-Filter entfernen'"
								@click="remove(group.filter.id)"
						>&times;</button>
					</div>
					<div class="filter-row__chips">
						<filter-chip
								v-for="option in group.options"
								:key="option.value"
								:option="option"
								:active="isSelected(group.filter.id, option.value)"
								:count="count(group.filter, option.value)"
								@toggle="toggle(group.filter.id, option.value)"
						></filter-chip>
					</div>
				</div>
				<div v-if="addable.length" class="filter-row">
					<div class="filter-row__label">Weitere</div>
					<div class="filter-row__chips">
						<button
								v-for="filter in addable"
								:key="filter.id"
								type="button"
								class="filter-add"
								@click="add(filter.id)"
						>+ {{filter.label}}</button>
					</div>
				</div>
				<div class="filter-row filter-row--sort">
					<div class="filter-row__label">Sortierung</div>
					<div class="sort">
						<div class="sort__keys" role="radiogroup" aria-label="Sortieren nach">
							<button
									v-for="option in SORT_OPTIONS"
									:key="option.key"
									type="button"
									role="radio"
									class="sort__key"
									:class="{'sort__key--on': sort.key === option.key}"
									:aria-checked="sort.key === option.key"
									@click="emit('update:sort', selectSort(sort, option.key))"
							>{{option.label}}</button>
						</div>
						<button
								type="button"
								class="sort__dir"
								:title="sort.key === 'random' ? 'Neu mischen' : 'Reihenfolge umkehren'"
								@click="emit('update:sort', flipSort(sort))"
						>
							<svg v-if="sort.key === 'random'" viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
								<path d="M13.5 3v3.5H10M13.2 6.4A5.5 5.5 0 1 0 13.5 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
							</svg>
							<svg v-else viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
								<path d="M5 2.5v11M2.5 11 5 13.5 7.5 11M11 13.5v-11M8.5 5 11 2.5 13.5 5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
							</svg>
							{{sort.key === 'random' ? 'Neu mischen' : sortText}}
						</button>
					</div>
				</div>
			</div>
			<div class="filter-panel__foot">
				<span><b>{{shownCount}}</b> von {{issues.length}} Issues</span>
				<button type="button" class="btn btn-sm btn-primary px-3" @click="open = false">Fertig</button>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
	import { computed, ref, onMounted, onBeforeUnmount } from 'vue';
	import FilterChip from '@/components/FilterChip.vue';
	import IIssue from '@/interfaces/IIssue';
	import { FilterContext, FilterDefinition, FilterState } from '@/filters/types';
	import { SORT_OPTIONS, SortState, describeSort, flipSort, selectSort } from '@/filters/sort';
	import {
		FILTERS,
		activeFilters,
		addFilter,
		applyFilters,
		facetCount,
		isFilterEmpty,
		removeFilter,
		summarizeFilter,
		toggleFilterValue
	} from '@/filters';

	const props = defineProps<{
		modelValue: FilterState;
		sort: SortState;
		issues: IIssue[];
		context: FilterContext;
		// Panel am linken oder rechten Rand des Buttons ausrichten
		align?: 'left' | 'right';
	}>();
	const emit = defineEmits<{
		(e: 'update:modelValue', value: FilterState): void
		(e: 'update:sort', value: SortState): void
	}>();

	const open = ref(false);
	const root = ref<HTMLElement | null>(null);

	const shownCount = computed(() => applyFilters(props.issues, props.modelValue).length);
	const isEmpty = computed(() => isFilterEmpty(props.modelValue));
	const summary = computed(() => summarizeFilter(props.modelValue, props.issues, props.context));
	const sortText = computed(() => describeSort(props.sort));
	const groups = computed(() => activeFilters(props.modelValue).map(filter => ({
		filter,
		options: filter.options(props.issues, props.context)
	})));
	const addable = computed(() => FILTERS.filter(filter => !filter.pinned && !(filter.id in props.modelValue)));

	function isSelected(id: string, value: string): boolean {
		return (props.modelValue[id] ?? []).includes(value);
	}

	function count(filter: FilterDefinition, value: string): number {
		return facetCount(props.issues, props.modelValue, filter, value);
	}

	function toggle(id: string, value: string) {
		emit('update:modelValue', toggleFilterValue(props.modelValue, id, value));
	}

	function add(id: string) {
		emit('update:modelValue', addFilter(props.modelValue, id));
	}

	function remove(id: string) {
		emit('update:modelValue', removeFilter(props.modelValue, id));
	}

	function reset() {
		emit('update:modelValue', {});
	}

	// Panel schliessen bei Klick daneben oder Esc.
	// mousedown statt click: beim click ist ein angeklickter Button (z.B. "+ Label") evtl. schon aus dem DOM entfernt.
	const onMouseDown = (e: MouseEvent) => {
		if (open.value && root.value && !root.value.contains(e.target as Node)) {
			open.value = false;
		}
	};
	const onKeyDown = (e: KeyboardEvent) => {
		if (open.value && e.key === 'Escape') {
			open.value = false;
		}
	};

	onMounted(() => {
		document.addEventListener('mousedown', onMouseDown);
		document.addEventListener('keydown', onKeyDown);
	});

	onBeforeUnmount(() => {
		document.removeEventListener('mousedown', onMouseDown);
		document.removeEventListener('keydown', onKeyDown);
	});
</script>

<style scoped lang="less">
	.filter {
		position: relative;
		display: inline-block;
	}

	.filter-button {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: calc(1.5em + .75rem + 2px);
		max-width: 400px;
		padding: 0 10px 0 12px;
		border: 1px solid #ced4da;
		border-radius: .25rem;
		background: #fff;
		color: #495057;
		font-size: 1rem;
		cursor: pointer;
		transition: border-color .15s, box-shadow .15s, background-color .15s;

		&:hover {
			border-color: #adb5bd;
		}
		&:focus {
			outline: none;
		}
		&:focus-visible,
		&[aria-expanded="true"] {
			border-color: #80bdff;
			box-shadow: 0 0 0 .2rem rgba(0, 123, 255, .25);
		}
	}

	.filter-button__icon {
		flex: none;
		color: #868e96;
	}

	.filter-button__summary {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: #212529;
	}

	.filter-button__count {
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

	.filter-button__caret {
		flex: none;
		opacity: .55;
	}

	.filter-button--active {
		border-color: #80bdff;
		background: #f1f7ff;

		.filter-button__icon {
			color: #007bff;
		}
		.filter-button__count {
			background: #007bff;
			color: #fff;
		}
	}

	.filter-panel {
		position: absolute;
		top: calc(100% + 10px);
		left: 0;
		z-index: 1000;
		width: 600px;
		max-width: calc(100vw - 32px);
		background: #fff;
		border: 1px solid #dee2e6;
		border-radius: 10px;
		box-shadow: 0 14px 36px rgba(0, 0, 0, .16);
		text-align: left;

		&::before {
			content: "";
			position: absolute;
			top: -7px;
			left: 26px;
			width: 12px;
			height: 12px;
			background: #fff;
			border-left: 1px solid #dee2e6;
			border-top: 1px solid #dee2e6;
			transform: rotate(45deg);
		}
	}

	// Button am rechten Bildschirmrand: Panel nach links aufklappen
	.filter-panel--right {
		left: auto;
		right: 0;

		&::before {
			left: auto;
			right: 26px;
		}
	}

	.filter-panel__head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 12px 16px 2px;

		b {
			font-size: 15px;
		}
	}

	.filter-panel__body {
		padding: 0 16px 6px;
	}

	.filter-panel__foot {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 10px 16px;
		background: #f8f9fa;
		border-top: 1px solid #e9ecef;
		border-radius: 0 0 10px 10px;
		font-size: 13px;
		color: #6c757d;

		b {
			color: #212529;
		}
	}

	.filter-row {
		display: grid;
		grid-template-columns: 104px 1fr;
		gap: 10px;
		padding: 10px 0;
		border-bottom: 1px solid #f1f3f5;
		align-items: start;

		&:last-child {
			border-bottom: 0;
		}
	}

	.filter-row__label {
		display: flex;
		align-items: center;
		gap: 4px;
		padding-top: 8px;
		font-size: 11px;
		font-weight: 700;
		letter-spacing: .06em;
		text-transform: uppercase;
		color: #868e96;
	}

	.filter-row__remove {
		border: 0;
		background: none;
		padding: 0 2px;
		margin-top: -1px;
		color: #adb5bd;
		font-size: 16px;
		line-height: 1;
		cursor: pointer;

		&:hover {
			color: #dc3545;
		}
	}

	.filter-row__chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	// Sortierung ist kein Filter: etwas abgesetzt, Einfachauswahl statt Chips mit Haken
	.filter-row--sort {
		border-top: 1px solid #e9ecef;
		margin-top: 2px;
	}

	.sort {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
	}

	.sort__keys {
		display: inline-flex;
		padding: 2px;
		gap: 2px;
		background: #f1f3f5;
		border: 1px solid #dee2e6;
		border-radius: 8px;
	}

	.sort__key {
		height: 26px;
		padding: 0 12px;
		border: 0;
		border-radius: 6px;
		background: transparent;
		color: #495057;
		font-size: 13px;
		font-weight: 500;
		cursor: pointer;

		&:hover {
			color: #212529;
			background: rgba(255, 255, 255, .6);
		}

		&:focus {
			outline: none;
		}
		&:focus-visible {
			box-shadow: 0 0 0 .2rem rgba(0, 123, 255, .25);
		}
	}

	.sort__key--on {
		background: #fff;
		color: #212529;
		box-shadow: 0 1px 3px rgba(0, 0, 0, .12);

		&:hover {
			background: #fff;
		}
	}

	.sort__dir {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		height: 28px;
		padding: 0 8px;
		border: 0;
		border-radius: 6px;
		background: none;
		color: #007bff;
		font-size: 13px;
		cursor: pointer;

		&:hover {
			background: #f1f7ff;
		}

		&:focus {
			outline: none;
		}
		&:focus-visible {
			box-shadow: 0 0 0 .2rem rgba(0, 123, 255, .25);
		}
	}

	.filter-add {
		height: 28px;
		padding: 0 11px;
		border: 1px dashed #ced4da;
		border-radius: 14px;
		background: transparent;
		color: #495057;
		font-size: 13px;
		font-weight: 500;
		cursor: pointer;

		&:hover {
			border-color: #adb5bd;
			background: #fff;
		}
	}

	.link-button {
		border: 0;
		background: none;
		padding: 0;
		color: #007bff;
		font-size: 13px;
		cursor: pointer;

		&:hover {
			text-decoration: underline;
		}
	}
</style>
