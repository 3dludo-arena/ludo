// ========================================================
// 3D LUDO ARENA - UNIVERSAL RESPONSIVE ADMOB & AUTOFILL
// ========================================================

const ADMOB_UNITS = {
    bannerId: 'ca-app-pub-8792473302147407/1351957061',
    interstitialId: 'ca-app-pub-8792473302147407/4652762037',
    rewardedId: 'ca-app-pub-8792473302147407/6272452114'
};

const USE_TEST_ADS = false;

let admobInitialized = false;
let isBannerLoaded = false;
let isBannerRequestInFlight = false;
let bannerRetryTimer = null;
let bannerAttemptCount = 0;
let isInterstitialLoaded = false;
let isRewardedLoaded = false;

function getAdMobPlugin() {
    return window.Capacitor && window.Capacitor.Plugins ? window.Capacitor.Plugins.AdMob : null;
}

// Auto-calculate safe bottom margin for Gesture Bar vs 3-Button Nav on any Android phone
function getResponsiveBottomMargin() {
    try {
        const navBarDiff = Math.max(0, (window.screen && window.screen.height ? window.screen.height : window.innerHeight) - window.innerHeight);
        // If phone uses gesture navigation bar (small diff), keep 14px safe offset; if 3-button nav handles inset, keep 4px
        if (navBarDiff > 0 && navBarDiff <= 48) {
            return 14;
        }
        return 4;
    } catch (e) {
        return 10;
    }
}

// Adjust page bottom space dynamically so banner never covers game buttons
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
                    isBannerLoaded = true;
                    isBannerRequestInFlight = false;
                    bannerAttemptCount = 0;
                    if (bannerRetryTimer) clearTimeout(bannerRetryTimer);
                });

                AdMob.addListener('bannerAdSizeChanged', (info) => {
                    if (info && typeof info.height === 'number') {
                        applyDynamicBannerPadding(info.height);
                    }
                });

                AdMob.addListener('bannerAdFailedToLoad', () => {
                    isBannerLoaded = false;
                    isBannerRequestInFlight = false;
                    applyDynamicBannerPadding(0);
                    scheduleBannerAutofill(5000);
                });
            }
        }

        await showAdMobBottomBanner();
        preloadAdMobInterstitial();
        preloadAdMobRewarded();
    } catch (err) {
        isBannerRequestInFlight = false;
        scheduleBannerAutofill(5000);
    }
}

function scheduleBannerAutofill(delayMs) {
    if (bannerRetryTimer) clearTimeout(bannerRetryTimer);
    bannerRetryTimer = setTimeout(() => {
        if (!document.hidden && !isBannerLoaded) {
            isBannerRequestInFlight = false;
            showAdMobBottomBanner();
        }
    }, delayMs);
}

async function showAdMobBottomBanner() {
    const AdMob = getAdMobPlugin();
    if (!AdMob || isBannerLoaded || isBannerRequestInFlight) return;

    isBannerRequestInFlight = true;
    bannerAttemptCount += 1;

    // Rotate between ADAPTIVE_BANNER and standard BANNER on retries to maximize fill rate
    const chosenSize = (bannerAttemptCount % 2 === 1) ? 'ADAPTIVE_BANNER' : 'BANNER';
    const dynamicMargin = getResponsiveBottomMargin();

    try {
        await AdMob.showBanner({
            adId: ADMOB_UNITS.bannerId,
            adSize: chosenSize,
            position: 'BOTTOM_CENTER',
            margin: dynamicMargin,
            isTesting: USE_TEST_ADS
        });
        // Autofill watchdog: if neither Loaded nor Failed fires in 7s, retry cleanly
        scheduleBannerAutofill(7000);
    } catch (err) {
        isBannerLoaded = false;
        isBannerRequestInFlight = false;
        scheduleBannerAutofill(5000);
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
        setTimeout(preloadAdMobInterstitial, 8000);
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
        setTimeout(preloadAdMobRewarded, 8000);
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
            setTimeout(preloadAdMobInterstitial, 2000);
            return true;
        }
    } catch (err) {
        isInterstitialLoaded = false;
        setTimeout(preloadAdMobInterstitial, 4000);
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
        setTimeout(preloadAdMobRewarded, 2000);
        if (rewardItem && typeof onRewardEarned === 'function') onRewardEarned();
    } catch (err) {
        isRewardedLoaded = false;
        setTimeout(preloadAdMobRewarded, 4000);
        await window.showAdMobInterstitial();
        if (typeof onRewardEarned === 'function') onRewardEarned();
    }
};

// Re-trigger autofill when user returns to app from background
document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !isBannerLoaded) {
        isBannerRequestInFlight = false;
        showAdMobBottomBanner();
    }
});

document.addEventListener('deviceready', initAdMobEngine);
window.addEventListener('load', () => { setTimeout(initAdMobEngine, 700); });