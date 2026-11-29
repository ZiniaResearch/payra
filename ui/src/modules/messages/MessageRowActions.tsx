import { RiCalendarScheduleLine, RiEditLine } from "@remixicon/react";
import { useState } from "react";
import { toast } from "@/components/base/toast/toast";
import { InlineDeleteAction, RowActionButton } from "./InlineDeleteAction";
import {
	canDeleteMessage,
	canRescheduleMessage,
	type MessageStatus,
} from "./message-job-list";
import { messageJobDeleteError, useDeleteMessageJob } from "./mutations";

/** Shows job actions and confirms permanent deletion inline. */
export function MessageRowActions({
	sessionId,
	jobId,
	recipient,
	status,
	onEdit,
	onReschedule,
}: {
	sessionId: string;
	jobId: string;
	recipient: string;
	status: MessageStatus;
	onEdit: () => void;
	onReschedule: () => void;
}) {
	const [confirmationStatus, setConfirmationStatus] = useState<MessageStatus>();
	const deletion = useDeleteMessageJob(sessionId);
	const canDelete = canDeleteMessage(status);
	const deletePhase = deletion.isPending
		? "deleting"
		: confirmationStatus === status
			? "confirm"
			: undefined;

	async function confirmDelete() {
		if (deletePhase !== "confirm") return;
		setConfirmationStatus(undefined);
		try {
			await deletion.mutateAsync(jobId);
			toast.success("Message deleted.");
		} catch (error) {
			toast.error(messageJobDeleteError(error));
		}
	}

	return (
		<div className="flex items-center justify-end gap-1">
			{status === "queued" && (
				<RowActionButton
					icon={RiEditLine}
					label="Edit"
					aria-label={`Edit SMS for ${recipient}`}
					aria-haspopup="dialog"
					disabled={deletion.isPending}
					onPress={onEdit}
				/>
			)}
			{canRescheduleMessage(status) && (
				<RowActionButton
					icon={RiCalendarScheduleLine}
					label="Reschedule"
					aria-label={`Reschedule SMS for ${recipient}`}
					disabled={deletion.isPending}
					onPress={onReschedule}
				/>
			)}
			<InlineDeleteAction
				subject={`SMS for ${recipient}`}
				phase={deletePhase}
				onRequest={canDelete ? () => setConfirmationStatus(status) : undefined}
				onCancel={() => setConfirmationStatus(undefined)}
				onConfirm={() => void confirmDelete()}
			/>
		</div>
	);
}
