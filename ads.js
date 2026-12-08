// ========================================================
// 3D LUDO ARENA - FIXED REWARDED & INTERSTITIAL ADMOB ENGINE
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
let pendingRewardCallback = null;
let rewardGrantedFlag = false;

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
        showAdMobBottomBanner();
        setTimeout(preloadAdMobInterstitial, 3000);
    });

    // Rewarded Video Listeners (supports both Capacitor AdMob v5/v6 event names)
    const onRewardLoaded = () => {
        isRewardedLoaded = true;
        isRewardedLoading = false;
        rewardedFailCount = 0;
    };
    const onRewardFailed = () => {
        isRewardedLoaded = false;
        isRewardedLoading = false;
        rewardedFailCount++;
        showAdMobBottomBanner();
        if (rewardedFailCount <= 3) {
            setTimeout(preloadAdMobRewarded, 25000);
        }
    };
    const onRewardEarnedEvent = () => {
        rewardGrantedFlag = true;
    };
    const onRewardDismissed = () => {
        isRewardedLoaded = false;
        isRewardedLoading = false;
        showAdMobBottomBanner();
        if (rewardGrantedFlag && typeof pendingRewardCallback === 'function') {
            const cb = pendingRewardCallback;
            pendingRewardCallback = null;
            rewardGrantedFlag = false;
            cb();
        } else {
            pendingRewardCallback = null;
            rewardGrantedFlag = false;
        }
        setTimeout(preloadAdMobRewarded, 3000);
    };

    AdMob.addListener('rewardedVideoAdLoaded', onRewardLoaded);
    AdMob.addListener('rewardedAdLoaded', onRewardLoaded);

    AdMob.addListener('rewardedVideoAdFailedToLoad', onRewardFailed);
    AdMob.addListener('rewardedAdFailedToLoad', onRewardFailed);

    AdMob.addListener('rewardedVideoAdReward', onRewardEarnedEvent);
    AdMob.addListener('onRewardedVideoAdReward', onRewardEarnedEvent);

    AdMob.addListener('rewardedVideoAdDismissed', onRewardDismissed);
    AdMob.addListener('rewardedAdDismissed', onRewardDismissed);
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
    setTimeout(preloadAdMobInterstitial, 2000);
    setTimeout(preloadAdMobRewarded, 3500);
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

async function hideBannerTemporarily(AdMob) {
    try {
        if (AdMob && isBannerVisible && typeof AdMob.hideBanner === 'function') {
            await AdMob.hideBanner();
            isBannerVisible = false;
        }
    } catch (e) {}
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
            await hideBannerTemporarily(AdMob);
            await AdMob.showInterstitial();
            isInterstitialLoaded = false;
            return true;
        } else {
            preloadAdMobInterstitial();
        }
    } catch (err) {
        isInterstitialLoaded = false;
        isInterstitialLoading = false;
        showAdMobBottomBanner();
    }
    return false;
};

window.showPostMatchSocialAd = function () {
    window.showAdMobInterstitial();
};

window.showAdMobRewarded = async function (onRewardEarned) {
    const AdMob = getAdMobPlugin();
    if (!AdMob) {
        alert('AdMob sirf Android App me kaam karta hai!');
        return;
    }

    if (!isRewardedLoaded) {
        preloadAdMobRewarded();
        alert('🎬 Video Ad abhi load ho rahi hai, 5 second baad dubara click karein!');
        return;
    }

    try {
        rewardGrantedFlag = false;
        pendingRewardCallback = (typeof onRewardEarned === 'function') ? onRewardEarned : null;

        await hideBannerTemporarily(AdMob);
        const result = await AdMob.showRewardVideoAd();
        isRewardedLoaded = false;

        // If plugin resolves with reward object directly after video completes
        if (result && (result.type || result.amount) && pendingRewardCallback) {
            const cb = pendingRewardCallback;
            pendingRewardCallback = null;
            rewardGrantedFlag = false;
            cb();
        }
    } catch (err) {
        isRewardedLoaded = false;
        isRewardedLoading = false;
        pendingRewardCallback = null;
        rewardGrantedFlag = false;
        showAdMobBottomBanner();
        setTimeout(preloadAdMobRewarded, 10000);
        alert('Video Ad load nahi ho payi, thodi der baad try karein.');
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