// ========================================================
// 3D LUDO ARENA - OPTIMIZED HIGH-MATCH ADMOB ENGINE
// ========================================================

const ADMOB_UNITS = {
    bannerId: 'ca-app-pub-8792473302147407/1351957061',
    interstitialId: 'ca-app-pub-8792473302147407/4652762037',
    rewardedId: 'ca-app-pub-8792473302147407/6272452114'
};

const USE_TEST_ADS = false;

let admobInitialized = false;
let listenersAttached = false;
let isBannerVisible = false;
let isBannerRequestInFlight = false;
let bannerRetryTimer = null;
let bannerFailCount = 0;

let isInterstitialLoaded = false;
let isInterstitialLoading = false;
let interstitialFailCount = 0;

let isRewardedLoaded = false;
let isRewardedLoading = false;
let rewardedFailCount = 0;

function getAdMobPlugin() {
    return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AdMob)
        ? window.Capacitor.Plugins.AdMob
        : null;
}

function getResponsiveBottomMargin() {
    try {
        const screenH = (window.screen && window.screen.height) ? window.screen.height : window.innerHeight;
        const navBarDiff = Math.max(0, screenH - window.innerHeight);
        if (navBarDiff > 0 && navBarDiff <= 48) return 12;
        return 4;
    } catch (e) {
        return 6;
    }
}

function applyDynamicBannerPadding(bannerHeightPx) {
    try {
        if (!document.body) return;
        const safePad = bannerHeightPx > 0 ? (bannerHeightPx + getResponsiveBottomMargin() + 4) : 0;
        document.body.style.paddingBottom = safePad > 0 ? `${safePad}px` : '';
    } catch (e) {}
}

function attachAdMobListeners(AdMob) {
    if (listenersAttached || !AdMob || typeof AdMob.addListener !== 'function') return;
    listenersAttached = true;

    AdMob.addListener('bannerAdLoaded', () => {
        isBannerVisible = true;
        isBannerRequestInFlight = false;
        bannerFailCount = 0;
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
        bannerFailCount++;
        applyDynamicBannerPadding(0);
        // Stop spamming requests if inventory is low; retry after 45s (max 3 times per page)
        if (bannerFailCount <= 3) {
            scheduleBannerRetry(45000);
        }
    });

    AdMob.addListener('interstitialAdLoaded', () => {
        isInterstitialLoaded = true;
        isInterstitialLoading = false;
        interstitialFailCount = 0;
    });

    AdMob.addListener('interstitialAdFailedToLoad', () => {
        isInterstitialLoaded = false;
        isInterstitialLoading = false;
        interstitialFailCount++;
        if (interstitialFailCount <= 2) {
            setTimeout(preloadAdMobInterstitial, 45000);
        }
    });

    AdMob.addListener('interstitialAdDismissed', () => {
        isInterstitialLoaded = false;
        isInterstitialLoading = false;
        setTimeout(preloadAdMobInterstitial, 3000);
    });

    AdMob.addListener('rewardedAdLoaded', () => {
        isRewardedLoaded = true;
        isRewardedLoading = false;
        rewardedFailCount = 0;
    });

    AdMob.addListener('rewardedAdFailedToLoad', () => {
        isRewardedLoaded = false;
        isRewardedLoading = false;
        rewardedFailCount++;
        if (rewardedFailCount <= 2) {
            setTimeout(preloadAdMobRewarded, 45000);
        }
    });

    AdMob.addListener('rewardedAdDismissed', () => {
        isRewardedLoaded = false;
        isRewardedLoading = false;
        setTimeout(preloadAdMobRewarded, 3000);
    });
}

async function initAdMobEngine() {
    const AdMob = getAdMobPlugin();
    if (!AdMob) return;

    attachAdMobListeners(AdMob);

    if (!admobInitialized) {
        try {
            await AdMob.initialize({
                requestTrackingAuthorization: false,
                testingDevices: [],
                initializeForTesting: USE_TEST_ADS
            });
        } catch (err) {}
        admobInitialized = true;
    }

    showAdMobBottomBanner();
    setTimeout(preloadAdMobInterstitial, 2500);
    setTimeout(preloadAdMobRewarded, 4500);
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
        bannerFailCount++;
        if (bannerFailCount <= 3) scheduleBannerRetry(45000);
    }
}

async function preloadAdMobInterstitial() {
    const AdMob = getAdMobPlugin();
    if (!AdMob || isInterstitialLoaded || isInterstitialLoading) return;
    isInterstitialLoading = true;
    try {
        await AdMob.prepareInterstitial({
            adId: ADMOB_UNITS.interstitialId,
            isTesting: USE_TEST_ADS
        });
    } catch (err) {
        isInterstitialLoaded = false;
        isInterstitialLoading = false;
    }
}

async function preloadAdMobRewarded() {
    const AdMob = getAdMobPlugin();
    if (!AdMob || isRewardedLoaded || isRewardedLoading) return;
    isRewardedLoading = true;
    try {
        await AdMob.prepareRewardVideoAd({
            adId: ADMOB_UNITS.rewardedId,
            isTesting: USE_TEST_ADS
        });
    } catch (err) {
        isRewardedLoaded = false;
        isRewardedLoading = false;
    }
}

window.showAdMobInterstitial = async function () {
    const AdMob = getAdMobPlugin();
    if (!AdMob) return false;
    try {
        if (isInterstitialLoaded) {
            await AdMob.showInterstitial();
            isInterstitialLoaded = false;
            setTimeout(preloadAdMobInterstitial, 3000);
            return true;
        } else {
            preloadAdMobInterstitial();
        }
    } catch (err) {
        isInterstitialLoaded = false;
        isInterstitialLoading = false;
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
        if (isRewardedLoaded) {
            const rewardItem = await AdMob.showRewardVideoAd();
            isRewardedLoaded = false;
            setTimeout(preloadAdMobRewarded, 3000);
            if (rewardItem && typeof onRewardEarned === 'function') onRewardEarned();
            return;
        } else {
            preloadAdMobRewarded();
        }
    } catch (err) {
        isRewardedLoaded = false;
        isRewardedLoading = false;
    }
    // Fallback to Interstitial if rewarded isn't ready yet
    const shown = await window.showAdMobInterstitial();
    if (shown && typeof onRewardEarned === 'function') {
        onRewardEarned();
    } else {
        alert('Ad abhi load ho rahi hai, 5 second baad dubara try karein!');
    }
};

document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !isBannerVisible && bannerFailCount <= 3) {
        isBannerRequestInFlight = false;
        showAdMobBottomBanner();
    }
});

document.addEventListener('deviceready', initAdMobEngine);
window.addEventListener('load', () => {
    setTimeout(initAdMobEngine, 800);
});