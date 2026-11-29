import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import {
	AuthenticationRequiredError,
	SessionRecoveredError,
} from "@/modules/auth/refresh";
import { authenticatedRequest, readApiErrorCode } from "@/shared/api/request";
import { messageJobsQueryKey, savedRecipientsQueryOptions } from "./queries";
import {
	parseSavedRecipient,
	RECIPIENTS_PATH,
	type RecipientFields,
	type RecipientId,
	SAVED_RECIPIENT_LIMIT_MESSAGE,
	type SavedRecipient,
} from "./recipient";
import { type ScheduleInput, saveSchedule } from "./schedule-api";

const RECIPIENT_LIMIT_ERROR = "sms_recipient_limit_reached";

interface UpdateRecipientInput {
	readonly id: RecipientId;
	readonly changes: Partial<RecipientFields>;
}

function useUpdateRecipientsCache(sessionId: string) {
	const queryClient = useQueryClient();
	const { queryKey } = savedRecipientsQueryOptions(sessionId);

	return async (
		update: (current: readonly SavedRecipient[]) => SavedRecipient[],
	) => {
		await queryClient.cancelQueries({ queryKey, exact: true });
		queryClient.setQueryData(queryKey, (current) =>
			current ? update(current) : current,
		);
		void queryClient.invalidateQueries({
			queryKey: messageJobsQueryKey(sessionId),
		});
	};
}

function upsertSavedRecipient(
	current: readonly SavedRecipient[],
	saved: SavedRecipient,
) {
	// The API returns recipients ordered by their normalized phone numbers.
	const next = current.filter(({ id }) => id !== saved.id);
	const index = next.findIndex(({ phone }) => phone > saved.phone);
	next.splice(index === -1 ? next.length : index, 0, saved);
	return next;
}

async function writeRecipient(
	method: "POST" | "PATCH",
	url: string,
	data: Partial<RecipientFields>,
) {
	return parseSavedRecipient(
		await authenticatedRequest<unknown>({
			method,
			url,
			headers: { "X-Requested-With": "XmlHttpRequest" },
			data,
		}),
	);
}

/** Saves a new recipient and adds the server response to the session's list. */
export function useSaveRecipient(sessionId: string) {
	const updateCache = useUpdateRecipientsCache(sessionId);
	const queryClient = useQueryClient();
	const { queryKey } = savedRecipientsQueryOptions(sessionId);
	return useMutation({
		networkMode: "always",
		gcTime: 0,
		mutationFn: (data: RecipientFields) =>
			writeRecipient("POST", RECIPIENTS_PATH, data),
		onSuccess: (saved) =>
			updateCache((current) => upsertSavedRecipient(current, saved)),
		onError: (error) => {
			if (
				isAxiosError<unknown>(error) &&
				readApiErrorCode(error.response?.data) === RECIPIENT_LIMIT_ERROR
			) {
				void queryClient.invalidateQueries({ queryKey, exact: true });
			}
		},
	});
}

/** Identifies pending changes to saved recipients for this session. */
export function savedRecipientChangeKey(sessionId: string) {
	return ["sms", "recipients", sessionId, "change"] as const;
}

/** Updates a saved recipient and refreshes its cached details by ID. */
export function useUpdateRecipient(sessionId: string) {
	const updateCache = useUpdateRecipientsCache(sessionId);
	return useMutation({
		mutationKey: [...savedRecipientChangeKey(sessionId), "update"],
		networkMode: "always",
		retry: false,
		gcTime: 0,
		mutationFn: ({ id, changes }: UpdateRecipientInput) =>
			writeRecipient("PATCH", `${RECIPIENTS_PATH}/${id}`, changes),
		onSuccess: (saved) =>
			updateCache((current) => upsertSavedRecipient(current, saved)),
	});
}

/** Removes the saved recipient from the cache and draft before the mutation settles. */
export function useDeleteRecipient(
	sessionId: string,
	onDeleted: (id: RecipientId) => void,
) {
	const updateCache = useUpdateRecipientsCache(sessionId);
	return useMutation({
		mutationKey: [...savedRecipientChangeKey(sessionId), "delete"],
		networkMode: "always",
		retry: false,
		gcTime: 0,
		mutationFn: async (id: RecipientId) => {
			try {
				await authenticatedRequest<void>({
					method: "DELETE",
					url: `${RECIPIENTS_PATH}/${id}`,
					headers: { "X-Requested-With": "XmlHttpRequest" },
				});
			} catch (error) {
				// A retry can find the recipient already removed after a lost reply.
				const response = isAxiosError<unknown>(error)
					? error.response
					: undefined;
				if (
					response?.status !== 404 ||
					readApiErrorCode(response.data) !== "recipient_not_found"
				) {
					throw error;
				}
			}
		},
		onSuccess: async (_result, id) => {
			await updateCache((current) =>
				current.filter((recipient) => recipient.id !== id),
			);
			onDeleted(id);
		},
	});
}

/** Returns the message to show when a recipient write fails. */
export function recipientErrorMessage(
	error: unknown,
	action: "save" | "delete",
): string {
	if (
		error instanceof AuthenticationRequiredError ||
		error instanceof SessionRecoveredError
	) {
		return error.message;
	}

	if (isAxiosError<unknown>(error)) {
		switch (readApiErrorCode(error.response?.data)) {
			case "invalid_recipient":
				return "Enter a valid Bangladeshi mobile number.";
			case "invalid_recipient_name":
				return "Enter a valid contact name.";
			case "recipient_phone_already_saved":
				return "This phone number is already saved.";
			case RECIPIENT_LIMIT_ERROR:
				return SAVED_RECIPIENT_LIMIT_MESSAGE;
			case "recipient_not_found":
				return "This recipient is no longer available.";
		}
	}

	return `Could not ${action} the recipient. Try again.`;
}

/** Deletes a job and refreshes the current session's filtered history. */
export function useDeleteMessageJob(sessionId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		networkMode: "always",
		retry: false,
		gcTime: 0,
		mutationFn: async (jobId: string) => {
			try {
				await authenticatedRequest<void>({
					method: "DELETE",
					url: `/api/sms/jobs/${encodeURIComponent(jobId)}`,
					headers: { "X-Requested-With": "XmlHttpRequest" },
				});
			} catch (error) {
				// A previous request may have deleted the job before its reply was lost.
				const response = isAxiosError<unknown>(error)
					? error.response
					: undefined;
				if (
					response?.status !== 404 ||
					readApiErrorCode(response.data) !== "sms_job_not_found"
				) {
					throw error;
				}
			}
		},
		onSettled: () =>
			queryClient.invalidateQueries({
				queryKey: messageJobsQueryKey(sessionId),
			}),
	});
}

/** Returns the feedback for a failed attempt to delete a job. */
export function messageJobDeleteError(error: unknown): string {
	if (
		error instanceof AuthenticationRequiredError ||
		error instanceof SessionRecoveredError
	) {
		return error.message;
	}
	if (
		isAxiosError<unknown>(error) &&
		readApiErrorCode(error.response?.data) === "sms_job_sending"
	) {
		return "This message is sending. Try again when it finishes.";
	}
	return "Couldn’t confirm deletion. Try again.";
}

/** Saves a schedule once and exposes the request state to the composer. */
export function useScheduleSms(sessionId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		networkMode: "always",
		retry: false,
		gcTime: 0,
		mutationFn: async (input: ScheduleInput) => {
			const result = await saveSchedule(input);
			if (result._tag === "error") throw result.error;
		},
		onSuccess: () => {
			void queryClient.invalidateQueries({
				queryKey: messageJobsQueryKey(sessionId),
			});
		},
	});
}
