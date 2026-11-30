import { RiCoinsFill } from "@remixicon/react";
import { useQuery } from "@tanstack/react-query";
import { formatCredits } from "./credit-format";
import { creditBalanceQueryOptions } from "./queries";

const expiryDate = new Intl.DateTimeFormat("en-US", {
	dateStyle: "medium",
	timeZone: "Asia/Dhaka",
});

/** Shows the current SMS credit balance above the sidebar theme control. */
export function SidebarCreditBalance({ sessionId }: { sessionId: string }) {
	const { data, isError } = useQuery({
		...creditBalanceQueryOptions(sessionId),
		refetchInterval: ({ state }) =>
			state.data?.reservedCredits ? 30_000 : false,
	});
	const label = data ? formatCredits(data.availableCredits) : "Credits";
	const expires = data?.expiresAt;
	const requestStatus = isError ? "Balance unavailable" : "Loading…";
	const detail = expires
		? `Expires ${expiryDate.format(new Date(expires))}`
		: data
			? "No active balance"
			: requestStatus;
	return (
		<SidebarCreditSummary label={label} detail={detail} expiresAt={expires} />
	);
}

/** Displays the sidebar credit balance without reading account data. */
export function SidebarCreditSummary({
	label,
	detail,
	expiresAt,
}: {
	label: string;
	detail: string;
	expiresAt?: string | null;
}) {
	return (
		<div
			title={`${label} · ${detail}`}
			className="mb-1 px-1 group-data-[collapsed]/sidebar-footer:px-0"
		>
			<div className="flex items-center gap-2 group-data-[collapsed]/sidebar-footer:justify-center">
				<RiCoinsFill aria-hidden className="size-5 shrink-0 text-credit-icon" />
				<p className="text-body-medium tabular-nums group-data-[collapsed]/sidebar-footer:sr-only">
					{label}
				</p>
			</div>
			<p className="text-caption-1-regular text-text-secondary group-data-[collapsed]/sidebar-footer:sr-only">
				{expiresAt ? <time dateTime={expiresAt}>{detail}</time> : detail}
			</p>
		</div>
	);
}
