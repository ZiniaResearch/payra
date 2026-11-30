import { RiArrowDownSFill, RiCalendarLine } from "@remixicon/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getRouteApi, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
	Button as AriaButton,
	type SortDescriptor,
	type SortDirection,
} from "react-aria-components";
import { Avatar } from "@/components/base/avatar/avatar";
import { CHIP_COLORS, Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { Checkbox } from "@/components/base/checkbox/checkbox";
import { Divider } from "@/components/base/divider/divider";
import { Pagination } from "@/components/base/pagination/pagination";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableColumn,
	TableHeader,
	TableRow,
} from "@/components/base/table/table";
import { cx } from "@/utils/cx";
import { DeleteSelectedMessages } from "./DeleteSelectedMessages";
import { MessageDrawer } from "./MessageDrawer";
import { MessagePreview } from "./MessagePreview";
import { MessageRowActions } from "./MessageRowActions";
import { MessagesToolbar } from "./MessagesToolbar";
import {
	canDeleteMessage,
	MESSAGE_JOBS_PER_PAGE,
	type MessageJob,
	type MessageJobFilters,
	type MessageJobsView,
	messageStatusChips,
} from "./message-job-list";
import { messageJobsQueryOptions, rescheduleDraftKey } from "./queries";
import { getRecipientAccent } from "./recipient-accent";
import { SCHEDULE_TIME_ZONE } from "./schedule-time-zone";
import { useSmsRequest } from "./sms-request";

const protectedRoute = getRouteApi("/_protected");
const SEARCH_DEBOUNCE_MS = 250;
const scheduledDateFormat = new Intl.DateTimeFormat("en-US", {
	dateStyle: "medium",
	timeZone: SCHEDULE_TIME_ZONE,
});
const scheduledClockFormat = new Intl.DateTimeFormat("en-US", {
	hour: "numeric",
	minute: "2-digit",
	hour12: true,
	timeZone: SCHEDULE_TIME_ZONE,
});

type DrawerState = {
	job: MessageJob;
	mode: "details" | "edit";
	isOpen: boolean;
};

const loadingRowIds = Array.from(
	{ length: MESSAGE_JOBS_PER_PAGE },
	(_, row) => `loading-${row}`,
);
const loadingRows = loadingRowIds.map((id) => (
	<TableRow key={id} id={id}>
		<TableCell>
			<div className="flex min-h-9.5 items-center gap-2">
				<Skeleton className="size-4 shrink-0" />
				<Skeleton shape="circle" className="size-8 shrink-0" />
				<div className="flex flex-col gap-1">
					<Skeleton shape="text" className="h-3 w-24" />
					<Skeleton shape="text" className="h-3 w-20" />
				</div>
			</div>
		</TableCell>
		<TableCell>
			<Skeleton shape="text" className="h-6 w-20" />
		</TableCell>
		<TableCell>
			<Skeleton className="h-9 w-44" />
		</TableCell>
		<TableCell>
			<Skeleton shape="text" className="h-4 w-full max-w-36" />
		</TableCell>
		<TableCell>
			<div className="flex justify-end gap-1">
				<Skeleton className="size-8" />
				<Skeleton className="size-8" />
			</div>
		</TableCell>
	</TableRow>
));

function ScheduledTime({ scheduledAt }: { scheduledAt: string }) {
	const instant = new Date(scheduledAt);
	return (
		<time
			dateTime={scheduledAt}
			title={SCHEDULE_TIME_ZONE}
			className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border-button-default bg-background-primary-default px-2.5 shadow-xs"
		>
			<RiCalendarLine
				aria-hidden
				className="size-5 shrink-0 text-foreground-icon-tertiary"
			/>
			<span>{scheduledDateFormat.format(instant)}</span>{" "}
			<span aria-hidden className="h-4 w-px shrink-0 bg-separator-border" />
			<span className="text-text-secondary">
				{scheduledClockFormat.format(instant)}
			</span>
		</time>
	);
}

function SortLabel({
	label,
	direction,
	sort,
}: {
	label: string;
	direction: SortDirection | undefined;
	sort: (direction: SortDirection) => void;
}) {
	return (
		<AriaButton
			aria-label={`Sort by ${label.toLowerCase()}`}
			className={cx(
				"inline-flex cursor-pointer items-center gap-1 rounded-sm outline-none hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring",
				direction && "text-text-primary",
			)}
			onPress={() =>
				sort(direction === "ascending" ? "descending" : "ascending")
			}
		>
			{label}
			<RiArrowDownSFill
				aria-hidden
				className={cx(
					"size-4 shrink-0",
					direction === "ascending" && "rotate-180",
				)}
			/>
		</AriaButton>
	);
}

/** Lists scheduled SMS jobs and their current status. */
export function MessagesPage() {
	const { sessionId } = protectedRoute.useRouteContext();
	const navigate = useNavigate();
	return sessionId ? (
		<MessagesList
			key={sessionId}
			sessionId={sessionId}
			onReschedule={(rescheduleJobId) =>
				void navigate({ to: "/messages/new", state: { rescheduleJobId } })
			}
		/>
	) : null;
}

/** Lists SMS jobs and their actions in the current workspace. */
export function MessagesList({
	sessionId,
	onReschedule,
	className,
	tableClassName,
}: {
	sessionId: string;
	onReschedule: (jobId: string) => void;
	className?: string;
	tableClassName?: string;
}) {
	const queryClient = useQueryClient();
	const request = useSmsRequest();
	const [view, setView] = useState<MessageJobsView>({
		page: 1,
		filters: { search: "" },
	});
	const [searchText, setSearchText] = useState("");
	const [drawer, setDrawer] = useState<DrawerState | null>(null);
	const [selection, setSelection] = useState<{
		view: MessageJobsView;
		ids: readonly string[];
	}>();
	const messages = useQuery(messageJobsQueryOptions(sessionId, view, request));
	const total = messages.data?.total;
	const totalPages =
		total === undefined
			? view.page
			: Math.max(1, Math.ceil(total / MESSAGE_JOBS_PER_PAGE));
	const outOfRange =
		!messages.isPlaceholderData &&
		total !== undefined &&
		view.page > totalPages;
	const loadingRowsOnly =
		messages.isPending || messages.isPlaceholderData || outOfRange;
	const jobs = loadingRowsOnly ? [] : (messages.data?.jobs ?? []);
	const selectableIds = jobs
		.filter(({ status }) => canDeleteMessage(status))
		.map(({ id }) => id);
	const selectedIds =
		selection?.view === view
			? selectableIds.filter((id) => selection.ids.includes(id))
			: [];
	const allSelected =
		selectableIds.length > 0 && selectedIds.length === selectableIds.length;
	const hasFilters =
		view.filters.search || view.filters.status || view.filters.prefix;
	const drawerJob = drawer
		? (messages.data?.jobs.find(({ id }) => id === drawer.job.id) ?? drawer.job)
		: undefined;

	useEffect(() => {
		const search = searchText.trim();
		if (search === view.filters.search) return;
		const timer = setTimeout(() => {
			setView((current) => ({
				...current,
				page: 1,
				filters: { ...current.filters, search },
			}));
		}, SEARCH_DEBOUNCE_MS);
		return () => clearTimeout(timer);
	}, [searchText, view.filters.search]);

	useEffect(() => {
		if (outOfRange) {
			setView((current) =>
				current === view ? { ...current, page: totalPages } : current,
			);
		}
	}, [outOfRange, totalPages, view]);

	function changeFilters(nextFilters: MessageJobFilters) {
		setSearchText(nextFilters.search);
		if (
			nextFilters.status !== view.filters.status ||
			nextFilters.prefix !== view.filters.prefix
		) {
			setView((current) => ({
				...current,
				page: 1,
				filters: { ...nextFilters, search: nextFilters.search.trim() },
			}));
		}
	}

	function changeSort({ column, direction }: SortDescriptor) {
		if (column !== "recipient" && column !== "scheduledAt") return;
		setView((current) => ({
			page: 1,
			filters: { ...current.filters, search: searchText.trim() },
			sort:
				current.sort?.column === column &&
				current.sort.direction === "descending"
					? undefined
					: { column, direction },
		}));
	}

	function changePage(nextPage: number) {
		if (nextPage === view.page && !outOfRange) return;
		const search = searchText.trim();
		setView((current) => ({
			...current,
			page: search === current.filters.search ? nextPage : 1,
			filters: { ...current.filters, search },
		}));
	}

	function reschedule(job: MessageJob) {
		queryClient.setQueryData(rescheduleDraftKey(sessionId, job.id), job);
		onReschedule(job.id);
	}

	function closeDrawer() {
		setDrawer((current) => current && { ...current, isOpen: false });
	}

	function selectJobs(ids: readonly string[]) {
		setSelection(ids.length ? { view, ids } : undefined);
	}

	function renderJob(job: MessageJob) {
		const { name, phone } = job.recipient;
		const accent = getRecipientAccent(phone.slice(-2));
		const status = messageStatusChips[job.status];
		return (
			<TableRow>
				<TableCell>
					<div className="flex min-h-9.5 items-center gap-2">
						<Checkbox
							slot={null}
							aria-label={`Select message for ${name ?? phone}`}
							className="shrink-0"
							isDisabled={!canDeleteMessage(job.status)}
							isSelected={selectedIds.includes(job.id)}
							onChange={(checked) =>
								selectJobs(
									checked
										? [...selectedIds, job.id]
										: selectedIds.filter((id) => id !== job.id),
								)
							}
						/>
						<Avatar
							size="md"
							initials={name?.charAt(0).toUpperCase() || "#"}
							className={CHIP_COLORS[accent.tone]}
							aria-hidden
						/>
						<div className="flex min-w-0 flex-col">
							{name && <bdi className="truncate">{name}</bdi>}
							<bdi
								dir="ltr"
								className={cx(
									"truncate",
									name && "text-body-2-regular text-text-secondary",
								)}
							>
								{phone}
							</bdi>
						</div>
					</div>
				</TableCell>
				<TableCell>
					<Chip color={status.color}>{status.label}</Chip>
				</TableCell>
				<TableCell>
					<ScheduledTime scheduledAt={job.scheduledAt} />
				</TableCell>
				<TableCell>
					<MessagePreview
						message={job.message}
						onOpen={() => setDrawer({ job, mode: "details", isOpen: true })}
					/>
				</TableCell>
				<TableCell>
					<MessageRowActions
						sessionId={sessionId}
						jobId={job.id}
						recipient={name ?? phone}
						status={job.status}
						onEdit={() => setDrawer({ job, mode: "edit", isOpen: true })}
						onReschedule={() => reschedule(job)}
					/>
				</TableCell>
			</TableRow>
		);
	}

	function renderEmptyState() {
		if (messages.isError) {
			return (
				<div className="flex flex-col items-center gap-2 py-8">
					<p role="alert" className="text-text-error-primary">
						Couldn’t load messages.
					</p>
					<Button
						variant="secondary"
						size="small"
						onClick={() => void messages.refetch()}
					>
						Try again
					</Button>
				</div>
			);
		}
		return (
			<p className="py-8 text-center text-text-secondary">
				{hasFilters
					? "No messages match your filters."
					: "No scheduled messages yet."}
			</p>
		);
	}

	return (
		<section
			aria-labelledby="messages-title"
			className={cx(
				"flex min-h-full flex-col gap-6 pt-14 pe-4 pb-4 ps-6 sm:pe-6 sm:pb-6 sm:ps-10",
				className,
			)}
		>
			<header className="mx-auto flex w-full max-w-7xl flex-col gap-3">
				<div className="flex items-center justify-between gap-3">
					<h1 id="messages-title" className="text-title-2-medium">
						Messages
					</h1>
				</div>
				<Divider />
			</header>
			<div className="mx-auto w-full max-w-7xl overflow-hidden rounded-3xl border border-border-table bg-background-full">
				<MessagesToolbar
					total={total}
					filters={{ ...view.filters, search: searchText }}
					onChange={changeFilters}
				>
					<DeleteSelectedMessages
						sessionId={sessionId}
						jobIds={selectedIds}
						onComplete={() => selectJobs([])}
					/>
				</MessagesToolbar>
				<Table
					aria-labelledby="messages-title"
					aria-busy={loadingRowsOnly}
					size="md"
					className={cx("min-w-4xl table-fixed", tableClassName)}
					sortDescriptor={view.sort}
					onSortChange={changeSort}
				>
					<TableHeader>
						<TableColumn
							id="recipient"
							textValue="Recipient"
							isRowHeader
							allowsSorting
							className="w-56"
						>
							{({ sortDirection, sort }) => (
								<div className="flex min-h-6 items-center gap-2">
									<Checkbox
										slot={null}
										aria-label="Select all messages on this page"
										isDisabled={selectableIds.length === 0}
										isSelected={allSelected}
										isIndeterminate={selectedIds.length > 0 && !allSelected}
										onChange={(checked) =>
											selectJobs(checked ? selectableIds : [])
										}
									/>
									<SortLabel
										label="Recipient"
										direction={sortDirection}
										sort={sort}
									/>
								</div>
							)}
						</TableColumn>
						<TableColumn className="w-40">Status</TableColumn>
						<TableColumn
							id="scheduledAt"
							textValue="Scheduled for"
							allowsSorting
							className="w-68 xl:w-80"
						>
							{({ sortDirection, sort }) => (
								<SortLabel
									label="Scheduled for"
									direction={sortDirection}
									sort={sort}
								/>
							)}
						</TableColumn>
						<TableColumn>Message</TableColumn>
						<TableColumn className="w-34">Actions</TableColumn>
					</TableHeader>
					{loadingRowsOnly ? (
						<TableBody>{loadingRows}</TableBody>
					) : (
						<TableBody
							items={jobs}
							dependencies={[view, selection, jobs]}
							renderEmptyState={renderEmptyState}
						>
							{renderJob}
						</TableBody>
					)}
				</Table>
				<div className="border-t border-separator-border p-3">
					<Pagination
						aria-label="Message pages"
						page={Math.min(view.page, totalPages)}
						totalPages={totalPages}
						showOnSinglePage
						onChange={changePage}
					/>
				</div>
			</div>
			{drawer && drawerJob && (
				<MessageDrawer
					key={`${drawerJob.id}:${drawer.mode}`}
					job={drawerJob}
					mode={drawer.mode}
					sessionId={sessionId}
					isOpen={drawer.isOpen}
					onClose={closeDrawer}
				/>
			)}
		</section>
	);
}
