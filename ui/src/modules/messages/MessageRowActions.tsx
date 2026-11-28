import {
	RiCalendarScheduleLine,
	RiDeleteBinLine,
	RiEditLine,
} from "@remixicon/react";
import { RowActionButton } from "./InlineDeleteAction";
import { canRescheduleMessage, type MessageStatus } from "./message-job-list";

/** Shows the actions available for a job and the disabled write controls. */
export function MessageRowActions({
	recipient,
	status,
	onReschedule,
}: {
	recipient: string;
	status: MessageStatus;
	onReschedule: () => void;
}) {
	return (
		<div className="flex items-center justify-end gap-1">
			{status === "queued" && (
				<RowActionButton
					icon={RiEditLine}
					label="Edit"
					aria-label={`Edit SMS for ${recipient}`}
					aria-haspopup="dialog"
					disabled
				/>
			)}
			{canRescheduleMessage(status) && (
				<RowActionButton
					icon={RiCalendarScheduleLine}
					label="Reschedule"
					aria-label={`Reschedule SMS for ${recipient}`}
					onPress={onReschedule}
				/>
			)}
			<RowActionButton
				icon={RiDeleteBinLine}
				label="Delete"
				aria-label={`Delete SMS for ${recipient}`}
				disabled
			/>
		</div>
	);
}
