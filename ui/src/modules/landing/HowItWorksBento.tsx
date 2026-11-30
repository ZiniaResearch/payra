import {
	RiAddLine,
	RiCalendarLine,
	RiCalendarScheduleLine,
	RiChat1Line,
	RiCheckboxCircleFill,
	RiCheckLine,
	RiCursorFill,
	RiMessage2Line,
	RiSendPlane2Line,
	RiUserAddLine,
} from "@remixicon/react";
import {
	AnimatePresence,
	motion,
	useInView,
	useReducedMotion,
} from "motion/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/base/avatar/avatar";
import { CHIP_COLORS, Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { CheckboxGlyph } from "@/components/base/checkbox/checkbox-glyph";
import { Divider } from "@/components/base/divider/divider";
import { Input } from "@/components/base/input/input";
import { PillTab, PillTabList } from "@/components/base/tabs/pill-tab";
import { Textarea } from "@/components/base/textarea/textarea";
import { cx } from "@/utils/cx";

const SAMPLE_MESSAGE = "Happy birthday, Maya! Hope you have a lovely day.";
const SAMPLE_PHONE = "01700000042";

const STEP_DURATIONS_MS = [3400, 3000, 3800, 3400] as const;
const STEP_STARTS_MS = [0, 3400, 6400, 10200] as const;
const TOTAL_DURATION_MS = 13600;

/** Sorted timestamps within the 13.6s cycle where any visual state actually changes. */
const KEYFRAMES_MS: readonly number[] = (() => {
	const points = new Set<number>([0, ...STEP_STARTS_MS]);
	for (let i = 1; i <= SAMPLE_MESSAGE.length; i += 1) {
		points.add(i * 42);
	}
	points.add(STEP_STARTS_MS[1] + 450);
	points.add(STEP_STARTS_MS[1] + 1250);
	for (let i = 1; i <= SAMPLE_PHONE.length; i += 1) {
		points.add(STEP_STARTS_MS[2] + i * 65);
	}
	points.add(STEP_STARTS_MS[2] + 1150);
	points.add(STEP_STARTS_MS[2] + 1850);
	points.add(STEP_STARTS_MS[2] + 2450);
	points.add(STEP_STARTS_MS[3] + 320);
	return Array.from(points).sort((a, b) => a - b);
})();

function nextKeyframeDelay(elapsedMs: number) {
	const wrapped =
		((elapsedMs % TOTAL_DURATION_MS) + TOTAL_DURATION_MS) % TOTAL_DURATION_MS;
	const next = KEYFRAMES_MS.find((point) => point > wrapped);
	return next !== undefined ? next - wrapped : TOTAL_DURATION_MS - wrapped;
}

const STEPS = [
	{
		id: 0,
		number: "01",
		shortLabel: "Write",
		title: "Write your SMS",
		icon: RiChat1Line,
		span: "md:col-span-7",
	},
	{
		id: 1,
		number: "02",
		shortLabel: "Time",
		title: "Pick a send time",
		icon: RiCalendarScheduleLine,
		span: "md:col-span-5",
	},
	{
		id: 2,
		number: "03",
		shortLabel: "Schedule",
		title: "Add a contact & schedule",
		icon: RiUserAddLine,
		span: "md:col-span-5",
	},
	{
		id: 3,
		number: "04",
		shortLabel: "Messages",
		title: "Check it in Messages",
		icon: RiMessage2Line,
		span: "md:col-span-7",
	},
] as const;

const TIME_SLOTS = ["9:00 AM", "12:00 PM", "6:00 PM"] as const;

function resolveTimeline(elapsedMs: number) {
	const wrapped =
		((elapsedMs % TOTAL_DURATION_MS) + TOTAL_DURATION_MS) % TOTAL_DURATION_MS;
	for (let i = STEP_STARTS_MS.length - 1; i >= 0; i -= 1) {
		if (wrapped >= STEP_STARTS_MS[i]) {
			return { activeStep: i, stepElapsedMs: wrapped - STEP_STARTS_MS[i] };
		}
	}
	return { activeStep: 0, stepElapsedMs: 0 };
}

/** Animated Bento grid built with BoardUI components showing Payra's flow in order. */
export function HowItWorksBento() {
	const sectionRef = useRef<HTMLElement>(null);
	const inView = useInView(sectionRef, { amount: 0.35 });
	const reducedMotion = Boolean(useReducedMotion());
	const [run, setRun] = useState<{
		startedAt: number;
		offsetMs: number;
	} | null>(null);
	const [elapsedMs, setElapsedMs] = useState(0);
	const [manualStep, setManualStep] = useState(0);

	const isPlaying = inView && !reducedMotion;

	useEffect(() => {
		if (!isPlaying) return;
		const startedAt = run?.startedAt ?? performance.now();
		const offsetMs = run?.offsetMs ?? 0;
		let timer: number | undefined;

		const scheduleNext = () => {
			const current = offsetMs + (performance.now() - startedAt);
			const delay = Math.max(16, nextKeyframeDelay(current));
			timer = window.setTimeout(() => {
				setElapsedMs(offsetMs + (performance.now() - startedAt));
				scheduleNext();
			}, delay);
		};

		scheduleNext();
		return () => {
			if (timer !== undefined) window.clearTimeout(timer);
		};
	}, [isPlaying, run]);

	const timeline = isPlaying
		? resolveTimeline(elapsedMs)
		: { activeStep: reducedMotion ? manualStep : 0, stepElapsedMs: 0 };
	const { activeStep, stepElapsedMs } = timeline;

	function selectStep(step: number) {
		if (reducedMotion) {
			setManualStep(step);
			return;
		}
		const targetMs = STEP_STARTS_MS[step];
		setElapsedMs(targetMs);
		setRun({ startedAt: performance.now(), offsetMs: targetMs });
	}

	return (
		<section
			ref={sectionRef}
			id="how-it-works"
			aria-labelledby="how-it-works-title"
			className="scroll-mt-6 py-10 sm:py-14"
		>
			<div className="mb-4 flex flex-wrap items-center justify-between gap-3">
				<h2 id="how-it-works-title" className="text-title-1-semibold">
					How it works
				</h2>
				<PillTabList aria-label="Scheduling steps">
					{STEPS.map((step) => (
						<PillTab
							key={step.number}
							variant="blue"
							icon={step.icon}
							isSelected={activeStep === step.id}
							onSelect={() => selectStep(step.id)}
						>
							{step.shortLabel}
						</PillTab>
					))}
				</PillTabList>
			</div>

			<div className="grid grid-cols-1 gap-3 md:grid-cols-12">
				<BentoCard
					step={STEPS[0]}
					activeStep={activeStep}
					isPlaying={isPlaying}
					progressKey={`${run?.startedAt ?? 0}-0`}
					onSelect={() => selectStep(0)}
				>
					<WriteSmsStage
						active={isPlaying && activeStep === 0}
						completed={activeStep > 0 || reducedMotion}
						stepElapsedMs={stepElapsedMs}
					/>
				</BentoCard>

				<BentoCard
					step={STEPS[1]}
					activeStep={activeStep}
					isPlaying={isPlaying}
					progressKey={`${run?.startedAt ?? 0}-1`}
					onSelect={() => selectStep(1)}
				>
					<PickTimeStage
						active={isPlaying && activeStep === 1}
						completed={activeStep > 1 || reducedMotion}
						reducedMotion={reducedMotion}
						stepElapsedMs={stepElapsedMs}
					/>
				</BentoCard>

				<BentoCard
					step={STEPS[2]}
					activeStep={activeStep}
					isPlaying={isPlaying}
					progressKey={`${run?.startedAt ?? 0}-2`}
					onSelect={() => selectStep(2)}
				>
					<AddContactAndScheduleStage
						active={isPlaying && activeStep === 2}
						completed={activeStep > 2 || reducedMotion}
						reducedMotion={reducedMotion}
						stepElapsedMs={stepElapsedMs}
					/>
				</BentoCard>

				<BentoCard
					step={STEPS[3]}
					activeStep={activeStep}
					isPlaying={isPlaying}
					progressKey={`${run?.startedAt ?? 0}-3`}
					onSelect={() => selectStep(3)}
				>
					<MessagesStatusStage
						active={isPlaying && activeStep === 3}
						completed={reducedMotion}
						reducedMotion={reducedMotion}
						stepElapsedMs={stepElapsedMs}
					/>
				</BentoCard>
			</div>
		</section>
	);
}

function BentoCard({
	step,
	activeStep,
	isPlaying,
	progressKey,
	onSelect,
	children,
}: {
	step: (typeof STEPS)[number];
	activeStep: number;
	isPlaying: boolean;
	progressKey: string;
	onSelect: () => void;
	children: ReactNode;
}) {
	const Icon = step.icon;
	const isActive = activeStep === step.id;
	const isDone = activeStep > step.id;

	return (
		<article
			className={cx(
				"relative flex flex-col justify-between gap-3 overflow-hidden rounded-3xl border p-3.5 transition-[opacity,border-color,box-shadow,background-color] duration-300 sm:p-4",
				step.span,
				isActive
					? "border-accent-500/60 bg-background-full shadow-md ring-1 ring-accent-500/20"
					: "border-border-button-default bg-background-secondary-default/55 opacity-65 hover:opacity-90",
			)}
		>
			{isActive && isPlaying && (
				<div
					aria-hidden
					className="pointer-events-none absolute inset-x-6 bottom-0 h-0.5 overflow-hidden rounded-full bg-accent-500/15"
				>
					<motion.div
						key={progressKey}
						className="h-full origin-left bg-linear-to-r from-accent-400 to-accent-600"
						initial={{ scaleX: 0 }}
						animate={{ scaleX: 1 }}
						transition={{
							duration: STEP_DURATIONS_MS[step.id] / 1000,
							ease: "linear",
						}}
					/>
				</div>
			)}

			<button
				type="button"
				onClick={onSelect}
				className="flex cursor-pointer items-center justify-between gap-2 rounded-lg text-start outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
			>
				<div className="flex items-center gap-2">
					<span
						className={cx(
							"grid size-7 shrink-0 place-items-center rounded-lg transition-colors",
							isActive
								? "bg-linear-to-b from-accent-500 to-accent-600 text-text-white shadow-card"
								: "bg-background-secondary-default text-foreground-icon-secondary",
						)}
					>
						<Icon aria-hidden className="size-4" />
					</span>
					<h3 className="text-body-semibold text-text-primary">{step.title}</h3>
				</div>
				{isDone ? (
					<Chip color="lime" variant="caption">
						Done
					</Chip>
				) : (
					<Chip color={isActive ? "blue" : "soft"} variant="caption">
						{step.number}
					</Chip>
				)}
			</button>

			<div
				aria-hidden
				inert
				className="relative overflow-hidden rounded-2xl border border-border-button-default/80 bg-background-secondary-default/65 p-2.5"
			>
				{children}
			</div>
		</article>
	);
}

function WriteSmsStage({
	active,
	completed,
	stepElapsedMs,
}: {
	active: boolean;
	completed: boolean;
	stepElapsedMs: number;
}) {
	const typedLength = completed
		? SAMPLE_MESSAGE.length
		: active
			? Math.min(SAMPLE_MESSAGE.length, Math.floor(stepElapsedMs / 42))
			: 0;
	const text = SAMPLE_MESSAGE.slice(0, typedLength);
	const credits = text.length > 0 ? 1 : 0;

	return (
		<div className="rounded-xl bg-background-full p-2.5 shadow-xs">
			<Textarea
				size="small"
				rows={3}
				resize="none"
				maxLength={160}
				showCount
				aria-label="Sample SMS message"
				placeholder="Write your SMS message…"
				value={text}
				onChange={() => {}}
				hint={`${credits} ${credits === 1 ? "credit" : "credits"} · GSM-7`}
			/>
		</div>
	);
}

function PickTimeStage({
	active,
	completed,
	reducedMotion,
	stepElapsedMs,
}: {
	active: boolean;
	completed: boolean;
	reducedMotion: boolean;
	stepElapsedMs: number;
}) {
	const phase = completed
		? "picked"
		: !active
			? "idle"
			: stepElapsedMs >= 1250
				? "picked"
				: stepElapsedMs >= 450
					? "hover"
					: "idle";
	const picked = phase === "picked";

	return (
		<div className="relative flex flex-col gap-2 rounded-xl bg-background-full p-2.5 shadow-xs">
			<Input
				size="small"
				aria-label="Sample send time"
				leadingIcon={RiCalendarLine}
				value={picked ? "Dec 2, 2026 · 9:00 AM" : "Dec 2, 2026 · Select time"}
				onChange={() => {}}
				hint="Asia/Dhaka"
			/>

			<div className="grid grid-cols-3 gap-1.5">
				{TIME_SLOTS.map((slot, index) => {
					const isTarget = index === 0;
					const isSelected = isTarget && picked;
					return (
						<motion.div
							key={slot}
							animate={
								isTarget && picked && active && !reducedMotion
									? { scale: [1, 0.94, 1] }
									: { scale: 1 }
							}
							transition={{ duration: 0.22 }}
						>
							<Button
								size="small"
								variant={isSelected ? "primary" : "secondary"}
								className="w-full"
								tabIndex={-1}
							>
								{slot}
							</Button>
						</motion.div>
					);
				})}
			</div>

			{active && !reducedMotion && (
				<AnimatedPointer
					x={phase === "idle" ? 185 : 54}
					y={phase === "idle" ? 16 : 86}
					clicking={phase === "picked"}
				/>
			)}
		</div>
	);
}

function AddContactAndScheduleStage({
	active,
	completed,
	reducedMotion,
	stepElapsedMs,
}: {
	active: boolean;
	completed: boolean;
	reducedMotion: boolean;
	stepElapsedMs: number;
}) {
	const typedDigits = completed
		? SAMPLE_PHONE.length
		: active
			? Math.min(SAMPLE_PHONE.length, Math.floor(stepElapsedMs / 65))
			: 0;
	const phase = completed
		? "scheduled"
		: !active
			? "idle"
			: stepElapsedMs >= 2450
				? "scheduled"
				: stepElapsedMs >= 1850
					? "hoverSubmit"
					: stepElapsedMs >= 1150
						? "added"
						: "typing";

	const contactAdded =
		phase === "added" || phase === "hoverSubmit" || phase === "scheduled";
	const isScheduled = phase === "scheduled";

	return (
		<div className="relative flex flex-col gap-2 rounded-xl bg-background-full p-2.5 shadow-xs">
			<div className="flex items-center gap-1.5">
				<Input
					size="small"
					aria-label="Sample recipient phone number"
					leadingAddon="+88"
					placeholder="01700000042"
					value={contactAdded ? "" : SAMPLE_PHONE.slice(0, typedDigits)}
					onChange={() => {}}
					className="min-w-0 flex-1"
				/>
				<Button
					size="small"
					variant="secondary"
					leadingIcon={RiAddLine}
					tabIndex={-1}
				>
					Add
				</Button>
			</div>

			<div className="flex min-h-17 flex-col gap-1.5">
				<AnimatePresence initial={false}>
					{contactAdded && (
						<motion.div
							key="maya-contact"
							initial={
								reducedMotion ? false : { opacity: 0, y: -8, scale: 0.97 }
							}
							animate={{ opacity: 1, y: 0, scale: 1 }}
							exit={{ opacity: 0, y: -6 }}
							transition={{ duration: 0.25, ease: "easeOut" }}
							className="flex items-center justify-between rounded-lg border border-accent-500/40 bg-status-blue-background/25 px-2.5 py-1.5"
						>
							<div className="flex items-center gap-2">
								<CheckboxGlyph
									size="sm"
									state={{
										isSelected: true,
										isIndeterminate: false,
										isFocusVisible: false,
										isDisabled: false,
										isHovered: false,
									}}
								/>
								<Avatar size="xs" initials="M" className={CHIP_COLORS.purple} />
								<span className="text-caption-1-medium text-text-primary">
									Maya Rahman
								</span>
							</div>
							<span className="text-caption-2-regular text-text-secondary tabular-nums">
								{SAMPLE_PHONE}
							</span>
						</motion.div>
					)}
				</AnimatePresence>
				<div className="flex items-center justify-between rounded-lg border border-border-button-default/70 px-2.5 py-1.5 opacity-70">
					<div className="flex items-center gap-2">
						<CheckboxGlyph
							size="sm"
							state={{
								isSelected: false,
								isIndeterminate: false,
								isFocusVisible: false,
								isDisabled: false,
								isHovered: false,
							}}
						/>
						<Avatar size="xs" initials="N" className={CHIP_COLORS.blue} />
						<span className="text-caption-1-medium text-text-primary">
							Nadia Islam
						</span>
					</div>
					<span className="text-caption-2-regular text-text-secondary tabular-nums">
						01800000018
					</span>
				</div>
			</div>

			<motion.div
				animate={
					isScheduled && active && !reducedMotion
						? { scale: [1, 0.96, 1] }
						: { scale: 1 }
				}
				transition={{ duration: 0.24 }}
			>
				<Button
					size="small"
					variant={isScheduled ? "secondary" : "primary"}
					leadingIcon={isScheduled ? RiCheckLine : RiSendPlane2Line}
					tabIndex={-1}
					className={cx(
						"w-full",
						isScheduled &&
							"border-border-button-default bg-background-tertiary-default text-text-primary/80 shadow-none",
					)}
				>
					{isScheduled ? "Scheduled" : "Schedule SMS"}
				</Button>
			</motion.div>

			{active && !reducedMotion && (
				<AnimatedPointer
					x={phase === "typing" || phase === "idle" ? 265 : 165}
					y={
						phase === "typing" || phase === "idle"
							? 22
							: phase === "added"
								? 62
								: 138
					}
					clicking={phase === "added" || phase === "scheduled"}
				/>
			)}
		</div>
	);
}

function MessagesStatusStage({
	active,
	completed,
	reducedMotion,
	stepElapsedMs,
}: {
	active: boolean;
	completed: boolean;
	reducedMotion: boolean;
	stepElapsedMs: number;
}) {
	const showScheduledRow = completed || (active && stepElapsedMs >= 320);

	return (
		<div className="relative flex min-h-40 flex-col gap-2 rounded-xl bg-background-full p-2.5 shadow-xs">
			<div className="flex items-center justify-between">
				<span className="text-caption-1-semibold text-text-primary">
					Messages
				</span>
				<Chip color="soft" variant="caption">
					{showScheduledRow ? "3 messages" : "2 messages"}
				</Chip>
			</div>
			<Divider />

			<div className="flex flex-col divide-y divide-separator-border">
				<AnimatePresence initial={false}>
					{showScheduledRow && (
						<motion.div
							key="scheduled-maya-row"
							initial={
								reducedMotion ? false : { opacity: 0, y: -10, height: 0 }
							}
							animate={{ opacity: 1, y: 0, height: "auto" }}
							exit={{ opacity: 0, height: 0 }}
							transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
							className="overflow-hidden"
						>
							<div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-status-blue-background/25 px-2 py-1.5">
								<div className="flex min-w-0 items-center gap-2">
									<Avatar
										size="sm"
										initials="M"
										className={CHIP_COLORS.purple}
									/>
									<div className="min-w-0">
										<p className="truncate text-caption-1-semibold text-text-primary">
											Maya Rahman
										</p>
										<p className="truncate text-caption-2-regular text-text-secondary">
											Happy birthday, Maya!…
										</p>
									</div>
								</div>
								<div className="flex items-center gap-2">
									<span className="hidden text-caption-2-regular text-text-secondary sm:inline">
										Dec 2 · 9:00 AM
									</span>
									<Chip color="blue" variant="caption">
										Queued
									</Chip>
								</div>
							</div>
						</motion.div>
					)}
				</AnimatePresence>

				<div className="flex items-center justify-between gap-2 px-2 py-1.5">
					<div className="flex min-w-0 items-center gap-2">
						<Avatar size="sm" initials="N" className={CHIP_COLORS.blue} />
						<div className="min-w-0">
							<p className="truncate text-caption-1-medium text-text-primary">
								Nadia Islam
							</p>
							<p className="truncate text-caption-2-regular text-text-secondary">
								Quick reminder that our lunch is at noon.
							</p>
						</div>
					</div>
					<Chip color="lime" variant="caption">
						Sent
					</Chip>
				</div>

				<div className="flex items-center justify-between gap-2 px-2 py-1.5 opacity-75">
					<div className="flex min-w-0 items-center gap-2">
						<Avatar size="sm" initials="T" className={CHIP_COLORS.cyan} />
						<div className="min-w-0">
							<p className="truncate text-caption-1-medium text-text-primary">
								Tanvir Hasan
							</p>
							<p className="truncate text-caption-2-regular text-text-secondary">
								We’re meeting by the main entrance at 6.
							</p>
						</div>
					</div>
					<Chip color="lime" variant="caption">
						Sent
					</Chip>
				</div>
			</div>

			<AnimatePresence>
				{showScheduledRow && active && (
					<motion.div
						initial={reducedMotion ? false : { opacity: 0, y: 8 }}
						animate={{ opacity: 1, y: 0 }}
						exit={{ opacity: 0, y: 6 }}
						transition={{ duration: 0.25, delay: 0.12 }}
						className="pointer-events-none absolute end-2.5 bottom-2.5 inline-flex items-center gap-1.5 rounded-full border border-border-button-default bg-background-full px-2.5 py-1 text-caption-1-medium text-text-primary shadow-md"
					>
						<RiCheckboxCircleFill
							aria-hidden
							className="size-3.5 text-lime-600"
						/>
						1 SMS scheduled
					</motion.div>
				)}
			</AnimatePresence>
		</div>
	);
}

function AnimatedPointer({
	x,
	y,
	clicking,
}: {
	x: number;
	y: number;
	clicking: boolean;
}) {
	return (
		<motion.div
			aria-hidden
			className="pointer-events-none absolute top-0 left-0 z-20"
			initial={{ x, y, opacity: 0 }}
			animate={{
				x,
				y,
				opacity: 1,
				scale: clicking ? [1, 0.85, 1] : 1,
			}}
			transition={{
				x: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
				y: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
				opacity: { duration: 0.2 },
				scale: { duration: 0.22 },
			}}
		>
			{clicking && (
				<motion.span
					initial={{ scale: 0.4, opacity: 0.7 }}
					animate={{ scale: 2, opacity: 0 }}
					transition={{ duration: 0.45, ease: "easeOut" }}
					className="absolute -top-1.5 -left-1.5 size-5 rounded-full border-2 border-accent-500"
				/>
			)}
			<RiCursorFill className="size-4.5 text-text-primary drop-shadow-sm" />
		</motion.div>
	);
}
