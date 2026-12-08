import { useNavigate, useRouterState } from "@tanstack/react-router";
import { DashboardSidebar } from "@/components/application/dashboard/dashboard-sidebar";
import { DashboardUserMenu } from "@/components/application/dashboard/dashboard-user-menu";
import { AccountMenu } from "@/modules/auth/AccountMenu";
import { SidebarCreditBalance } from "@/modules/billing/SidebarCreditBalance";
import { PayraLogo } from "@/shared/components/PayraLogo";

import { sidebarNavigation } from "./sidebar-navigation";

/** Renders the navigation and account controls for a signed-in session. */
export function Sidebar({ sessionId }: { sessionId: string | undefined }) {
	const navigate = useNavigate();
	const pathname = useRouterState({
		select: (state) => state.location.pathname.replace(/\/$/, ""),
	});

	return (
		<DashboardSidebar
			className="sticky top-3 h-[calc(100dvh-24px)]"
			items={sidebarNavigation}
			selected={pathname}
			onNavigate={(href) => void navigate({ to: href })}
			renderUserMenu={(props) => (
				<DashboardUserMenu
					{...props}
					name="Payra"
					initials="P"
					avatar={<PayraLogo className="size-8 rounded-full shadow-xs" />}
				>
					<p className="p-3 text-body-regular text-text-secondary">
						Workspace management is not available yet.
					</p>
				</DashboardUserMenu>
			)}
			renderTeamMenu={(props) => <AccountMenu {...props} />}
			beforeThemeToggle={
				sessionId && <SidebarCreditBalance sessionId={sessionId} />
			}
		/>
	);
}
