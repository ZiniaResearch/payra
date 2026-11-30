import type { ComponentType, ReactNode } from "react";
import { CHIP_COLORS, type ChipColor } from "@/components/base/badges/chip";
import { cx } from "@/utils/cx";

/** BoardUI's plain stat card adapted to a compact row inside a summary list. */
export function StatCard({
	icon: Icon,
	iconColor,
	label,
	children,
}: {
	icon: ComponentType<{
		className?: string;
		"aria-hidden"?: boolean | "true" | "false";
	}>;
	iconColor?: ChipColor;
	label: string;
	children: ReactNode;
}) {
	return (
		<div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-2xl bg-background-secondary-default p-3">
			<dt className="flex items-center gap-2 text-body-medium text-text-secondary">
				<span
					className={cx(
						"flex shrink-0 items-center rounded-md p-1.5",
						iconColor
							? CHIP_COLORS[iconColor]
							: "bg-stat-card-icon-background text-foreground-icon-primary",
					)}
				>
					<Icon className="size-5" aria-hidden />
				</span>
				{label}
			</dt>
			<dd className="ms-auto text-title-1-medium tabular-nums">{children}</dd>
		</div>
	);
}
