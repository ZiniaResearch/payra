const RECIPIENT_ACCENTS = [
	{
		tone: "blue",
		nameClassName: "text-status-blue-text",
		chipClassName: "bg-status-blue-background/75",
	},
	{
		tone: "purple",
		nameClassName: "text-status-purple-text",
		chipClassName: "bg-status-purple-background/75",
	},
	{
		tone: "cyan",
		nameClassName: "text-status-cyan-text",
		chipClassName: "bg-status-cyan-background/75",
	},
	{
		tone: "lime",
		nameClassName: "text-status-lime-text",
		chipClassName: "bg-status-lime-background/75",
	},
	{
		tone: "rose",
		nameClassName: "text-status-rose-text",
		chipClassName: "bg-status-rose-background/75",
	},
] as const;

/** Picks a consistent accent from the numeric or hexadecimal end of a key. */
export function getRecipientAccent(key: string) {
	const suffix = Number.parseInt(key.slice(-4), 16);
	return (
		RECIPIENT_ACCENTS[suffix % RECIPIENT_ACCENTS.length] ?? RECIPIENT_ACCENTS[0]
	);
}
