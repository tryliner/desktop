export type WrappedProgress = { scene: string; step: number; answers: Record<string, unknown> }

export type WrappedTrackFile = { bytes: ArrayBuffer; lines?: { start: number; end: number; text: string }[] }
export type MountOptions = {
  report: unknown
  lang?: string
  /** the host already keeps the story clear of the notch and the home bar */
  framed?: boolean
  loadTrack: (trackId: string) => Promise<WrappedTrackFile>
  saved?: WrappedProgress | null
  onProgress?: (progress: WrappedProgress) => void
  onClose: () => void
  onShare?: (file: File) => Promise<void> | void
  createWorker?: () => Worker
}
export function mountWrapped(host: HTMLElement, options: MountOptions): () => void
