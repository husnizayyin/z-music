import React, { useEffect, useMemo, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import {
  WebView,
  type WebViewMessageEvent,
  type WebViewProps,
} from 'react-native-webview';
import { youtubeIframeBridge } from './youtubeIframeBridge';

interface WebViewHandle {
  injectJavaScript: (script: string) => void;
}

const TypedWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebViewHandle> }
>;

const YOUTUBE_PLAYER_HTML = `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
    <style>
      html, body, #player {
        margin: 0;
        padding: 0;
        width: 100%;
        height: 100%;
        background: #000;
        overflow: hidden;
      }
    </style>
  </head>
  <body>
    <div id="player"></div>
    <script>
      (function () {
        var player = null;
        var apiReady = false;
        var playerReady = false;
        var pendingVideoId = null;
        var ticker = null;

        function post(payload) {
          if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage(JSON.stringify(payload));
          }
        }

        function emitProgress(overrideState) {
          if (!player || !playerReady) return;
          try {
            var state = typeof overrideState === 'number' ? overrideState : player.getPlayerState();
            var pos = Number(player.getCurrentTime && player.getCurrentTime()) || 0;
            var dur = Number(player.getDuration && player.getDuration()) || 0;
            post({
              type: 'progress',
              isPlaying: state === 1,
              isBuffering: state === 3,
              positionSec: Math.max(0, pos),
              durationSec: Math.max(0, dur),
            });
          } catch (e) {}
        }

        function startTicker() {
          if (ticker) return;
          ticker = setInterval(function () {
            emitProgress();
          }, 250);
        }

        function stopTicker() {
          if (ticker) {
            clearInterval(ticker);
            ticker = null;
          }
        }

        function createPlayer(videoId) {
          if (!apiReady || !window.YT || !window.YT.Player) {
            pendingVideoId = videoId;
            return;
          }
          if (player && playerReady) {
            player.loadVideoById(videoId, 0);
            player.playVideo();
            startTicker();
            return;
          }
          if (player) {
            pendingVideoId = videoId;
            return;
          }

          player = new window.YT.Player('player', {
            width: '100%',
            height: '100%',
            videoId: videoId,
            playerVars: {
              autoplay: 1,
              controls: 0,
              disablekb: 1,
              fs: 0,
              iv_load_policy: 3,
              modestbranding: 1,
              playsinline: 1,
              rel: 0,
              origin: 'https://www.youtube.com',
            },
            events: {
              onReady: function (e) {
                playerReady = true;
                var target = e.target;
                if (pendingVideoId && pendingVideoId !== videoId) {
                  var nextId = pendingVideoId;
                  pendingVideoId = null;
                  target.loadVideoById(nextId, 0);
                } else {
                  pendingVideoId = null;
                }
                target.unMute();
                target.playVideo();
                startTicker();
                emitProgress(3);
              },
              onStateChange: function (e) {
                var st = e.data;
                if (st === 1 || st === 3) {
                  startTicker();
                } else {
                  stopTicker();
                }
                emitProgress(st);
                if (st === 0) {
                  post({ type: 'ended' });
                }
              },
              onError: function (e) {
                stopTicker();
                var code = Number(e && e.data) || 0;
                post({ type: 'error', code: code });
              },
            },
          });
        }

        window.__zmusic = {
          loadVideo: function (videoId) {
            if (!videoId) return;
            createPlayer(videoId);
          },
          play: function () {
            if (player && playerReady) {
              player.unMute();
              player.playVideo();
              startTicker();
            }
          },
          pause: function () {
            if (player && playerReady) {
              player.pauseVideo();
              stopTicker();
              emitProgress(2);
            }
          },
          seekTo: function (seconds) {
            if (player && playerReady) {
              player.seekTo(Number(seconds) || 0, true);
              emitProgress();
            }
          },
          stop: function () {
            pendingVideoId = null;
            stopTicker();
            if (player && playerReady) {
              try {
                player.stopVideo();
              } catch (e) {}
            }
          },
        };

        window.onYouTubeIframeAPIReady = function () {
          apiReady = true;
          if (pendingVideoId) {
            var id = pendingVideoId;
            pendingVideoId = null;
            createPlayer(id);
          }
        };

        var tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.async = true;
        document.head.appendChild(tag);
      })();
    </script>
  </body>
</html>`;

interface WebViewPayload {
  type: 'progress' | 'ended' | 'error';
  isPlaying?: boolean;
  isBuffering?: boolean;
  positionSec?: number;
  durationSec?: number;
  code?: number;
}

function mapYouTubeError(code: number): string {
  if (code === 101 || code === 150 || code === 153) {
    return 'Pemilik lagu membatasi pemutaran embed untuk versi ini. Coba versi lain.';
  }
  if (code === 100) {
    return 'Video tidak ditemukan atau sudah dihapus di YouTube.';
  }
  return 'Gagal memutar stream YouTube. Periksa koneksi lalu coba lagi.';
}

export function YouTubeIframeHost() {
  const webViewRef = useRef<WebViewHandle>(null);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    youtubeIframeBridge.registerHandler({
      loadVideo: (videoId) => {
        const safeId = JSON.stringify(videoId);
        webViewRef.current?.injectJavaScript(
          `window.__zmusic && window.__zmusic.loadVideo(${safeId}); true;`
        );
      },
      play: () => {
        webViewRef.current?.injectJavaScript(
          `window.__zmusic && window.__zmusic.play(); true;`
        );
      },
      pause: () => {
        webViewRef.current?.injectJavaScript(
          `window.__zmusic && window.__zmusic.pause(); true;`
        );
      },
      seekTo: (seconds) => {
        const safeSec = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
        webViewRef.current?.injectJavaScript(
          `window.__zmusic && window.__zmusic.seekTo(${safeSec}); true;`
        );
      },
      stop: () => {
        webViewRef.current?.injectJavaScript(
          `window.__zmusic && window.__zmusic.stop(); true;`
        );
      },
    });

    return () => {
      youtubeIframeBridge.registerHandler(null);
    };
  }, []);

  const source = useMemo(
    () => ({
      html: YOUTUBE_PLAYER_HTML,
      baseUrl: 'https://www.youtube.com',
    }),
    []
  );

  if (Platform.OS === 'web') {
    return null;
  }

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data) as WebViewPayload;
      if (msg.type === 'progress') {
        youtubeIframeBridge.emitProgress({
          isPlaying: Boolean(msg.isPlaying),
          isBuffering: Boolean(msg.isBuffering),
          positionSec: Number(msg.positionSec) || 0,
          durationSec: Number(msg.durationSec) || 0,
        });
      } else if (msg.type === 'ended') {
        youtubeIframeBridge.emitEnded();
      } else if (msg.type === 'error') {
        const code = Number(msg.code) || 0;
        youtubeIframeBridge.emitError({
          code,
          message: mapYouTubeError(code),
        });
      }
    } catch {
      // ignore malformed messages
    }
  };

  return (
    <View style={styles.host} pointerEvents="none" collapsable={false}>
      <TypedWebView
        ref={webViewRef}
        source={source}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        mixedContentMode="always"
        onMessage={handleMessage}
        style={styles.webview}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    width: 200,
    height: 112,
    bottom: 0,
    right: 0,
    opacity: 0.01,
    overflow: 'hidden',
  },
  webview: {
    width: 200,
    height: 112,
    backgroundColor: 'transparent',
  },
});
