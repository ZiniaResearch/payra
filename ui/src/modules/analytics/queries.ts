import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { authenticatedRequest } from "@/shared/api/request";
import { type AnalyticsPeriod, parseAnalyticsData } from "./analytics";

/** Cache prefix for all Analytics periods in one browser session. */
export function analyticsQueryKey(sessionId: string) {
	return ["sms", "analytics", sessionId] as const;
}

/** Caches the selected period and retains the upcoming chart while switching. */
export function analyticsQueryOptions(
	sessionId: string,
	period: AnalyticsPeriod,
) {
	return queryOptions({
		queryKey: [...analyticsQueryKey(sessionId), period] as const,
		queryFn: async ({ signal }) => {
			const response = await authenticatedRequest<unknown>({
				method: "GET",
				url: "/api/sms/analytics",
				params: { period },
				signal,
			});
			const data = parseAnalyticsData(response);
			if (!data) throw new Error("Invalid SMS analytics response.");
			return data;
		},
		placeholderData: keepPreviousData,
		staleTime: 5_000,
	});
}
