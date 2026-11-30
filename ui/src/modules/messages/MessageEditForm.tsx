import { fromAbsolute, toCalendarDate, toTime } from "@internationalized/date";
import { useQuery } from "@tanstack/react-query";
import { type SubmitEvent, useId, useState } from "react";
import { Button } from "@/components/base/buttons/button";
import {
	DrawerBody,
	DrawerFooter,
	DrawerHeader,
} from "@/components/base/drawer/drawer";
import { SpinnerGlyph } from "@/components/base/spinner/spinner";
import { Textarea } from "@/components/base/textarea/textarea";
import { toast } from "@/components/base/toast/toast";
import { creditBalanceQueryOptions } from "@/modules/billing/queries";
import type { MessageJob } from "./message-job-list";
import { messageJobEditFeedback, useEditMessageJob } from "./mutations";
import {
	type ScheduleDateTime,
	ScheduleDateTimePicker,
	scheduleInstant,
} from "./ScheduleDateTimePicker";
import { CREDIT_EXPIRY_HINT } from "./ScheduleTimeOptions";
import { SCHEDULE_TIME_ZONE } from "./schedule-time-zone";

const NO_OTHER_SEND_TIMES: ScheduleDateTime[] = [];

/** Edits the text and time of a queued job in the Messages drawer. */
export function MessageEditForm({
	job,
	sessionId,
	onClose,
}: {
	job: MessageJob;
	sessionId: string;
	onClose: () => void;
}) {
	const formId = useId();
	const [original] = useState(job);
	const [message, setMessage] = useState(original.message);
	const [sendTime, setSendTime] = useState(() => {
		const scheduled = fromAbsolute(
			Date.parse(original.scheduledAt),
			SCHEDULE_TIME_ZONE,
		);
		return { date: toCalendarDate(scheduled), time: toTime(scheduled) };
	});
	const edit = useEditMessageJob(sessionId);
	const balance = useQuery(creditBalanceQueryOptions(sessionId));
	const creditExpiresAt = balance.isError ? undefined : balance.data?.expiresAt;
	const editedInstant = scheduleInstant(sendTime);
	const timeChanged =
		editedInstant.getTime() !== Date.parse(original.scheduledAt);
	const messageChanged = message !== original.message;
	const timeOutsideCreditValidity =
		timeChanged &&
		(!creditExpiresAt ||
			editedInstant.getTime() >= Date.parse(creditExpiresAt));
	const feedback = edit.error ? messageJobEditFeedback(edit.error) : undefined;
	const canEdit = job.status === "queued" && !feedback?.unavailable;
	const canSave =
		canEdit &&
		!edit.isPending &&
		!timeOutsideCreditValidity &&
		message.trim().length > 0 &&
		(messageChanged || timeChanged);
	const errorMessage =
		feedback?.message ??
		(!canEdit
			? "This message is no longer queued."
			: timeOutsideCreditValidity
				? CREDIT_EXPIRY_HINT
				: undefined);

	function submit(event: SubmitEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!canSave) return;
		edit.mutate(
			{
				jobId: job.id,
				message: messageChanged ? message : undefined,
				sendAt: timeChanged ? editedInstant.toISOString() : undefined,
			},
			{
				onSuccess: () => {
					toast.success("SMS updated.");
					onClose();
				},
			},
		);
	}

	return (
		<>
			<DrawerHeader title="Edit queued SMS" />
			<DrawerBody className="flex flex-col gap-5">
				<dl className="flex flex-col gap-1">
					<dt className="text-body-medium">Recipient</dt>
					<dd className="flex flex-col text-text-primary">
						{job.recipient.name && <bdi>{job.recipient.name}</bdi>}
						<bdi dir="ltr">{job.recipient.phone}</bdi>
					</dd>
				</dl>
				<form
					id={formId}
					onSubmit={submit}
					aria-busy={edit.isPending}
					inert={edit.isPending || !canEdit}
					className="flex flex-col gap-5"
				>
					<div className="flex flex-col gap-2">
						<div className="flex justify-between gap-2">
							<span className="text-body-medium">Scheduled for</span>
							<span className="text-body-2-regular text-text-secondary">
								{SCHEDULE_TIME_ZONE}
							</span>
						</div>
						<div className="flex">
							<ScheduleDateTimePicker
								rowNumber={1}
								value={sendTime}
								creditExpiresAt={creditExpiresAt}
								otherSendTimes={NO_OTHER_SEND_TIMES}
								onChange={(value) => {
									setSendTime(value);
									if (edit.error) edit.reset();
								}}
							/>
						</div>
					</div>
					<Textarea
						label="Message"
						rows={5}
						autoResize
						maxRows={10}
						showCount
						value={message}
						onChange={(value) => {
							setMessage(value);
							if (edit.error) edit.reset();
						}}
					/>
				</form>
				{errorMessage && (
					<p
						role="alert"
						className="text-body-2-regular text-text-error-primary"
					>
						{errorMessage}
					</p>
				)}
			</DrawerBody>
			<DrawerFooter>
				<Button variant="secondary" onClick={onClose} disabled={edit.isPending}>
					Cancel
				</Button>
				<Button type="submit" form={formId} disabled={!canSave}>
					{edit.isPending ? (
						<span className="inline-flex items-center gap-2">
							<SpinnerGlyph size="sm" className="text-current" />
							Saving…
						</span>
					) : (
						"Save changes"
					)}
				</Button>
			</DrawerFooter>
		</>
	);
}
