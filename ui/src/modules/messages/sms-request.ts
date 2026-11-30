import type { AxiosRequestConfig } from "axios";
import { createContext, useContext } from "react";
import { authenticatedRequest } from "@/shared/api/request";

/** Transport used by the SMS workspace. */
export type SmsRequest = (
	config: AxiosRequestConfig<unknown>,
) => Promise<unknown>;

/** Supplies an isolated transport for a workspace embedded outside the app. */
export const SmsRequestContext =
	createContext<SmsRequest>(authenticatedRequest);

/** Returns the transport for the current SMS workspace. */
export function useSmsRequest() {
	return useContext(SmsRequestContext);
}
