import { request } from "../http/request";
import type { Track as ContractTrack } from "@/shared/contracts";

export interface WrappedReport {
  available: boolean;
  year: number;
  tracks: { track: ContractTrack; plays: number }[];
}

export const wrappedApi = {
  getWrapped(timeZone: string): Promise<WrappedReport> {
    return request({
      method: "GET",
      path: `/v1/me/wrapped?timeZone=${encodeURIComponent(timeZone)}`,
      timeoutMs: 30_000,
    }) as Promise<WrappedReport>;
  },
};
