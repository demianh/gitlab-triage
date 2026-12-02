<template>
	<div class="loading-screen" :class="{'loading-screen--failed': failed}">
		<loading-animation class="loading-screen__animation"></loading-animation>
		<div class="loading-screen__caption" role="status">
			{{failed ? 'Laden fehlgeschlagen' : caption}}
		</div>
		<ul class="loading-screen__steps" aria-label="Ladeschritte">
			<li v-for="step in steps" :key="step.label" class="step" :class="'step--' + step.status">
				<span v-if="step.status === 'pending'" class="step__spinner" aria-hidden="true"></span>
				<span v-else class="step__icon" aria-hidden="true">{{step.status === 'done' ? '✓' : '✕'}}</span>
				{{step.label}}
				<span class="sr-only">{{STATUS_TEXT[step.status]}}</span>
			</li>
		</ul>
		<button v-if="failed" type="button" class="btn btn-sm btn-outline-primary" @click="$emit('retry')">Nochmals versuchen</button>
	</div>
</template>

<script setup lang="ts">
	import { computed } from 'vue';
	import LoadingAnimation from '@/components/LoadingAnimation.vue';
	import ILoadStep from '@/interfaces/ILoadStep';

	const props = defineProps<{
		caption: string;
		steps: ILoadStep[];
	}>();
	defineEmits(['retry']);

	const STATUS_TEXT = { pending: 'lädt', done: 'fertig', error: 'fehlgeschlagen' };

	const failed = computed(() => props.steps.some(step => step.status === 'error'));
</script>

<style scoped lang="less">
	// unter der App-Leiste (56px) mittig; erst nach 300ms einblenden, damit kurzes Laden nicht flackert
	.loading-screen {
		min-height: calc(100vh - 56px);
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 10px;
		padding: 30px 16px 80px;
		animation: loading-fade-in .3s ease-out .3s both;
	}

	@keyframes loading-fade-in {
		from { opacity: 0; }
		to { opacity: 1; }
	}

	.loading-screen__animation {
		width: 300px;
		max-width: 100%;
		height: auto;
	}

	// bei einem Fehler bleibt die Animation stehen
	.loading-screen--failed :deep(.ld *) {
		animation-play-state: paused;
	}

	.loading-screen__caption {
		font-size: 14px;
		color: #868e96;
	}

	.loading-screen--failed .loading-screen__caption {
		color: #c92a2a;
		font-weight: 600;
	}

	.loading-screen__steps {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 6px;
		margin: 2px 0 6px;
		padding: 0;
		list-style: none;
	}

	.step {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 26px;
		padding: 0 10px 0 8px;
		border-radius: 13px;
		background: #f1f3f5;
		color: #868e96;
		font-size: 12px;
		transition: background-color .2s, color .2s;
	}

	.step--done {
		background: #ebf7ef;
		color: #1e5631;

		.step__icon {
			color: #28a745;
		}
	}

	.step--error {
		background: #fff5f5;
		color: #c92a2a;
	}

	.step__icon {
		font-weight: 700;
	}

	.step__spinner {
		width: 11px;
		height: 11px;
		border: 2px solid #ced4da;
		border-top-color: #007bff;
		border-radius: 50%;
		animation: step-spin .8s linear infinite;
	}

	@keyframes step-spin {
		to { transform: rotate(360deg); }
	}

	@media (prefers-reduced-motion: reduce) {
		.step__spinner {
			animation: none;
		}
	}
</style>
