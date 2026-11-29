import { RiCheckLine, RiDeleteBinLine } from "@remixicon/react";
import { useEffect, useRef } from "react";
import { Pressable } from "react-aria-components";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { CloseButton } from "@/components/base/buttons/close-button";
import {
	IconButton,
	type IconButtonProps,
} from "@/components/base/buttons/icon-button";
import { SpinnerGlyph } from "@/components/base/spinner/spinner";
import { Tooltip, TooltipTrigger } from "@/components/base/tooltip/tooltip";
import { cx } from "@/utils/cx";

/** Visible stages of a row's inline deletion. */
export type RowDeletePhase = "confirm" | "deleting" | "deleted";

/** Keep success visible briefly before the row leaves the list. */
export const DELETED_DISPLAY_TIME_MS = 700;

/** A row stops accepting edits and selection once deletion is confirmed. */
export function isDeletingRow(phase: RowDeletePhase | undefined) {
	return phase === "deleting" || phase === "deleted";
}

const pillClassName =
	"inline-flex h-9 items-center rounded-full border border-border-button-default";

/** Small BoardUI action with a tooltip and an isolated press inside a row. */
export function RowActionButton({
	label,
	disabled,
	onPress,
	...props
}: Omit<IconButtonProps, "size" | "onClick"> & {
	label: string;
	onPress?: () => void;
}) {
	return (
		<TooltipTrigger isDisabled={disabled}>
			<Pressable isDisabled={disabled} onPress={onPress}>
				<IconButton {...props} size="small" disabled={disabled} />
			</Pressable>
			<Tooltip>{label}</Tooltip>
		</TooltipTrigger>
	);
}

/** Replaces a row's trash button with confirmation and deletion feedback. */
export function InlineDeleteAction({
	subject,
	phase,
	onRequest,
	onCancel,
	onConfirm,
}: {
	subject: string;
	phase: RowDeletePhase | undefined;
	onRequest: (() => void) | undefined;
	onCancel: () => void;
	onConfirm: () => void;
}) {
	const deleteButton = useRef<HTMLButtonElement>(null);
	const cancelButton = useRef<HTMLButtonElement>(null);
	const progress = useRef<HTMLDivElement>(null);
	const previousPhase = useRef(phase);

	useEffect(() => {
		if (previousPhase.current === phase) return;
		previousPhase.current = phase;
		if (phase === "confirm")
			cancelButton.current?.focus({ preventScroll: true });
		if (phase === "deleting") progress.current?.focus({ preventScroll: true });
	}, [phase]);

	function cancelDelete() {
		onCancel();
		requestAnimationFrame(() =>
			deleteButton.current?.focus({ preventScroll: true }),
		);
	}

	if (phase === "confirm") {
		return (
			<div className={cx(pillClassName, "w-17 shrink-0 justify-between p-0.5")}>
				<Pressable onPress={cancelDelete}>
					<CloseButton
						ref={cancelButton}
						size="sm"
						className="bg-transparent hover:bg-background-secondary-hover"
						aria-label="Cancel deletion"
					/>
				</Pressable>
				<Pressable onPress={onConfirm}>
					<Button
						variant="danger"
						size="xs"
						iconOnly
						leadingIcon={RiCheckLine}
						className="size-7 rounded-full"
						aria-label={`Confirm deletion of ${subject}`}
					/>
				</Pressable>
			</div>
		);
	}

	if (phase) {
		return (
			<div
				ref={progress}
				tabIndex={-1}
				className="grid w-17 shrink-0 place-items-center outline-none"
			>
				{phase === "deleting" ? (
					<span className={cx(pillClassName, "w-9 justify-center")}>
						<SpinnerGlyph size="xs" className="text-text-error-primary" />
					</span>
				) : (
					<Chip
						variant="caption"
						className={cx(pillClassName, "gap-1 bg-transparent")}
					>
						<RiCheckLine aria-hidden className="size-3 text-text-primary" />
						Deleted
					</Chip>
				)}
			</div>
		);
	}

	return (
		<RowActionButton
			ref={deleteButton}
			icon={RiDeleteBinLine}
			label="Delete"
			aria-label={`Delete ${subject}`}
			disabled={!onRequest}
			onPress={onRequest}
		/>
	);
}
