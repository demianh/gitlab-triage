// Ein Schritt im Ladescreen, z.B. "Issues"
export default interface ILoadStep {
	label: string;
	status: 'pending' | 'done' | 'error';
}
