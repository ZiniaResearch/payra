import { AxiosError, AxiosHeaders } from "axios";
import {
	MESSAGE_JOBS_PER_PAGE,
	type MessageStatus,
	SMS_JOBS_PATH,
} from "@/modules/messages/message-job-list";
import {
	localRecipientPhone,
	MAX_SAVED_RECIPIENTS,
	normalizeRecipientPhone,
	RECIPIENTS_PATH,
} from "@/modules/messages/recipient";
import { countDraftSmsParts } from "@/modules/messages/sms-parts";
import type { SmsRequest } from "@/modules/messages/sms-request";

const DAY_MS = 86_400_000;
const CREDIT_LIMIT = 24;

const sampleContacts = [
	{ name: "Maya Rahman", phone: "+8801700000042" },
	{ name: "Nadia Islam", phone: "+8801800000018" },
	{ name: "Rafi Ahmed", phone: "+8801300000003" },
	{ name: "Amina Karim", phone: "+8801900000027" },
	{ name: "Tanvir Hasan", phone: "+8801600000034" },
];

type Contact = { id: string; name: string | null; phone: string };
type Job = {
	id: string;
	phone: string;
	message: string;
	send_at: string;
	status: MessageStatus;
};

function reject(code: string, status = 400): never {
	throw new AxiosError(code, undefined, undefined, undefined, {
		data: { error: code },
		status,
		statusText: "Demo request rejected",
		headers: {},
		config: { headers: new AxiosHeaders() },
	});
}

function record(value: unknown): Record<string, unknown> {
	return typeof value === "object" && value !== null ? { ...value } : {};
}

/** Owns all state for a public demo visit, with no network transport. */
export function createDemoSmsWorkspace() {
	const now = Math.floor(Date.now() / 60_000) * 60_000;
	const sendAt = (days: number) => new Date(now + days * DAY_MS).toISOString();
	const expiresAt = sendAt(365);
	const draftPhone = sampleContacts[0].phone;
	let contacts: Contact[] = sampleContacts.map((contact, index) => ({
		...contact,
		id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
	}));
	const sampleJobs: readonly {
		contactIndex: number;
		message: string;
		status: MessageStatus;
		days: number;
	}[] = [
		{
			contactIndex: 0,
			message: "Happy birthday, Maya! Hope you have a lovely day. 🎉",
			status: "queued",
			days: 2,
		},
		{
			contactIndex: 1,
			message: "Quick reminder that our lunch is at noon.",
			status: "sent",
			days: -1,
		},
		{
			contactIndex: 2,
			message: "Remember to bring the book on Friday.",
			status: "failed",
			days: -2,
		},
		{
			contactIndex: 3,
			message: "Hope your first week goes well!",
			status: "queued",
			days: 3,
		},
		{
			contactIndex: 4,
			message: "We’re meeting by the main entrance at 6.",
			status: "sent",
			days: -4,
		},
	];
	let jobs: Job[] = sampleJobs.map(
		({ contactIndex, message, status, days }, index) => ({
			id: `demo-job-${index + 1}`,
			phone: sampleContacts[contactIndex].phone,
			message,
			status,
			send_at: sendAt(days),
		}),
	);

	const reservedCredits = () =>
		jobs.reduce(
			(total, job) =>
				total + (job.status === "queued" ? countDraftSmsParts(job.message) : 0),
			0,
		);

	function recipientWrite(input: Record<string, unknown>, previous?: Contact) {
		const phone =
			typeof input.phone === "string"
				? normalizeRecipientPhone(input.phone)
				: previous?.phone;
		if (!phone) reject("invalid_recipient");
		if (
			contacts.some(
				(contact) => contact.id !== previous?.id && contact.phone === phone,
			)
		) {
			reject("recipient_phone_already_saved", 409);
		}
		const name =
			input.name === undefined ? (previous?.name ?? null) : input.name;
		if (name !== null && typeof name !== "string")
			reject("invalid_recipient_name");
		const saved = { id: previous?.id ?? crypto.randomUUID(), name, phone };
		contacts = [...contacts.filter(({ id }) => id !== saved.id), saved];
		return saved;
	}

	function listJobs(input: Record<string, unknown>) {
		const page = typeof input.page === "number" ? input.page : 1;
		const search =
			typeof input.q === "string" ? input.q.toLocaleLowerCase() : "";
		const rows = jobs
			.map(({ phone, ...job }) => ({
				...job,
				recipient: {
					name:
						contacts.find((contact) => contact.phone === phone)?.name ?? null,
					phone: localRecipientPhone(phone),
				},
			}))
			.filter(
				({ recipient, message, status }) =>
					(!input.status || input.status === status) &&
					(typeof input.prefix !== "string" ||
						recipient.phone.startsWith(input.prefix)) &&
					(!search ||
						[recipient.name, recipient.phone, message].some((value) =>
							value?.toLocaleLowerCase().includes(search),
						)),
			);
		const sort = input.sort;
		if (sort === "recipient_asc" || sort === "recipient_desc") {
			const direction = sort === "recipient_asc" ? 1 : -1;
			rows.sort(
				(a, b) =>
					direction *
					(a.recipient.name ?? a.recipient.phone).localeCompare(
						b.recipient.name ?? b.recipient.phone,
					),
			);
		}
		if (sort === "scheduled_at_asc" || sort === "scheduled_at_desc") {
			const direction = sort === "scheduled_at_asc" ? 1 : -1;
			rows.sort((a, b) => direction * a.send_at.localeCompare(b.send_at));
		}
		const start = (page - 1) * MESSAGE_JOBS_PER_PAGE;
		return {
			page,
			total: rows.length,
			jobs: rows.slice(start, start + MESSAGE_JOBS_PER_PAGE),
		};
	}

	function scheduleJobs(input: Record<string, unknown>) {
		const {
			message,
			recipient_ids: recipientIds,
			send_times: sendTimes,
		} = input;
		if (
			typeof message !== "string" ||
			!Array.isArray(recipientIds) ||
			!Array.isArray(sendTimes)
		) {
			reject("sms_scheduling_unavailable");
		}
		const pending: Job[] = [];
		for (const id of recipientIds) {
			const contact = contacts.find((entry) => entry.id === id);
			if (!contact) reject("invalid_recipient");
			for (const time of sendTimes) {
				if (typeof time !== "string" || !Number.isFinite(Date.parse(time))) {
					reject("sms_scheduling_unavailable");
				}
				pending.push({
					id: crypto.randomUUID(),
					phone: contact.phone,
					message,
					send_at: time,
					status: "queued",
				});
			}
		}
		if (
			reservedCredits() + pending.length * countDraftSmsParts(message) >
			CREDIT_LIMIT
		) {
			reject("insufficient_sms_credits");
		}
		jobs = [...pending, ...jobs];
		return { job_ids: pending.map(({ id }) => id) };
	}

	const request: SmsRequest = async ({ method, url, data, params }) => {
		if (url === "/api/sms/credits/balance" && method === "GET") {
			const reserved = reservedCredits();
			return {
				available_credits: CREDIT_LIMIT - reserved,
				reserved_credits: reserved,
				expires_at: expiresAt,
			};
		}

		if (url === RECIPIENTS_PATH) {
			if (method === "GET")
				return [...contacts].sort((a, b) => a.phone.localeCompare(b.phone));
			if (method === "POST") {
				if (contacts.length >= MAX_SAVED_RECIPIENTS)
					reject("sms_recipient_limit_reached", 409);
				return recipientWrite(record(data));
			}
		}

		if (url?.startsWith(`${RECIPIENTS_PATH}/`)) {
			const contact = contacts.find(
				({ id }) => id === url.slice(RECIPIENTS_PATH.length + 1),
			);
			if (!contact) reject("recipient_not_found", 404);
			if (method === "PATCH") return recipientWrite(record(data), contact);
			if (method === "DELETE") {
				contacts = contacts.filter(({ id }) => id !== contact.id);
				return;
			}
		}

		if (url === SMS_JOBS_PATH) {
			if (method === "GET") return listJobs(record(params));
			if (method === "POST") return scheduleJobs(record(data));
		}

		if (url?.startsWith(`${SMS_JOBS_PATH}/`)) {
			const job = jobs.find(
				({ id }) => id === url.slice(SMS_JOBS_PATH.length + 1),
			);
			if (!job) reject("sms_job_not_found", 404);
			if (method === "DELETE") {
				if (job.status === "sending") reject("sms_job_sending", 409);
				jobs = jobs.filter(({ id }) => id !== job.id);
				return;
			}
			if (method === "PATCH") {
				if (job.status !== "queued") reject("sms_job_not_queued", 409);
				const { message, send_at: time } = record(data);
				const next = {
					...job,
					message: typeof message === "string" ? message : job.message,
					send_at: typeof time === "string" ? time : job.send_at,
				};
				const difference =
					countDraftSmsParts(next.message) - countDraftSmsParts(job.message);
				if (reservedCredits() + difference > CREDIT_LIMIT)
					reject("insufficient_sms_credits");
				jobs = jobs.map((entry) => (entry.id === next.id ? next : entry));
				return;
			}
		}

		throw new Error("Unsupported demo request.");
	};

	return {
		request,
		draftPhone,
		firstSendAt: sendAt(1),
		sampleMessage: sampleJobs[0].message,
	};
}
