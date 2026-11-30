import { queryOptions } from "@tanstack/react-query";
import type { SmsRequest } from "@/modules/messages/sms-request";
import { authenticatedRequest } from "@/shared/api/request";

/** Fetches and caches the signed-in account's SMS credit balance. */
export function creditBalanceQueryOptions(
	sessionId: string,
	request: SmsRequest = authenticatedRequest,
) {
	return queryOptions({
		queryKey: ["sms", "credits", "balance", sessionId] as const,
		queryFn: async ({ signal }) => {
			const response = await request({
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
		"reserved_credits" in response &&
		"expires_at" in response
	) {
		const {
			available_credits: availableCredits,
			reserved_credits: reservedCredits,
			expires_at: expiresAt,
		} = response;
		if (
			isCreditCount(availableCredits) &&
			isCreditCount(reservedCredits) &&
			((expiresAt === null &&
				availableCredits === 0 &&
				reservedCredits === 0) ||
				(typeof expiresAt === "string" &&
					Number.isFinite(Date.parse(expiresAt))))
		) {
			return { availableCredits, reservedCredits, expiresAt };
		}
	}

	throw new Error("Invalid SMS credit balance response.");
}

function isCreditCount(value: unknown): value is number {
	return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
