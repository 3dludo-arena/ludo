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
let isInterstitialLoaded = false;
let isRewardedLoaded = false;

function getAdMobPlugin() {
    return window.Capacitor && window.Capacitor.Plugins ? window.Capacitor.Plugins.AdMob : null;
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
                    if (bannerRetryTimer) clearTimeout(bannerRetryTimer);
                });
                AdMob.addListener('bannerAdFailedToLoad', () => {
                    isBannerLoaded = false;
                    isBannerRequestInFlight = false;
                    scheduleBannerRetry(5000);
                });
            }
        }

        await showAdMobBottomBanner();
        preloadAdMobInterstitial();
        preloadAdMobRewarded();
    } catch (err) {
        isBannerRequestInFlight = false;
        scheduleBannerRetry(5000);
    }
}

function scheduleBannerRetry(delayMs) {
    if (bannerRetryTimer) clearTimeout(bannerRetryTimer);
    bannerRetryTimer = setTimeout(() => {
        if (!document.hidden && !isBannerLoaded) {
            showAdMobBottomBanner();
        }
    }, delayMs);
}

async function showAdMobBottomBanner() {
    const AdMob = getAdMobPlugin();
    if (!AdMob || isBannerLoaded || isBannerRequestInFlight) return;

    isBannerRequestInFlight = true;
    try {
        await AdMob.showBanner({
            adId: ADMOB_UNITS.bannerId,
            adSize: 'ADAPTIVE_BANNER',
            position: 'BOTTOM_CENTER',
            margin: 16,
            isTesting: USE_TEST_ADS
        });
        // Backup retry if bannerAdLoaded does not fire within 6s
        scheduleBannerRetry(6000);
    } catch (err) {
        isBannerLoaded = false;
        isBannerRequestInFlight = false;
        scheduleBannerRetry(5000);
    }
}

async function preloadAdMobInterstitial() {
    const AdMob = getAdMobPlugin();
    if (!AdMob || isInterstitialLoaded) return;
    try {
        await AdMob.prepareInterstitial({ adId: ADMOB_UNITS.interstitialId, isTesting: USE_TEST_ADS });
        isInterstitialLoaded = true;
    } catch (err) { isInterstitialLoaded = false; }
}

async function preloadAdMobRewarded() {
    const AdMob = getAdMobPlugin();
    if (!AdMob || isRewardedLoaded) return;
    try {
        await AdMob.prepareRewardVideoAd({ adId: ADMOB_UNITS.rewardedId, isTesting: USE_TEST_ADS });
        isRewardedLoaded = true;
    } catch (err) { isRewardedLoaded = false; }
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
    } catch (err) { isInterstitialLoaded = false; }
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
        await window.showAdMobInterstitial();
        if (typeof onRewardEarned === 'function') onRewardEarned();
    }
};

document.addEventListener('deviceready', initAdMobEngine);
window.addEventListener('load', () => { setTimeout(initAdMobEngine, 800); });