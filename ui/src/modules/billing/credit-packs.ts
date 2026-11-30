/** Pack details shown in the catalog. */
export interface CreditPack {
	readonly code: string;
	readonly name: string;
	readonly credits: number;
	readonly pricePoisha: number;
	readonly validityDays: number;
}

/** Mirrors the seeded catalog while the catalog API is being built. */
export const previewCreditPacks: readonly CreditPack[] = [
	{
		code: "small",
		name: "Small pack",
		credits: 20,
		pricePoisha: 1000,
		validityDays: 365,
	},
	{
		code: "large",
		name: "Large pack",
		credits: 40,
		pricePoisha: 2000,
		validityDays: 365,
	},
];

const takaFormat = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });
const unitPriceFormat = new Intl.NumberFormat("en-BD", {
	minimumFractionDigits: 2,
	maximumFractionDigits: 2,
});

/** Formats the total purchase price of a credit pack. */
export function formatPackPrice(pack: CreditPack): string {
	return `৳${takaFormat.format(pack.pricePoisha / 100)}`;
}

/** Formats the price of one credit in a pack to two decimal places. */
export function formatPackUnitPrice(pack: CreditPack): string {
	return `৳${unitPriceFormat.format(pack.pricePoisha / (100 * pack.credits))}`;
}
