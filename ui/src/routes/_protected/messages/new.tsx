import { createFileRoute } from "@tanstack/react-router";
import { ScheduleMessagePage } from "@/modules/messages/ScheduleMessagePage";

declare module "@tanstack/history" {
	interface HistoryState {
		rescheduleJobId?: string;
	}
}

export const Route = createFileRoute("/_protected/messages/new")({
	component: ScheduleMessagePage,
});
