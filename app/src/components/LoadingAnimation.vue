<template>
	<!-- Variante A aus design/loading.html: Issues fliegen vom Stapel in die Spalten der Personen -->
	<svg class="ld" viewBox="0 0 240 150" aria-hidden="true">
		<rect v-for="x in COLUMNS" :key="x" :x="x" y="32" width="38" height="108" rx="6" fill="#f8f9fa" stroke="#e9ecef"/>
		<circle
				v-for="(avatar, index) in AVATARS"
				:key="avatar.x"
				:class="'ld__avatar ld__avatar--' + (index + 1)"
				:cx="avatar.x"
				cy="18"
				r="7"
				:fill="avatar.color"
		/>
		<g v-for="card in PLACED" :key="card.x + '-' + card.y">
			<rect :x="card.x" :y="card.y" width="34" height="22" rx="3" fill="#fff" stroke="#ced4da"/>
			<rect :x="card.x" :y="card.y" width="3.5" height="22" rx="1.5" :fill="card.color"/>
			<rect :x="card.x + 8" :y="card.y + 6" width="20" height="3" rx="1.5" fill="#adb5bd"/>
			<rect :x="card.x + 8" :y="card.y + 12" width="13" height="3" rx="1.5" fill="#dee2e6"/>
		</g>
		<!-- Stapel -->
		<rect x="26" y="80" width="34" height="22" rx="3" fill="#f1f3f5" stroke="#dee2e6"/>
		<rect x="23" y="76" width="34" height="22" rx="3" fill="#fff" stroke="#dee2e6"/>
		<!-- fliegende Karten, die oberste zuletzt -->
		<g v-for="card in FLYING" :key="card.n" :class="'ld__card ld__card--' + card.n">
			<rect x="20" y="72" width="34" height="22" rx="3" fill="#fff" stroke="#ced4da"/>
			<rect x="20" y="72" width="3.5" height="22" rx="1.5" :fill="card.color"/>
			<rect x="28" y="78" width="20" height="3" rx="1.5" fill="#adb5bd"/>
			<rect x="28" y="84" width="13" height="3" rx="1.5" fill="#dee2e6"/>
		</g>
	</svg>
</template>

<script setup lang="ts">
	// Statusfarben: New, Ready, Next Release
	const NEW = '#737278';
	const READY = '#1f75cb';
	const NEXT = '#28a745';

	const COLUMNS = [106, 148, 190];
	const AVATARS = [
		{ x: 125, color: '#e8590c' },
		{ x: 167, color: '#1c7ed6' },
		{ x: 209, color: '#2f9e44' },
	];
	// bereits zugewiesene Karten in den Spalten
	const PLACED = [
		{ x: 108, y: 38, color: READY },
		{ x: 150, y: 38, color: NEXT },
		{ x: 150, y: 64, color: READY },
	];
	// Karte 1 fliegt in Spalte 1, Karte 2 in Spalte 3, Karte 3 in Spalte 2
	const FLYING = [
		{ n: 3, color: NEXT },
		{ n: 2, color: NEW },
		{ n: 1, color: READY },
	];
</script>

<style scoped lang="less">
	.ld * {
		transform-box: fill-box;
		transform-origin: center;
	}

	.ld__card {
		animation: 3.6s cubic-bezier(.45, 0, .2, 1) infinite;
	}
	.ld__card--1 { animation-name: ld-card-1; }
	.ld__card--2 { animation-name: ld-card-2; }
	.ld__card--3 { animation-name: ld-card-3; }

	// Stapel → anheben → Bogen → Landeplatz, halten, am Ende ausblenden
	@keyframes ld-card-1 {
		0%, 4%    { transform: translate(0, 0) scale(1); opacity: 1; }
		9%        { transform: translate(0, -8px) scale(1.08); }
		16%       { transform: translate(44px, -22px) scale(1.08); }
		24%, 86%  { transform: translate(88px, -8px) scale(1); opacity: 1; }
		95%, 100% { transform: translate(88px, -8px) scale(1); opacity: 0; }
	}
	@keyframes ld-card-2 {
		0%, 29%   { transform: translate(0, 0) scale(1); opacity: 1; }
		34%       { transform: translate(0, -8px) scale(1.08); }
		41%       { transform: translate(86px, -46px) scale(1.08); }
		49%, 86%  { transform: translate(172px, -34px) scale(1); opacity: 1; }
		95%, 100% { transform: translate(172px, -34px) scale(1); opacity: 0; }
	}
	@keyframes ld-card-3 {
		0%, 54%   { transform: translate(0, 0) scale(1); opacity: 1; }
		59%       { transform: translate(0, -8px) scale(1.08); }
		66%       { transform: translate(65px, -14px) scale(1.08); }
		74%, 86%  { transform: translate(130px, 18px) scale(1); opacity: 1; }
		95%, 100% { transform: translate(130px, 18px) scale(1); opacity: 0; }
	}

	// Avatar wippt, wenn eine Karte in seiner Spalte landet
	.ld__avatar {
		animation: 3.6s ease-out infinite;
	}
	.ld__avatar--1 { animation-name: ld-bump-1; }
	.ld__avatar--2 { animation-name: ld-bump-2; }
	.ld__avatar--3 { animation-name: ld-bump-3; }
	@keyframes ld-bump-1 { 0%, 23% { transform: scale(1); } 27% { transform: scale(1.4); } 33%, 100% { transform: scale(1); } }
	@keyframes ld-bump-3 { 0%, 48% { transform: scale(1); } 52% { transform: scale(1.4); } 58%, 100% { transform: scale(1); } }
	@keyframes ld-bump-2 { 0%, 73% { transform: scale(1); } 77% { transform: scale(1.4); } 83%, 100% { transform: scale(1); } }

	@media (prefers-reduced-motion: reduce) {
		.ld * {
			animation: none !important;
		}
	}
</style>
