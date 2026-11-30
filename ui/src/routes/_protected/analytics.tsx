import { createFileRoute } from "@tanstack/react-router";
import { AnalyticsPage } from "@/modules/analytics/AnalyticsPage";
import { readAnalyticsPeriod } from "@/modules/analytics/analytics";

export const Route = createFileRoute("/_protected/analytics")({
	validateSearch: (search: Record<string, unknown>) => ({
		period: readAnalyticsPeriod(search.period),
	}),
	component: AnalyticsPage,
});
