// parse id from GraphQL node id string, example: "gid://gitlab/User/42"
export function idFromGid(gid: string): number {
	const parts = gid.split('/');
	if (parts.length > 0) {
		const id = parseInt(parts[parts.length - 1]);
		if (!isNaN(id)) {
			return id;
		}
	}
	return 0;
}
