import { Button } from "react-aria-components";
import { Tooltip, TooltipTrigger } from "@/components/base/tooltip/tooltip";

const PREVIEW_CHARACTERS = 36;
const characters = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/** Opens the full SMS from a short, single-line table preview. */
export function MessagePreview({
	message,
	onOpen,
}: {
	message: string;
	onOpen: () => void;
}) {
	const text = message.trim().replace(/\s+/g, " ");
	const segments = Array.from(
		characters.segment(text),
		({ segment }) => segment,
	);
	const preview =
		segments.length > PREVIEW_CHARACTERS
			? `${segments
					.slice(0, PREVIEW_CHARACTERS - 1)
					.join("")
					.trimEnd()}…`
			: text;

	return (
		<TooltipTrigger delay={250}>
			<Button
				aria-haspopup="dialog"
				onPress={onOpen}
				className="block max-w-full truncate rounded-sm text-start enabled:cursor-pointer enabled:hover:text-status-blue-text enabled:hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:outline-none"
			>
				<bdi>{preview}</bdi>
			</Button>
			<Tooltip size="md" className="max-w-sm">
				<p dir="auto" className="wrap-anywhere whitespace-pre-wrap">
					{message}
				</p>
			</Tooltip>
		</TooltipTrigger>
	);
}
