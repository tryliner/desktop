export interface RequestFailure {
  method: string;
  path: string;
  status?: number;
  code?: string;
  latencyMs: number;
}

type RequestFailureSink = (failure: RequestFailure) => void;

let sink: RequestFailureSink | null = null;

export function setRequestFailureSink(next: RequestFailureSink | null): void {
  sink = next;
}

export function reportRequestFailure(failure: RequestFailure): void {
  sink?.(failure);
}
