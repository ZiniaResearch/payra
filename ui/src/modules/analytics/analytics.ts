/** Date filters for Analytics send history. */
export const ANALYTICS_PERIODS = [
	{ id: "today", label: "Today" },
	{ id: "week", label: "7 days" },
	{ id: "month", label: "30 days" },
] as const;

/** A supported Analytics date filter. */
export type AnalyticsPeriod = (typeof ANALYTICS_PERIODS)[number]["id"];

/** Reads a date filter from the URL and defaults to the last seven days. */
export function readAnalyticsPeriod(value: unknown): AnalyticsPeriod {
	return ANALYTICS_PERIODS.find(({ id }) => id === value)?.id ?? "week";
}

type ActivityDay = {
	readonly date: string;
	readonly sent: number;
	readonly issues: number;
};

type UpcomingDay = {
	readonly date: string;
	readonly queued: number;
};

type DayRange<Day> = readonly [Day, ...Day[]];

/** Account-scoped daily totals returned by the Analytics API. */
export type AnalyticsData = {
	readonly activity: DayRange<ActivityDay>;
	readonly upcoming: DayRange<UpcomingDay>;
};

/** Parses the analytics API response into the two dated series. */
export function parseAnalyticsData(value: unknown): AnalyticsData | undefined {
	if (
		isRecord(value) &&
		isOrderedDayRange(value.activity, isActivityDay) &&
		isOrderedDayRange(value.upcoming, isUpcomingDay)
	) {
		return { activity: value.activity, upcoming: value.upcoming };
	}
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

function isOrderedDayRange<Day extends { readonly date: string }>(
	value: unknown,
	isDay: (value: unknown) => value is Day,
): value is DayRange<Day> {
	if (!Array.isArray(value) || value.length === 0) return false;

	let previousDate = "";
	for (const day of value) {
		if (!isDay(day) || day.date <= previousDate) return false;
		previousDate = day.date;
	}
	return true;
}

function isActivityDay(value: unknown): value is ActivityDay {
	return (
		isRecord(value) &&
		isDate(value.date) &&
		isCount(value.sent) &&
		isCount(value.issues)
	);
}

function isUpcomingDay(value: unknown): value is UpcomingDay {
	return isRecord(value) && isDate(value.date) && isCount(value.queued);
}

function isCount(value: unknown): value is number {
	return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isDate(value: unknown): value is string {
	if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
		return false;
	}

	const date = new Date(value);
	return (
		Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
	);
}
