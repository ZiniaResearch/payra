import { Focusable } from "react-aria-components";
import { Tooltip, TooltipTrigger } from "@/components/base/tooltip/tooltip";
import { SCHEDULE_TIME_ZONE } from "@/modules/messages/schedule-time-zone";
import { cx } from "@/utils/cx";
import type { AnalyticsData } from "./analytics";

const barColors = {
	sent: "bg-chart-6",
	issues: "bg-chart-8",
	queued: "bg-chart-9",
};

type ChartBar = {
	readonly tone: keyof typeof barColors;
	readonly label: string;
	readonly count: number;
};

type ChartDay = {
	readonly date: string;
	readonly bars: readonly ChartBar[];
};

const chartDateFormat = new Intl.DateTimeFormat("en-US", {
	month: "short",
	day: "numeric",
	timeZone: "UTC",
});

function formatDateRange(
	days: AnalyticsData["activity"] | AnalyticsData["upcoming"],
) {
	const first = days[0].date;
	return chartDateFormat.formatRange(
		new Date(first),
		new Date(days.at(-1)?.date ?? first),
	);
}

/** Plots daily send outcomes for the selected Analytics period. */
export function DailyActivity({ activity }: Pick<AnalyticsData, "activity">) {
	const days = activity.map(
		({ date, sent, issues }): ChartDay => ({
			date,
			bars: [
				{ tone: "sent", label: "sent", count: sent },
				{ tone: "issues", label: "with issues", count: issues },
			],
		}),
	);

	return (
		<section
			aria-labelledby="analytics-daily-title"
			className={cx(panelStyle, "gap-4 p-4")}
		>
			<header className={panelHeaderStyle}>
				<h2 id="analytics-daily-title" className="text-headline-medium">
					Daily activity
				</h2>
				<div className="flex flex-wrap gap-x-3 gap-y-1 text-caption-1-regular text-text-secondary">
					<span className="flex items-center gap-1.5">
						<span
							aria-hidden
							className={cx("size-2 rounded-sm", barColors.sent)}
						/>
						Sent
					</span>
					<span className="flex items-center gap-1.5">
						<span
							aria-hidden
							className={cx("size-2 rounded-sm", barColors.issues)}
						/>
						Issues
					</span>
				</div>
			</header>
			<SmsBars
				days={days}
				dateRange={formatDateRange(activity)}
				label="SMS by scheduled date"
				plotClassName="h-44 sm:h-56"
			/>
		</section>
	);
}

/** Plots queued jobs over the next seven calendar days. */
export function UpcomingActivity({
	upcoming,
}: Pick<AnalyticsData, "upcoming">) {
	const days = upcoming.map(
		({ date, queued }): ChartDay => ({
			date,
			bars: [{ tone: "queued", label: "queued", count: queued }],
		}),
	);

	return (
		<section
			aria-labelledby="analytics-upcoming-title"
			className={cx(panelStyle, "gap-2 p-3")}
		>
			<header className={panelHeaderStyle}>
				<h2 id="analytics-upcoming-title" className="text-headline-medium">
					Upcoming
				</h2>
				<span className="text-body-medium tabular-nums">
					{upcoming.reduce((total, day) => total + day.queued, 0)} SMS
				</span>
			</header>
			<SmsBars
				days={days}
				dateRange={formatDateRange(upcoming)}
				label="Upcoming SMS by day"
				plotClassName="h-32"
			/>
		</section>
	);
}

const panelStyle =
	"flex min-w-0 flex-col rounded-3xl border border-border-button-default bg-background-full";
const panelHeaderStyle = "flex flex-wrap items-baseline justify-between gap-2";

function SmsBars({
	days,
	dateRange,
	label,
	plotClassName,
}: {
	days: readonly ChartDay[];
	dateRange: string;
	label: string;
	plotClassName: string;
}) {
	let maxCount = 1;
	for (const { bars } of days) {
		for (const { count } of bars) maxCount = Math.max(maxCount, count);
	}
	const showDayNumbers = days.length <= 7;

	return (
		<figure className="flex flex-col gap-2">
			<ul aria-label={label} className="flex gap-0.5 sm:gap-1">
				{days.map(({ date, bars }) => {
					const day = new Date(date);
					const description = `${chartDateFormat.format(day)} · ${bars.map(({ count, label }) => `${count} ${label}`).join(" · ")}`;
					return (
						<li key={date} className="min-w-0 flex-1">
							<TooltipTrigger>
								<Focusable>
									<span
										role="img"
										aria-label={description}
										className={cx(
											"flex items-end justify-center gap-px rounded-t-sm border-b border-separator-border focus-visible:ring-2 focus-visible:ring-border-focus-ring",
											plotClassName,
										)}
									>
										{bars.map(({ tone, count }) => (
											<span
												key={tone}
												aria-hidden
												className={cx(
													"w-2/5 max-w-12 rounded-t-sm",
													barColors[tone],
												)}
												style={{ height: `${(count / maxCount) * 100}%` }}
											/>
										))}
									</span>
								</Focusable>
								<Tooltip>{description}</Tooltip>
							</TooltipTrigger>
							{showDayNumbers && (
								<span
									aria-hidden
									className="block pt-1 text-center text-caption-1-regular text-text-secondary tabular-nums"
								>
									{day.getUTCDate()}
								</span>
							)}
						</li>
					);
				})}
			</ul>
			<figcaption className="flex flex-wrap justify-between gap-x-2 text-caption-1-regular text-text-secondary">
				<span>{dateRange}</span>
				<span>{SCHEDULE_TIME_ZONE}</span>
			</figcaption>
		</figure>
	);
}
