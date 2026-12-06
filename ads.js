// ========================================================
// 3D LUDO ARENA - STABLE BANNER + HIGH-FILL ADMOB ENGINE
// ========================================================

const ADMOB_UNITS = {
    bannerId: 'ca-app-pub-8792473302147407/1351957061',
    interstitialId: 'ca-app-pub-8792473302147407/4652762037',
    rewardedId: 'ca-app-pub-8792473302147407/6272452114'
};

const USE_TEST_ADS = false;

let admobInitialized = false;
let isBannerVisible = false;
let isBannerRequestInFlight = false;
let bannerRetryTimer = null;
let isInterstitialLoaded = false;
let isRewardedLoaded = false;

function getAdMobPlugin() {
    return window.Capacitor && window.Capacitor.Plugins ? window.Capacitor.Plugins.AdMob : null;
}

function getResponsiveBottomMargin() {
    try {
        const navBarDiff = Math.max(0, (window.screen && window.screen.height ? window.screen.height : window.innerHeight) - window.innerHeight);
        if (navBarDiff > 0 && navBarDiff <= 48) return 14;
        return 4;
    } catch (e) {
        return 10;
    }
}

function applyDynamicBannerPadding(bannerHeightPx) {
    try {
        if (!document.body) return;
        const safePad = bannerHeightPx > 0 ? (bannerHeightPx + getResponsiveBottomMargin() + 4) : 0;
        document.body.style.paddingBottom = safePad > 0 ? `${safePad}px` : '';
    } catch (e) {}
}

async function initAdMobEngine() {
    const AdMob = getAdMobPlugin();
    if (!AdMob) return;

    try {
        if (!admobInitialized) {
            await AdMob.initialize({
                requestTrackingAuthorization: false,
                testingDevices: [],
                initializeForTesting: USE_TEST_ADS
            });
            admobInitialized = true;

            if (AdMob.addListener) {
                AdMob.addListener('bannerAdLoaded', () => {
                    isBannerVisible = true;
                    isBannerRequestInFlight = false;
                    if (bannerRetryTimer) clearTimeout(bannerRetryTimer);
                });

                AdMob.addListener('bannerAdSizeChanged', (info) => {
                    if (info && typeof info.height === 'number') {
                        applyDynamicBannerPadding(info.height);
                    }
                });

                AdMob.addListener('bannerAdFailedToLoad', () => {
                    isBannerVisible = false;
                    isBannerRequestInFlight = false;
                    applyDynamicBannerPadding(0);
                    scheduleBannerRetry(12000);
                });
            }
        }

        await showAdMobBottomBanner();
        preloadAdMobInterstitial();
        preloadAdMobRewarded();
    } catch (err) {
        isBannerRequestInFlight = false;
        scheduleBannerRetry(12000);
    }
}

function scheduleBannerRetry(delayMs) {
    if (bannerRetryTimer) clearTimeout(bannerRetryTimer);
    bannerRetryTimer = setTimeout(() => {
        if (!document.hidden && !isBannerVisible) {
            isBannerRequestInFlight = false;
            showAdMobBottomBanner();
        }
    }, delayMs);
}

async function showAdMobBottomBanner() {
    const AdMob = getAdMobPlugin();
    if (!AdMob || isBannerRequestInFlight || isBannerVisible) return;

    isBannerRequestInFlight = true;
    const dynamicMargin = getResponsiveBottomMargin();

    try {
        await AdMob.showBanner({
            adId: ADMOB_UNITS.bannerId,
            adSize: 'ADAPTIVE_BANNER',
            position: 'BOTTOM_CENTER',
            margin: dynamicMargin,
            isTesting: USE_TEST_ADS
        });
    } catch (err) {
        isBannerVisible = false;
        isBannerRequestInFlight = false;
        scheduleBannerRetry(12000);
    }
}

async function preloadAdMobInterstitial() {
    const AdMob = getAdMobPlugin();
    if (!AdMob || isInterstitialLoaded) return;
    try {
        await AdMob.prepareInterstitial({ adId: ADMOB_UNITS.interstitialId, isTesting: USE_TEST_ADS });
        isInterstitialLoaded = true;
    } catch (err) {
        isInterstitialLoaded = false;
        setTimeout(preloadAdMobInterstitial, 15000);
    }
}

async function preloadAdMobRewarded() {
    const AdMob = getAdMobPlugin();
    if (!AdMob || isRewardedLoaded) return;
    try {
        await AdMob.prepareRewardVideoAd({ adId: ADMOB_UNITS.rewardedId, isTesting: USE_TEST_ADS });
        isRewardedLoaded = true;
    } catch (err) {
        isRewardedLoaded = false;
        setTimeout(preloadAdMobRewarded, 15000);
    }
}

window.showAdMobInterstitial = async function () {
    const AdMob = getAdMobPlugin();
    if (!AdMob) return false;
    try {
        if (!isInterstitialLoaded) await preloadAdMobInterstitial();
        if (isInterstitialLoaded) {
            await AdMob.showInterstitial();
            isInterstitialLoaded = false;
            setTimeout(preloadAdMobInterstitial, 3000);
            return true;
        }
    } catch (err) {
        isInterstitialLoaded = false;
        setTimeout(preloadAdMobInterstitial, 10000);
    }
    return false;
};

window.showPostMatchSocialAd = function () {
    window.showAdMobInterstitial();
};

window.showAdMobRewarded = async function (onRewardEarned) {
    const AdMob = getAdMobPlugin();
    if (!AdMob) {
        if (typeof onRewardEarned === 'function') onRewardEarned();
        return;
    }
    try {
        if (!isRewardedLoaded) await preloadAdMobRewarded();
        const rewardItem = await AdMob.showRewardVideoAd();
        isRewardedLoaded = false;
        setTimeout(preloadAdMobRewarded, 3000);
        if (rewardItem && typeof onRewardEarned === 'function') onRewardEarned();
    } catch (err) {
        isRewardedLoaded = false;
        setTimeout(preloadAdMobRewarded, 10000);
        await window.showAdMobInterstitial();
        if (typeof onRewardEarned === 'function') onRewardEarned();
    }
};

document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !isBannerVisible) {
        isBannerRequestInFlight = false;
        showAdMobBottomBanner();
    }
});

document.addEventListener('deviceready', initAdMobEngine);
window.addEventListener('load', () => { setTimeout(initAdMobEngine, 700); });