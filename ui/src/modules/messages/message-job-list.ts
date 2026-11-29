import type { SortDirection } from "react-aria-components";
import type { ChipColor } from "@/components/base/badges/chip";
import { localRecipientPhone, normalizeRecipientPhone } from "./recipient";

/** Browser API path for scheduling and managing SMS jobs. */
export const SMS_JOBS_PATH = "/api/sms/jobs";

/** Status labels and chip colors shared by the table, drawer, and filter. */
export const messageStatusChips = {
	queued: { label: "Queued", color: "blue" },
	sending: { label: "Sending", color: "cyan" },
	sent: { label: "Sent", color: "lime" },
	failed: { label: "Failed", color: "rose" },
	partial: { label: "Partially sent", color: "yellow" },
	unknown: { label: "Unknown", color: "gray" },
	expired: { label: "Expired", color: "gray" },
} satisfies Record<string, { label: string; color: ChipColor }>;

/** Statuses the API returns to Messages. */
export type MessageStatus = keyof typeof messageStatusChips;

/** A scheduled SMS as displayed in the Messages table and drawer. */
export interface MessageJob {
	readonly id: string;
	readonly recipient: { readonly phone: string; readonly name?: string };
	readonly message: string;
	readonly scheduledAt: string;
	readonly status: MessageStatus;
}

/** Number of jobs returned by each Messages request. */
export const MESSAGE_JOBS_PER_PAGE = 10;

interface MessageJobsPage {
	readonly total: number;
	readonly jobs: readonly MessageJob[];
}

/** Checks a status from a select control or an API response. */
export function isMessageStatus(value: unknown): value is MessageStatus {
	return typeof value === "string" && Object.hasOwn(messageStatusChips, value);
}

/** Sending jobs cannot be selected or deleted. */
export function canDeleteMessage(status: MessageStatus) {
	return status !== "sending";
}

/** These job outcomes can seed a new Schedule SMS draft. */
export function canRescheduleMessage(status: MessageStatus) {
	return (
		status === "failed" ||
		status === "partial" ||
		status === "unknown" ||
		status === "expired"
	);
}

/** Bangladesh mobile prefixes in local phone-number format. */
export const mobilePrefixes = [
	"013",
	"014",
	"015",
	"016",
	"017",
	"018",
	"019",
] as const;

/** Filters applied together before splitting the results into pages. */
export interface MessageJobFilters {
	readonly search: string;
	readonly status?: MessageStatus;
	readonly prefix?: (typeof mobilePrefixes)[number];
}

/** The order requested by a sortable Messages table header. */
export interface MessageJobSort {
	readonly column: "recipient" | "scheduledAt";
	readonly direction: SortDirection;
}

/** Filters, order, and page requested together from the server. */
export interface MessageJobsView {
	readonly page: number;
	readonly filters: MessageJobFilters;
	readonly sort?: MessageJobSort;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

function parseJob(value: unknown): MessageJob | undefined {
	if (!isRecord(value)) return undefined;
	const { id, message, send_at: scheduledAt, status, recipient } = value;
	if (
		typeof id !== "string" ||
		typeof message !== "string" ||
		typeof scheduledAt !== "string" ||
		!Number.isFinite(Date.parse(scheduledAt)) ||
		!isMessageStatus(status) ||
		!isRecord(recipient)
	) {
		return undefined;
	}
	const { name, phone } = recipient;
	if (
		typeof phone !== "string" ||
		(name !== null && typeof name !== "string")
	) {
		return undefined;
	}
	const normalizedPhone = normalizeRecipientPhone(phone);
	return {
		id,
		recipient: {
			name: name ?? undefined,
			phone: normalizedPhone ? localRecipientPhone(normalizedPhone) : phone,
		},
		message,
		scheduledAt,
		status,
	};
}

/** Parses a server page before it reaches the query cache. */
export function parseMessageJobsPage(
	value: unknown,
	expectedPage: number,
): MessageJobsPage | undefined {
	if (!isRecord(value)) return undefined;
	const { page, total, jobs: rows } = value;
	if (
		page !== expectedPage ||
		typeof total !== "number" ||
		!Number.isSafeInteger(total) ||
		!Array.isArray(rows) ||
		rows.length > MESSAGE_JOBS_PER_PAGE ||
		total < rows.length
	) {
		return undefined;
	}
	const jobs: MessageJob[] = [];
	for (const row of rows) {
		const job = parseJob(row);
		if (!job) return undefined;
		jobs.push(job);
	}
	return { total, jobs };
}
