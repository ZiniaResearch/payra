/** Maximum number of SMS parts accepted by the scheduling API. */
export const MAX_SMS_PARTS = 5;

/** Instructions shown when the server rejects an overlong SMS. */
export const SMS_PART_LIMIT_MESSAGE = `Shorten your message to ${MAX_SMS_PARTS} SMS parts or fewer.`;

const GSM_BASIC = /[ -?A-Za-z@_\r\n£¥èéùìòÇØøÅåΔΦΓΛΩΠΨΣΘΞÆæßÉ¤¡ÄÖÑÜ§¿äöñüà]/u;
const GSM_EXTENDED = new Set("\f^{}\\[]~|€");

/** Counts billable SMS parts, with zero for blank or invalid drafts. */
export function countDraftSmsParts(message: string): number {
	return /\P{White_Space}/u.test(message) && !message.includes("\0")
		? countSmsParts(message)
		: 0;
}

/** Counts SMS parts using the same encoding rules as the Rust scheduler. */
export function countSmsParts(message: string): number {
	for (const character of message) {
		if (!GSM_BASIC.test(character) && !GSM_EXTENDED.has(character)) {
			return countParts(message, 70, 67, (character) => character.length);
		}
	}
	return countParts(message, 160, 153, (character) =>
		GSM_EXTENDED.has(character) ? 2 : 1,
	);
}

function countParts(
	message: string,
	singlePartLimit: number,
	multipartLimit: number,
	characterWidth: (character: string) => number,
): number {
	let totalUnits = 0;
	let partUnits = 0;
	let parts = 1;

	for (const character of message) {
		const width = characterWidth(character);
		totalUnits += width;
		// Keep two-unit characters together at multipart boundaries.
		if (partUnits + width > multipartLimit) {
			parts += 1;
			partUnits = 0;
		}
		partUnits += width;
	}

	return totalUnits <= singlePartLimit ? 1 : parts;
}
