import type { SortDirection } from "react-aria-components";
import type { ChipColor } from "@/components/base/badges/chip";
import { localRecipientPhone, normalizeRecipientPhone } from "./recipient";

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

function parseJob(value: unknown): MessageJob | undefined {
	if (
		typeof value !== "object" ||
		value === null ||
		!("id" in value) ||
		typeof value.id !== "string" ||
		!("message" in value) ||
		typeof value.message !== "string" ||
		!("send_at" in value) ||
		typeof value.send_at !== "string" ||
		!Number.isFinite(Date.parse(value.send_at)) ||
		!("status" in value) ||
		!isMessageStatus(value.status) ||
		!("recipient" in value) ||
		typeof value.recipient !== "object" ||
		value.recipient === null ||
		!("phone" in value.recipient) ||
		typeof value.recipient.phone !== "string" ||
		!("name" in value.recipient) ||
		(value.recipient.name !== null && typeof value.recipient.name !== "string")
	) {
		return undefined;
	}
	const { name, phone } = value.recipient;
	const normalizedPhone = normalizeRecipientPhone(phone);
	return {
		id: value.id,
		recipient: {
			name: name ?? undefined,
			phone: normalizedPhone ? localRecipientPhone(normalizedPhone) : phone,
		},
		message: value.message,
		scheduledAt: value.send_at,
		status: value.status,
	};
}

/** Parses a server page before it reaches the query cache. */
export function parseMessageJobsPage(
	value: unknown,
	expectedPage: number,
): MessageJobsPage | undefined {
	if (
		typeof value !== "object" ||
		value === null ||
		!("page" in value) ||
		value.page !== expectedPage ||
		!("total" in value) ||
		typeof value.total !== "number" ||
		!Number.isSafeInteger(value.total) ||
		!("jobs" in value) ||
		!Array.isArray(value.jobs) ||
		value.jobs.length > MESSAGE_JOBS_PER_PAGE ||
		value.total < value.jobs.length
	) {
		return undefined;
	}
	const jobs: MessageJob[] = [];
	for (const row of value.jobs) {
		const job = parseJob(row);
		if (!job) return undefined;
		jobs.push(job);
	}
	return { total: value.total, jobs };
}
