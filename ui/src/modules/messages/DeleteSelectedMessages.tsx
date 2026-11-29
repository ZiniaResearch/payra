import { RiDeleteBinLine } from "@remixicon/react";
import { useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { AlertDialog } from "@/components/base/modal/modal";
import { toast } from "@/components/base/toast/toast";
import { useDeleteMessageJobs } from "./mutations";

/** Confirms one batch of deletions for the selected Messages rows. */
export function DeleteSelectedMessages({
	sessionId,
	jobIds,
	onComplete,
}: {
	sessionId: string;
	jobIds: readonly string[];
	onComplete: () => void;
}) {
	const [confirmation, setConfirmation] = useState<readonly string[]>([]);
	const deletion = useDeleteMessageJobs(sessionId);
	const count = confirmation.length;
	const label = count === 1 ? "message" : "messages";
	const confirmLabel = `Delete ${count} ${label}`;

	async function confirmDelete() {
		const { deleted, sending, unconfirmed } =
			await deletion.mutateAsync(confirmation);
		if (deleted === count) {
			toast.success(`${count} ${label} deleted.`);
		} else {
			const summary = [`${deleted} of ${count} ${label} deleted.`];
			if (sending > 0) summary.push(`Still sending: ${sending}.`);
			if (unconfirmed > 0) summary.push(`Couldn’t confirm: ${unconfirmed}.`);
			toast.error(summary.join(" "));
		}
		onComplete();
	}

	return (
		<>
			{jobIds.length > 0 && (
				<Button
					variant="danger"
					size="small"
					leadingIcon={RiDeleteBinLine}
					aria-haspopup="dialog"
					onClick={() => setConfirmation(jobIds)}
				>
					Delete {jobIds.length} selected
				</Button>
			)}
			<AlertDialog
				isOpen={count > 0}
				onOpenChange={(open) => {
					if (!open) setConfirmation([]);
				}}
				title={`${confirmLabel}?`}
				description="This permanently deletes the selected messages from your history."
				confirmLabel={confirmLabel}
				pendingLabel="Deleting…"
				onConfirm={confirmDelete}
			/>
		</>
	);
}
