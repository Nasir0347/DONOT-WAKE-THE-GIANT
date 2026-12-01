import type { StoragePort } from "./save";
type PlatformSettings = { muteAudio?: boolean };
type Callbacks = {
  adStarted: () => void;
  adFinished: () => void;
  adError: () => void;
};
export type SDK = {
  init: () => Promise<void>;
  environment: string;
  data?: StoragePort;
  user?: {
    systemInfo?: { device?: { type?: string } };
    addAuthListener?: (listener: () => void) => void;
  };
  game: {
    settings?: PlatformSettings;
    isOfflineMode?: boolean;
    addSettingsChangeListener?: (
      fn: (settings: PlatformSettings) => void,
    ) => void;
    gameplayStart: () => void;
    gameplayStop: () => void;
    loadingStart: () => void;
    loadingStop: () => void;
    happytime: () => void;
    reportGameCompletedPercentage?: (value: number) => void;
  };
  ad?: {
    hasAdblock?: () => Promise<boolean>;
    requestAd: (kind: "midgame" | "rewarded", callbacks: Callbacks) => void;
  };
};
declare global {
  interface Window {
    CrazyGames?: { SDK: SDK };
  }
}
export class Platform {
  sdk?: SDK;
  active = false;
  loading = false;
  ads = false;
  pending = false;
  constructor(
    public channel: string,
    private adTimeout = 15000,
  ) {}
  async initialize(
    onMute: (mute: boolean) => void,
    onLateReady: () => void = () => {},
  ) {
    if (this.channel === "standalone") return;
    let timer: number | undefined;
    let timedOut = false;
    try {
      const init = async () => {
        if (!window.CrazyGames) {
          const script = document.createElement("script");
          script.src = "https://sdk.crazygames.com/crazygames-sdk-v3.js";
          await new Promise<void>((resolve, reject) => {
            script.onload = () => resolve();
            script.onerror = reject;
            document.head.append(script);
          });
        }
        const sdk = window.CrazyGames?.SDK;
        if (sdk) {
          await sdk.init();
          return sdk;
        }
      };
      const initialization = init();
      const sdk = await Promise.race([
        initialization,
        new Promise<undefined>((resolve) => {
          timer = window.setTimeout(() => {
            timedOut = true;
            resolve(undefined);
          }, 2200);
        }),
      ]);
      if (timedOut)
        void initialization
          .then((ready) => {
            if (ready && ready.environment !== "disabled") onLateReady();
          })
          .catch(() => {});
      if (!sdk || sdk.environment === "disabled") return;
      this.sdk = sdk;
      onMute(Boolean(sdk.game.settings?.muteAudio));
      sdk.game.addSettingsChangeListener?.((s) => onMute(Boolean(s.muteAudio)));
      if (this.channel === "full" && sdk.ad && !sdk.game.isOfflineMode) {
        this.ads = true;
        void sdk.ad
          .hasAdblock?.()
          .then((blocked) => {
            if (blocked) this.ads = false;
          })
          .catch(() => {
            this.ads = false;
          });
      }
    } catch {
      /* offline fallback */
    } finally {
      clearTimeout(timer);
    }
  }
  call(fn: (sdk: SDK) => void) {
    try {
      if (this.sdk) fn(this.sdk);
    } catch {
      /* platform service unavailable */
    }
  }
  setLoading(value: boolean) {
    if (value === this.loading) return;
    this.loading = value;
    this.call((s) => (value ? s.game.loadingStart() : s.game.loadingStop()));
  }
  play(value: boolean) {
    if (value === this.active) return;
    this.active = value;
    this.call((s) => (value ? s.game.gameplayStart() : s.game.gameplayStop()));
  }
  happy() {
    this.call((s) => s.game.happytime());
  }
  progress(percentage: number) {
    this.call((s) => s.game.reportGameCompletedPercentage?.(percentage));
  }
  request(kind: "midgame" | "rewarded", mute: (value: boolean) => void) {
    if (!this.ads || this.pending || !this.sdk?.ad)
      return Promise.resolve(false);
    this.pending = true;
    return new Promise<boolean>((resolve) => {
      let done = false,
        started = false;
      let timer = setTimeout(() => finish(false), this.adTimeout);
      const finish = (ok: boolean) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        this.pending = false;
        if (started) mute(false);
        resolve(ok && started);
      };
      try {
        this.sdk!.ad!.requestAd(kind, {
          adStarted: () => {
            if (!done && !started) {
              started = true;
              mute(true);
              clearTimeout(timer);
              timer = setTimeout(() => finish(false), 90000);
            }
          },
          adFinished: () => finish(true),
          adError: () => finish(false),
        });
      } catch {
        finish(false);
      }
    });
  }
}
