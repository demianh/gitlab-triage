import IIssue from '@/interfaces/IIssue';

export type SortKey = 'age' | 'weight' | 'random';

export interface SortState {
	key: SortKey;
	// age: neueste zuerst, weight: höchstes zuerst
	desc: boolean;
	// nur für 'random': gleicher Seed = gleiche Reihenfolge, auch nach Reload oder Zuweisen
	seed: number;
}

export const SORT_OPTIONS: { key: SortKey; label: string }[] = [
	{ key: 'age', label: 'Alter' },
	{ key: 'weight', label: 'Weight' },
	{ key: 'random', label: 'Zufall' },
];

// entspricht der Reihenfolge vom Server (GitLab liefert neueste zuerst)
export const startSortState = (): SortState => ({ key: 'age', desc: true, seed: 0 });

const newSeed = () => Math.floor(Math.random() * 0x7fffffff);

// Pseudozufälliger, aber stabiler Rang pro Issue
function randomRank(iid: number, seed: number): number {
	let h = (Math.imul(Number(iid), 0x9e3779b1) ^ seed) >>> 0;
	h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
	h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
	return (h ^ (h >>> 16)) >>> 0;
}

// iid kommt aus GraphQL als String, darum Number()
const newestFirst = (a: IIssue, b: IIssue) => Number(b.iid) - Number(a.iid);

export function sortIssues(issues: IIssue[], sort: SortState): IIssue[] {
	const dir = sort.desc ? -1 : 1;
	const sorted = [...issues];
	switch (sort.key) {
		case 'age':
			return sorted.sort((a, b) => dir * (Number(a.iid) - Number(b.iid)));
		case 'weight':
			return sorted.sort((a, b) => dir * ((a.weight || 0) - (b.weight || 0)) || newestFirst(a, b));
		case 'random':
			return sorted.sort((a, b) => randomRank(a.iid, sort.seed) - randomRank(b.iid, sort.seed));
	}
	return sorted;
}

// Klick auf eine Sortierung: neue wird absteigend gewählt, die aktive dreht die Richtung (Zufall: neu mischen)
export function selectSort(sort: SortState, key: SortKey): SortState {
	if (sort.key === key) {
		return flipSort(sort);
	}
	return { key, desc: true, seed: key === 'random' ? newSeed() : sort.seed };
}

export function flipSort(sort: SortState): SortState {
	if (sort.key === 'random') {
		return { ...sort, seed: newSeed() };
	}
	return { ...sort, desc: !sort.desc };
}

export function describeSort(sort: SortState): string {
	switch (sort.key) {
		case 'age':
			return sort.desc ? 'Neueste zuerst' : 'Älteste zuerst';
		case 'weight':
			return sort.desc ? 'Höchstes Weight zuerst' : 'Tiefstes Weight zuerst';
		case 'random':
			return 'Zufällige Reihenfolge';
	}
}
