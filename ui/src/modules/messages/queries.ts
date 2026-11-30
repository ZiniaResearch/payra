import { queryOptions } from "@tanstack/react-query";
import { authenticatedRequest } from "@/shared/api/request";
import {
	type MessageJobsView,
	parseMessageJobsPage,
	SMS_JOBS_PATH,
} from "./message-job-list";
import { parseSavedRecipient, RECIPIENTS_PATH } from "./recipient";
import type { SmsRequest } from "./sms-request";

/** Caches the saved contacts independently of other scheduling data. */
export function savedRecipientsQueryOptions(
	sessionId: string,
	request: SmsRequest = authenticatedRequest,
) {
	return queryOptions({
		queryKey: ["sms", "recipients", sessionId],
		queryFn: async ({ signal }) => {
			const recipients = await request({
				method: "GET",
				url: RECIPIENTS_PATH,
				signal,
			});
			if (!Array.isArray(recipients)) {
				throw new Error("Invalid saved recipients response.");
			}
			return recipients.map(parseSavedRecipient);
		},
		staleTime: 60_000,
	});
}

/** Key prefix for all Messages pages in one browser session. */
export function messageJobsQueryKey(sessionId: string) {
	return ["sms", "jobs", sessionId] as const;
}

/** Caches only the requested combination of filters, order, and page. */
export function messageJobsQueryOptions(
	sessionId: string,
	{ page, filters, sort }: MessageJobsView,
	request: SmsRequest = authenticatedRequest,
) {
	const sortColumn =
		sort?.column === "recipient" ? "recipient" : "scheduled_at";
	const params = {
		page,
		q: filters.search || undefined,
		status: filters.status,
		prefix: filters.prefix,
		sort: sort
			? `${sortColumn}_${sort.direction === "ascending" ? "asc" : "desc"}`
			: undefined,
	};
	return queryOptions({
		queryKey: [...messageJobsQueryKey(sessionId), params] as const,
		queryFn: async ({ signal }) => {
			const response = await request({
				method: "GET",
				url: SMS_JOBS_PATH,
				params,
				signal,
			});
			const result = parseMessageJobsPage(response, page);
			if (!result) throw new Error("Invalid SMS jobs response.");
			return result;
		},
		placeholderData: (previous, previousQuery) => {
			const previousParams = previousQuery?.queryKey[3];
			// The count belongs to the filters, regardless of page or order.
			return previousParams &&
				previousParams.q === params.q &&
				previousParams.status === params.status &&
				previousParams.prefix === params.prefix
				? previous
				: undefined;
		},
		staleTime: 5_000,
	});
}

/** Keeps a reschedule source in memory rather than in the URL or history. */
export function rescheduleDraftKey(sessionId: string, jobId: string) {
	return ["sms", "reschedule", sessionId, jobId] as const;
}
