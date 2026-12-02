<template>
	<div class="empty-state">
		<div class="empty-state__title">Keine Issues für diese Filter</div>
		<div class="empty-state__description">{{description}}</div>
		<button type="button" class="btn btn-sm btn-outline-primary" @click="$emit('reset')">Filter zurücksetzen</button>
	</div>
</template>

<script setup lang="ts">
	defineProps<{
		description: string;
	}>();
	defineEmits(['reset']);
</script>

<style scoped lang="less">
	.empty-state {
		margin: 20px;
		padding: 48px 16px;
		border: 1px dashed #ced4da;
		border-radius: 10px;
		text-align: center;
	}

	.empty-state__title {
		font-weight: bold;
		color: #343a40;
	}

	.empty-state__description {
		margin: 4px 0 14px;
		font-size: 14px;
		color: #6c757d;
	}
</style>
