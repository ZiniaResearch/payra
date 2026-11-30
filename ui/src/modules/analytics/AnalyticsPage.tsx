import { RiCheckboxCircleLine, RiErrorWarningLine } from "@remixicon/react";
import { useQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { StatCard } from "@/components/application/dashboard/stat-card";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { Divider } from "@/components/base/divider/divider";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { PillTab, PillTabList } from "@/components/base/tabs/pill-tab";
import { ANALYTICS_PERIODS, type AnalyticsPeriod } from "./analytics";
import { analyticsQueryOptions } from "./queries";
import { DailyActivity, UpcomingActivity } from "./SmsActivityCharts";

const analyticsRoute = getRouteApi("/_protected/analytics");

/** Shows account-scoped SMS outcomes, daily activity, and the upcoming queue. */
export function AnalyticsPage() {
	const { sessionId } = analyticsRoute.useRouteContext();
	const { period } = analyticsRoute.useSearch();
	const navigate = analyticsRoute.useNavigate();

	return (
		<section
			aria-labelledby="analytics-title"
			className="flex min-h-full flex-col gap-5 pt-14 pe-4 pb-6 ps-6 sm:pe-6 sm:ps-10"
		>
			<header className="mx-auto flex w-full max-w-7xl flex-col gap-3">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<h1 id="analytics-title" className="text-title-2-medium">
						Analytics
					</h1>
					<PillTabList
						aria-label="Analytics date range"
						className="max-w-full flex-wrap rounded-xl bg-background-secondary-default p-1"
					>
						{ANALYTICS_PERIODS.map(({ id, label }) => (
							<PillTab
								key={id}
								variant="gray"
								isSelected={period === id}
								onSelect={() => {
									if (period !== id) {
										void navigate({
											search: { period: id },
											resetScroll: false,
										});
									}
								}}
							>
								{label}
							</PillTab>
						))}
					</PillTabList>
				</div>
				<Divider />
			</header>

			{sessionId && (
				<AnalyticsContent
					key={sessionId}
					sessionId={sessionId}
					period={period}
				/>
			)}
		</section>
	);
}

const contentStyle = "@container mx-auto flex w-full max-w-7xl flex-col gap-3";

function AnalyticsContent({
	sessionId,
	period,
}: {
	sessionId: string;
	period: AnalyticsPeriod;
}) {
	const { data, isError, isFetching, isPlaceholderData, refetch } = useQuery(
		analyticsQueryOptions(sessionId, period),
	);

	if (isError && !data) {
		return (
			<div className={contentStyle}>
				<div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border-button-default p-4">
					<p role="alert" className="text-body-regular text-text-secondary">
						Couldn’t load analytics.
					</p>
					<Button
						variant="secondary"
						onClick={() => void refetch()}
						disabled={isFetching}
					>
						Retry
					</Button>
				</div>
			</div>
		);
	}

	const activity = isPlaceholderData ? undefined : data?.activity;
	const totals = activity?.reduce(
		(total, day) => ({
			sent: total.sent + day.sent,
			issues: total.issues + day.issues,
		}),
		{ sent: 0, issues: 0 },
	);

	return (
		<div aria-busy={!activity} className={contentStyle}>
			<div className="grid gap-3 @lg:grid-cols-[18rem_minmax(0,1fr)]">
				{totals ? (
					<SendResults {...totals} />
				) : (
					<Skeleton className="min-h-56 rounded-3xl" />
				)}
				{data ? (
					<UpcomingActivity upcoming={data.upcoming} />
				) : (
					<Skeleton className="min-h-56 rounded-3xl" />
				)}
			</div>
			{activity ? (
				<DailyActivity activity={activity} />
			) : (
				<Skeleton className="h-64 rounded-3xl sm:h-80" />
			)}
		</div>
	);
}

function SendResults({ sent, issues }: { sent: number; issues: number }) {
	return (
		<section
			aria-labelledby="analytics-results-title"
			className="flex min-w-0 flex-col gap-2 rounded-3xl border border-border-button-default bg-background-full p-3"
		>
			<h2 id="analytics-results-title" className="text-headline-medium">
				Send results
			</h2>
			<dl aria-live="polite" className="grid grow auto-rows-fr gap-2">
				<StatCard label="Sent" icon={RiCheckboxCircleLine}>
					{sent}
				</StatCard>
				<StatCard
					label="Send issues"
					icon={RiErrorWarningLine}
					iconColor={issues > 0 ? "yellow" : undefined}
				>
					{issues > 0 ? (
						issues
					) : (
						<Chip color={sent > 0 ? "lime" : "neutral"}>
							{sent > 0 ? "No issues" : "No results yet"}
						</Chip>
					)}
				</StatCard>
			</dl>
		</section>
	);
}
