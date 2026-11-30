const creditNumber = new Intl.NumberFormat("en-US");

/** Formats an SMS credit count with its unit. */
export function formatCredits(credits: number): string {
	return `${creditNumber.format(credits)} ${credits === 1 ? "credit" : "credits"}`;
}
