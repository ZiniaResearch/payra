const RECIPIENT_ACCENTS = [
	{
		tone: "blue",
		nameClassName: "text-status-blue-text",
	},
	{
		tone: "purple",
		nameClassName: "text-status-purple-text",
	},
	{
		tone: "cyan",
		nameClassName: "text-status-cyan-text",
	},
	{
		tone: "lime",
		nameClassName: "text-status-lime-text",
	},
	{
		tone: "rose",
		nameClassName: "text-status-rose-text",
	},
] as const;

/** Picks a consistent accent from the numeric or hexadecimal end of a key. */
export function getRecipientAccent(key: string) {
	const suffix = Number.parseInt(key.slice(-4), 16);
	return (
		RECIPIENT_ACCENTS[suffix % RECIPIENT_ACCENTS.length] ?? RECIPIENT_ACCENTS[0]
	);
}
