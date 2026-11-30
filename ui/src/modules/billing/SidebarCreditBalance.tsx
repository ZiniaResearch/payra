import { RiCoinsFill } from "@remixicon/react";
import { useQuery } from "@tanstack/react-query";
import { creditBalanceQueryOptions } from "./queries";

const creditNumber = new Intl.NumberFormat("en-US");
const expiryDate = new Intl.DateTimeFormat("en-US", {
	dateStyle: "medium",
	timeZone: "Asia/Dhaka",
});

/** Shows the current SMS credit balance above the sidebar theme control. */
export function SidebarCreditBalance({ sessionId }: { sessionId: string }) {
	const { data, isError } = useQuery(creditBalanceQueryOptions(sessionId));
	const label = data
		? `${creditNumber.format(data.availableCredits)} ${data.availableCredits === 1 ? "credit" : "credits"}`
		: "Credits";
	const expires = data?.expiresAt;
	const requestStatus = isError ? "Balance unavailable" : "Loading…";
	const detail = expires
		? `Expires ${expiryDate.format(new Date(expires))}`
		: data
			? "No active balance"
			: requestStatus;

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
				{expires ? <time dateTime={expires}>{detail}</time> : detail}
			</p>
		</div>
	);
}
