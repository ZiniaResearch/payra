import type { ReactNode } from "react";
import { SearchField } from "@/components/base/search-field/search-field";
import { Select, SelectItem } from "@/components/base/select/select";
import {
	isMessageStatus,
	type MessageJobFilters,
	messageStatusChips,
	mobilePrefixes,
} from "./message-job-list";

/** Displays the result count and controls for narrowing the Messages list. */
export function MessagesToolbar({
	filters,
	total,
	children,
	onChange,
}: {
	filters: MessageJobFilters;
	total?: number;
	children?: ReactNode;
	onChange: (filters: MessageJobFilters) => void;
}) {
	return (
		<div className="flex flex-wrap items-center justify-between gap-3 p-3">
			<div className="flex flex-wrap items-center gap-3">
				<div className="flex flex-col text-body-medium">
					<span className="text-text-tertiary">Total results</span>
					<span aria-live="polite">
						{total === undefined
							? "—"
							: `${total} ${total === 1 ? "message" : "messages"}`}
					</span>
				</div>
				{children}
			</div>
			<div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
				<Select
					aria-label="Filter by status"
					value={filters.status ?? "all"}
					onChange={(key) =>
						onChange({
							...filters,
							status: isMessageStatus(key) ? key : undefined,
						})
					}
				>
					<SelectItem id="all">All statuses</SelectItem>
					{Object.entries(messageStatusChips).map(([id, { label }]) => (
						<SelectItem key={id} id={id}>
							{label}
						</SelectItem>
					))}
				</Select>
				<Select
					aria-label="Filter by phone prefix"
					value={filters.prefix ?? "all"}
					onChange={(key) =>
						onChange({
							...filters,
							prefix: mobilePrefixes.find((prefix) => prefix === key),
						})
					}
				>
					<SelectItem id="all">All prefixes</SelectItem>
					{mobilePrefixes.map((prefix) => (
						<SelectItem key={prefix} id={prefix}>
							{prefix}…
						</SelectItem>
					))}
				</Select>
				<SearchField
					aria-label="Search messages"
					placeholder="Search"
					maxLength={1_000}
					className="min-w-36 sm:w-48"
					fieldClassName="bg-background-secondary-default"
					value={filters.search}
					onChange={(search) => onChange({ ...filters, search })}
				/>
			</div>
		</div>
	);
}
