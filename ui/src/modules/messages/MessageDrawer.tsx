import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import {
	Drawer,
	DrawerBody,
	DrawerFooter,
	DrawerHeader,
} from "@/components/base/drawer/drawer";
import { toast } from "@/components/base/toast/toast";
import { MessageEditForm } from "./MessageEditForm";
import { type MessageJob, messageStatusChips } from "./message-job-list";
import { SCHEDULE_TIME_ZONE } from "./schedule-time-zone";

const scheduledTimeFormat = new Intl.DateTimeFormat("en", {
	dateStyle: "medium",
	timeStyle: "short",
	timeZone: SCHEDULE_TIME_ZONE,
	hour12: true,
});

/** Opens the details or edit view for a scheduled SMS. */
export function MessageDrawer({
	job,
	mode,
	sessionId,
	isOpen,
	onClose,
}: {
	job: MessageJob;
	mode: "details" | "edit";
	sessionId: string;
	isOpen: boolean;
	onClose: () => void;
}) {
	return (
		<Drawer
			placement="end"
			isOpen={isOpen}
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			{mode === "edit" ? (
				<MessageEditForm job={job} sessionId={sessionId} onClose={onClose} />
			) : (
				<MessageDetails job={job} />
			)}
		</Drawer>
	);
}

function MessageDetails({ job }: { job: MessageJob }) {
	const status = messageStatusChips[job.status];
	return (
		<>
			<DrawerHeader title="SMS details" />
			<DrawerBody className="flex flex-col gap-5">
				<dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-3">
					<dt>Recipient</dt>
					<dd className="flex flex-col text-text-primary">
						{job.recipient.name && <bdi>{job.recipient.name}</bdi>}
						<bdi dir="ltr">{job.recipient.phone}</bdi>
					</dd>
					<dt>Status</dt>
					<dd>
						<Chip color={status.color}>{status.label}</Chip>
					</dd>
					<dt>Scheduled for</dt>
					<dd className="text-text-primary">
						<time dateTime={job.scheduledAt}>
							{scheduledTimeFormat.format(new Date(job.scheduledAt))}
						</time>
						<div className="text-body-2-regular text-text-secondary">
							{SCHEDULE_TIME_ZONE}
						</div>
					</dd>
				</dl>
				<div className="flex flex-col gap-2 text-text-primary">
					<h3 className="text-body-semibold">Message</h3>
					<p
						dir="auto"
						className="rounded-xl bg-background-secondary-default p-3 wrap-anywhere whitespace-pre-wrap"
					>
						{job.message}
					</p>
				</div>
			</DrawerBody>
			<DrawerFooter>
				<Button
					variant="secondary"
					onClick={() => void copyMessage(job.message)}
				>
					Copy message
				</Button>
			</DrawerFooter>
		</>
	);
}

async function copyMessage(message: string) {
	try {
		await navigator.clipboard.writeText(message);
		toast.success("Message copied.");
	} catch {
		toast.error("Couldn't copy the message.");
	}
}
