import { cx } from "@/utils/cx";

/** Payra mark that swaps automatically between light and dark theme surfaces. */
export function PayraLogo({ className }: { className?: string }) {
	return (
		<>
			<img
				src="/payra-logo.svg"
				alt=""
				aria-hidden
				className={cx("shrink-0 dark:hidden", className)}
			/>
			<img
				src="/payra-logo-dark.svg"
				alt=""
				aria-hidden
				className={cx("hidden shrink-0 dark:block", className)}
			/>
		</>
	);
}
