import {
	RiGithubLine,
	RiInstagramLine,
	RiLoginCircleLine,
	RiSendPlaneFill,
	RiTwitterXLine,
} from "@remixicon/react";
import { useNavigate } from "@tanstack/react-router";
import type { MouseEvent } from "react";
import { ThemeToggle } from "@/components/application/theme/theme-toggle";
import { Chip } from "@/components/base/badges/chip";
import { ButtonLink } from "@/components/base/buttons/button";
import { Divider } from "@/components/base/divider/divider";
import { DirectionProvider } from "@/components/foundations/direction/direction";
import { HowItWorksBento } from "./HowItWorksBento";
import { SchedulePreview } from "./SchedulePreview";
import "./landing.css";

const navLinkClass =
	"inline-flex w-fit items-center gap-1.5 rounded-sm text-body-medium text-text-secondary no-underline transition-colors duration-150 hover:text-text-primary hover:no-underline outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring";

/** Public introduction to Payra and a sample of the scheduler. */
export function LandingPage() {
	const navigate = useNavigate();

	function handleRouteClick(to: "/" | "/login") {
		return (event: MouseEvent<HTMLAnchorElement>) => {
			if (
				event.button !== 0 ||
				event.metaKey ||
				event.ctrlKey ||
				event.shiftKey ||
				event.altKey
			) {
				return;
			}
			event.preventDefault();
			void navigate({ to });
		};
	}

	return (
		<DirectionProvider locale="en">
			<div className="relative isolate min-h-svh bg-background-full text-text-primary">
				<div
					aria-hidden
					className="landing-atmosphere pointer-events-none absolute inset-x-0 top-0 -z-10 h-144 sm:h-160"
				/>
				<header className="mx-auto max-w-7xl px-5 pt-4 sm:px-8 sm:pt-5 xl:px-0">
					<div className="flex min-h-14 items-center gap-3 sm:gap-8">
						<a
							href="/"
							onClick={handleRouteClick("/")}
							className="flex shrink-0 items-center gap-2 rounded-lg text-headline-semibold outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
						>
							<span className="grid size-8 place-items-center rounded-lg bg-linear-to-b from-accent-500 to-accent-700 text-text-white shadow-card">
								<RiSendPlaneFill aria-hidden className="size-4.5" />
							</span>
							Payra
						</a>
						<nav
							aria-label="Main navigation"
							className="hidden items-center gap-6 sm:flex"
						>
							<a href="#preview" className={navLinkClass}>
								Product
							</a>
							<a href="#how-it-works" className={navLinkClass}>
								How it works
							</a>
						</nav>
						<div className="ms-auto flex shrink-0 items-center gap-2">
							<ButtonLink
								href="/login"
								onClick={handleRouteClick("/login")}
								size="small"
								variant="secondary"
								leadingIcon={RiLoginCircleLine}
								className="landing-glass landing-nav-control relative h-8 border-transparent px-2.5 sm:h-9"
							>
								Sign in
								<span aria-hidden className="landing-glass-stroke" />
							</ButtonLink>
							<div className="landing-glass landing-nav-control relative rounded-full">
								<ThemeToggle appearance="glass-segmented" />
								<span aria-hidden className="landing-glass-stroke" />
							</div>
						</div>
					</div>
				</header>

				<main className="mx-auto max-w-6xl px-5 sm:px-8">
					<section
						className="mx-auto flex max-w-3xl flex-col items-center gap-5 pt-14 pb-12 text-center sm:gap-6 sm:pt-18 sm:pb-16 lg:pt-20"
						aria-labelledby="landing-title"
					>
						<Chip
							color="orange"
							className="rounded-full border border-orange-400/60 bg-orange-500 bg-linear-to-b from-orange-500 to-orange-600 px-3 py-1 text-text-white shadow-card"
						>
							Private beta
						</Chip>
						<h1
							id="landing-title"
							className="text-display-4-semibold tracking-tight sm:text-display-2-semibold md:text-display-1-semibold lg:text-large-title-semibold"
						>
							Write now.
							<br />
							<span className="text-status-blue-text">Send right on time.</span>
						</h1>
						<p className="max-w-lg text-pretty text-headline-regular text-text-primary/75">
							Schedule birthday wishes, reminders, and check-ins to send at the
							right moment. Made for personal SMS in Bangladesh.
						</p>
						<div className="flex flex-wrap items-center justify-center gap-2.5">
							<ButtonLink href="/login" onClick={handleRouteClick("/login")}>
								Get Started
							</ButtonLink>
						</div>
					</section>

					<SchedulePreview />

					<HowItWorksBento />
				</main>

				<footer className="mt-14 border-t border-separator-border bg-background-secondary-default/40 sm:mt-20">
					<div className="mx-auto flex max-w-6xl flex-col gap-8 px-5 py-10 sm:px-8 sm:py-12">
						<div className="flex flex-col justify-between gap-8 sm:flex-row sm:items-start">
							<div className="flex max-w-sm flex-col gap-3">
								<a
									href="/"
									onClick={handleRouteClick("/")}
									className="flex w-fit items-center gap-2 rounded-lg text-headline-semibold outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
								>
									<span className="grid size-7 place-items-center rounded-lg bg-linear-to-b from-accent-500 to-accent-700 text-text-white shadow-card">
										<RiSendPlaneFill aria-hidden className="size-4" />
									</span>
									Payra
								</a>
								<p className="text-body-2-regular text-text-secondary">
									Schedule birthday wishes, reminders, and check-ins for
									personal SMS in Bangladesh.
								</p>
							</div>

							<div className="flex flex-wrap gap-12 sm:gap-16">
								<nav
									aria-label="Footer navigation"
									className="flex flex-col gap-2.5"
								>
									<span className="text-caption-1-semibold text-text-primary">
										Explore
									</span>
									<a href="#preview" className={navLinkClass}>
										Product
									</a>
									<a href="#how-it-works" className={navLinkClass}>
										How it works
									</a>
									<a
										href="/login"
										onClick={handleRouteClick("/login")}
										className={navLinkClass}
									>
										Sign in
									</a>
								</nav>

								<nav
									aria-label="Social links"
									className="flex flex-col gap-2.5"
								>
									<span className="text-caption-1-semibold text-text-primary">
										Socials
									</span>
									<a
										href="https://x.com"
										target="_blank"
										rel="noreferrer"
										className={navLinkClass}
									>
										<RiTwitterXLine aria-hidden className="size-4 shrink-0" />
										Twitter
									</a>
									<a
										href="https://github.com"
										target="_blank"
										rel="noreferrer"
										className={navLinkClass}
									>
										<RiGithubLine aria-hidden className="size-4 shrink-0" />
										GitHub
									</a>
									<a
										href="https://instagram.com"
										target="_blank"
										rel="noreferrer"
										className={navLinkClass}
									>
										<RiInstagramLine aria-hidden className="size-4 shrink-0" />
										Instagram
									</a>
								</nav>
							</div>
						</div>

						<Divider />

						<div className="flex flex-wrap items-center justify-between gap-3 text-caption-1-regular text-text-secondary">
							<span>© {new Date().getFullYear()} Payra · Bangladesh</span>
							<span>Bangladesh Standard Time (Asia/Dhaka)</span>
						</div>
					</div>
				</footer>
			</div>
		</DirectionProvider>
	);
}
