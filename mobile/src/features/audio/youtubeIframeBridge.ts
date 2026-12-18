export interface YouTubeIframeProgress {
  isPlaying: boolean;
  isBuffering: boolean;
  positionSec: number;
  durationSec: number;
}

export interface YouTubeIframeCommandHandler {
  loadVideo: (videoId: string) => void;
  play: () => void;
  pause: () => void;
  seekTo: (seconds: number) => void;
  stop: () => void;
}

type ProgressListener = (state: YouTubeIframeProgress) => void;
type EndedListener = () => void;
type ErrorListener = (payload: { code: number; message: string }) => void;

let commandHandler: YouTubeIframeCommandHandler | null = null;
let pendingVideoId: string | null = null;

const progressListeners = new Set<ProgressListener>();
const endedListeners = new Set<EndedListener>();
const errorListeners = new Set<ErrorListener>();

export const youtubeIframeBridge = {
  registerHandler(handler: YouTubeIframeCommandHandler | null): void {
    commandHandler = handler;
    if (handler && pendingVideoId) {
      const id = pendingVideoId;
      pendingVideoId = null;
      handler.loadVideo(id);
    }
  },

  loadAndPlay(videoId: string): void {
    if (commandHandler) {
      pendingVideoId = null;
      commandHandler.loadVideo(videoId);
    } else {
      pendingVideoId = videoId;
    }
  },

  play(): void {
    commandHandler?.play();
  },

  pause(): void {
    commandHandler?.pause();
  },

  seekTo(seconds: number): void {
    commandHandler?.seekTo(seconds);
  },

  stop(): void {
    pendingVideoId = null;
    commandHandler?.stop();
  },

  emitProgress(state: YouTubeIframeProgress): void {
    for (const cb of progressListeners) cb(state);
  },

  emitEnded(): void {
    for (const cb of endedListeners) cb();
  },

  emitError(payload: { code: number; message: string }): void {
    for (const cb of errorListeners) cb(payload);
  },

  onProgress(cb: ProgressListener): () => void {
    progressListeners.add(cb);
    return () => {
      progressListeners.delete(cb);
    };
  },

  onTrackEnded(cb: EndedListener): () => void {
    endedListeners.add(cb);
    return () => {
      endedListeners.delete(cb);
    };
  },

  onError(cb: ErrorListener): () => void {
    errorListeners.add(cb);
    return () => {
      errorListeners.delete(cb);
    };
  },
};
