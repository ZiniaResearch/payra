import { queryOptions } from "@tanstack/react-query";
import { authenticatedRequest } from "@/shared/api/request";

/** Fetches and caches the signed-in account's SMS credit balance. */
export function creditBalanceQueryOptions(sessionId: string) {
	return queryOptions({
		queryKey: ["sms", "credits", "balance", sessionId] as const,
		queryFn: async ({ signal }) => {
			const response = await authenticatedRequest<unknown>({
				method: "GET",
				url: "/api/sms/credits/balance",
				signal,
			});
			return parseCreditBalance(response);
		},
		staleTime: 30_000,
	});
}

function parseCreditBalance(response: unknown) {
	if (
		typeof response === "object" &&
		response !== null &&
		"available_credits" in response &&
		"expires_at" in response
	) {
		const { available_credits: availableCredits, expires_at: expiresAt } =
			response;
		if (
			typeof availableCredits === "number" &&
			Number.isSafeInteger(availableCredits) &&
			availableCredits >= 0 &&
			((expiresAt === null && availableCredits === 0) ||
				(typeof expiresAt === "string" &&
					Number.isFinite(Date.parse(expiresAt))))
		) {
			return { availableCredits, expiresAt };
		}
	}

	throw new Error("Invalid SMS credit balance response.");
}
