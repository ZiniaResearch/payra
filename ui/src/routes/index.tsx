import { createFileRoute } from "@tanstack/react-router";
import {
	redirectIfSignedInBeforeLoad,
	useRedirectIfSignedIn,
} from "@/modules/auth/use-redirect-if-signed-in";
import { LandingPage } from "@/modules/landing/LandingPage";

export const Route = createFileRoute("/")({
	beforeLoad: redirectIfSignedInBeforeLoad,
	head: () => ({
		meta: [
			{ title: "Payra · Schedule SMS" },
			{
				name: "description",
				content:
					"Schedule personal SMS in Bangladesh and track when each message is sent.",
			},
		],
	}),
	component: App,
});

function App() {
	const { checkedSignedOut } = Route.useRouteContext();
	const canShowPage = useRedirectIfSignedIn(checkedSignedOut);
	if (!canShowPage) return null;

	return <LandingPage />;
}
