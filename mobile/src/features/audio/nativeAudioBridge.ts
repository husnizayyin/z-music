import { NativeEventEmitter, NativeModules, Platform } from 'react-native';

export interface NativePlaybackState {
  isPlaying: boolean;
  isBuffering: boolean;
  positionSec: number;
  durationSec: number;
  trackId?: string;
}

export interface NativeTrackPayload {
  id: string;
  uri: string;
  title: string;
  artist: string;
  album: string;
  artworkUri: string;
  durationSec: number;
}

interface ZMusicAudioNativeInterface {
  loadAndPlay(payload: NativeTrackPayload): Promise<boolean>;
  play(): Promise<void>;
  pause(): Promise<void>;
  seekTo(seconds: number): Promise<void>;
  setRepeatOne(enabled: boolean): Promise<void>;
  stop(): Promise<void>;
  getPosition(): Promise<NativePlaybackState>;
}

const nativeModule = NativeModules.ZMusicAudio as ZMusicAudioNativeInterface | undefined;

export const hasNativeAudio = Platform.OS === 'android' && Boolean(nativeModule);

const emitter = hasNativeAudio ? new NativeEventEmitter(NativeModules.ZMusicAudio) : null;

export const nativeAudio = {
  async loadAndPlay(payload: NativeTrackPayload): Promise<boolean> {
    if (!nativeModule) return false;
    return nativeModule.loadAndPlay(payload);
  },

  async play(): Promise<void> {
    if (!nativeModule) return;
    await nativeModule.play();
  },

  async pause(): Promise<void> {
    if (!nativeModule) return;
    await nativeModule.pause();
  },

  async seekTo(seconds: number): Promise<void> {
    if (!nativeModule) return;
    await nativeModule.seekTo(seconds);
  },

  async setRepeatOne(enabled: boolean): Promise<void> {
    if (!nativeModule) return;
    await nativeModule.setRepeatOne(enabled);
  },

  async stop(): Promise<void> {
    if (!nativeModule) return;
    await nativeModule.stop();
  },

  onProgress(cb: (state: NativePlaybackState) => void): () => void {
    if (!emitter) return () => {};
    const sub = emitter.addListener('ZMusicPlaybackProgress', (ev) =>
      cb(ev as unknown as NativePlaybackState)
    );
    return () => sub.remove();
  },

  onTrackEnded(cb: () => void): () => void {
    if (!emitter) return () => {};
    const sub = emitter.addListener('ZMusicTrackEnded', () => cb());
    return () => sub.remove();
  },

  onRemoteNext(cb: () => void): () => void {
    if (!emitter) return () => {};
    const sub = emitter.addListener('ZMusicRemoteNext', () => cb());
    return () => sub.remove();
  },

  onRemotePrevious(cb: () => void): () => void {
    if (!emitter) return () => {};
    const sub = emitter.addListener('ZMusicRemotePrevious', () => cb());
    return () => sub.remove();
  },

  onError(cb: (payload: { message: string }) => void): () => void {
    if (!emitter) return () => {};
    const sub = emitter.addListener('ZMusicPlaybackError', (ev) =>
      cb(ev as unknown as { message: string })
    );
    return () => sub.remove();
  },
};
