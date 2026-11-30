import { RiCoinsLine, RiInformationLine } from "@remixicon/react";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { Divider } from "@/components/base/divider/divider";
import {
	Modal,
	ModalFooter,
	ModalHeader,
	ModalTrigger,
} from "@/components/base/modal/modal";
import {
	type CreditPack,
	formatPackPrice,
	formatPackUnitPrice,
	previewCreditPacks,
} from "./credit-packs";

/** Displays the prepaid SMS credit pack catalog. */
export function BuyCreditsPage() {
	return (
		<section
			aria-labelledby="buy-credits-title"
			className="flex min-h-full flex-col gap-4 pt-14 pe-4 pb-6 ps-6 sm:pe-6 sm:ps-10"
		>
			<header className="mx-auto flex w-full max-w-3xl flex-col gap-3">
				<h1 id="buy-credits-title" className="text-title-2-medium">
					Buy Credits
				</h1>
				<Divider />
			</header>

			<ul className="mx-auto grid w-full max-w-3xl gap-3 sm:grid-cols-2">
				{previewCreditPacks.map((pack) => (
					<CreditPackCard key={pack.code} pack={pack} />
				))}
			</ul>
		</section>
	);
}

function CreditPackCard({ pack }: { pack: CreditPack }) {
	const isSmallPack = pack.code === "small";

	return (
		<li className="flex min-w-0 flex-col gap-3 rounded-3xl border border-border-button-default bg-background-full p-4 even:bg-background-secondary-default sm:p-5">
			<h2>
				<Chip color={isSmallPack ? "cyan" : "purple"}>{pack.name}</Chip>
			</h2>
			<div className="flex flex-col gap-1">
				<RiCoinsLine
					aria-hidden
					className="size-6 text-foreground-icon-secondary"
				/>
				<p className="flex flex-wrap items-baseline gap-x-2">
					<span className="text-display-4-semibold tabular-nums">
						{pack.credits}
					</span>
					<span className="text-body-regular text-text-secondary">credits</span>
				</p>
			</div>
			<div className="flex flex-col gap-1">
				<p className="text-title-1-semibold tabular-nums">
					{formatPackPrice(pack)}
				</p>
				<p className="text-body-2-regular text-text-secondary">
					{formatPackUnitPrice(pack)} per credit
				</p>
			</div>
			<ul className="flex flex-col gap-0.5 text-body-2-regular text-text-secondary">
				<li>Valid for {pack.validityDays} days</li>
				<li>One credit covers one SMS part</li>
				<li>Unused credits roll over if you top up before expiry</li>
			</ul>
			<ModalTrigger>
				<Button
					aria-label={`Buy ${pack.credits} credits`}
					variant={isSmallPack ? "secondary" : "primary"}
					className="mt-auto w-full"
				>
					Buy
				</Button>
				<Modal size="sm">
					{({ close }) => (
						<>
							<ModalHeader
								title="Beta access"
								description="Contact an admin for more credits."
								icon={RiInformationLine}
								showCloseButton={false}
							/>
							<ModalFooter>
								<Button onClick={close}>Got it</Button>
							</ModalFooter>
						</>
					)}
				</Modal>
			</ModalTrigger>
		</li>
	);
}
