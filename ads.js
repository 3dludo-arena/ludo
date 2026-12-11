// ========================================================
// 3D LUDO ARENA - HIGH-FILL ADMOB ENGINE (BANNER + REWARD + INTERSTITIAL)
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

let isInterstitialLoaded = false;
let isInterstitialLoading = false;
let pendingInterstitialRewardCb = null;

let isRewardedLoaded = false;
let isRewardedLoading = false;
let pendingRewardCallback = null;
let rewardGrantedFlag = false;

window.showGamePopup = function(title, message, btnText = 'OK') {
    let overlay = document.getElementById('custom-game-popup');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'custom-game-popup';
        overlay.style.cssText = 'position:fixed;inset:0;background:rgba(3,7,18,0.82);backdrop-filter:blur(6px);z-index:999999;display:flex;align-items:center;justify-content:center;padding:20px;';
        overlay.innerHTML = `
            <div style="background:linear-gradient(180deg,#1e293b,#0f172a);border:2px solid #facc15;border-radius:20px;padding:22px 18px;max-width:320px;width:100%;text-align:center;box-shadow:0 15px 40px rgba(0,0,0,0.85);font-family:'Segoe UI',sans-serif;color:#fff;">
                <div id="cgp-title" style="font-size:18px;font-weight:900;color:#facc15;margin-bottom:8px;"></div>
                <div id="cgp-msg" style="font-size:13.5px;color:#e2e8f0;line-height:1.45;margin-bottom:18px;"></div>
                <button id="cgp-btn" style="width:100%;padding:11px;border:none;border-radius:12px;background:linear-gradient(135deg,#10b981,#059669);color:#fff;font-size:14px;font-weight:800;cursor:pointer;"></button>
            </div>
        `;
        document.body.appendChild(overlay);
        document.getElementById('cgp-btn').onclick = () => {
            overlay.style.display = 'none';
        };
    }
    document.getElementById('cgp-title').innerText = title;
    document.getElementById('cgp-msg').innerText = message;
    document.getElementById('cgp-btn').innerText = btnText;
    overlay.style.display = 'flex';
};

function getAdMobPlugin() {
    try {
        if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AdMob) {
            return window.Capacitor.Plugins.AdMob;
        }
        if (window.AdMob) return window.AdMob;
        if (window.Capacitor && typeof window.Capacitor.registerPlugin === 'function') {
            return window.Capacitor.registerPlugin('AdMob');
        }
    } catch (e) {}
    return null;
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
        applyDynamicBannerPadding(52);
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
        scheduleBannerRetry(10000);
    });

    AdMob.addListener('interstitialAdLoaded', () => {
        isInterstitialLoaded = true;
        isInterstitialLoading = false;
    });

    AdMob.addListener('interstitialAdFailedToLoad', () => {
        isInterstitialLoaded = false;
        isInterstitialLoading = false;
        pendingInterstitialRewardCb = null;
        setTimeout(preloadAdMobInterstitial, 8000);
    });

    AdMob.addListener('interstitialAdDismissed', () => {
        isInterstitialLoaded = false;
        isInterstitialLoading = false;
        showAdMobBottomBanner();
        if (typeof pendingInterstitialRewardCb === 'function') {
            const cb = pendingInterstitialRewardCb;
            pendingInterstitialRewardCb = null;
            cb();
        }
        setTimeout(preloadAdMobInterstitial, 1500);
    });

    const onRewardLoaded = () => {
        isRewardedLoaded = true;
        isRewardedLoading = false;
    };
    const onRewardFailed = () => {
        isRewardedLoaded = false;
        isRewardedLoading = false;
        showAdMobBottomBanner();
        setTimeout(preloadAdMobRewarded, 10000);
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
        setTimeout(preloadAdMobRewarded, 2000);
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
    if (!AdMob) return false;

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
    setTimeout(preloadAdMobInterstitial, 800);
    setTimeout(preloadAdMobRewarded, 1500);
    return true;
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
            adSize: 'BANNER',
            position: 'BOTTOM_CENTER',
            margin: dynamicMargin,
            isTesting: USE_TEST_ADS
        });
        isBannerVisible = true;
        isBannerRequestInFlight = false;
    } catch (err) {
        isBannerVisible = false;
        isBannerRequestInFlight = false;
        scheduleBannerRetry(10000);
    }
}

async function preloadAdMobInterstitial() {
    const AdMob = getAdMobPlugin();
    if (!AdMob || isInterstitialLoaded || isInterstitialLoading) return isInterstitialLoaded;
    isInterstitialLoading = true;
    try {
        await AdMob.prepareInterstitial({
            adId: ADMOB_UNITS.interstitialId,
            isTesting: USE_TEST_ADS
        });
        isInterstitialLoaded = true;
        isInterstitialLoading = false;
        return true;
    } catch (err) {
        isInterstitialLoaded = false;
        isInterstitialLoading = false;
        return false;
    }
}

async function preloadAdMobRewarded() {
    const AdMob = getAdMobPlugin();
    if (!AdMob || isRewardedLoaded || isRewardedLoading) return isRewardedLoaded;
    isRewardedLoading = true;
    try {
        await AdMob.prepareRewardVideoAd({
            adId: ADMOB_UNITS.rewardedId,
            isTesting: USE_TEST_ADS
        });
        isRewardedLoaded = true;
        isRewardedLoading = false;
        return true;
    } catch (err) {
        isRewardedLoaded = false;
        isRewardedLoading = false;
        return false;
    }
}

window.showAdMobInterstitial = async function () {
    const AdMob = getAdMobPlugin();
    if (!AdMob) return false;
    try {
        if (!isInterstitialLoaded) {
            await preloadAdMobInterstitial();
        }
        if (isInterstitialLoaded) {
            await hideBannerTemporarily(AdMob);
            await AdMob.showInterstitial();
            isInterstitialLoaded = false;
            return true;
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

// Helper to wait up to maxMs until either Rewarded or Interstitial becomes ready
function waitForAnyAdReady(maxMs = 2500) {
    return new Promise((resolve) => {
        const start = Date.now();
        const check = setInterval(() => {
            if (isRewardedLoaded || isInterstitialLoaded) {
                clearInterval(check);
                resolve(true);
            } else if (Date.now() - start >= maxMs) {
                clearInterval(check);
                resolve(false);
            }
        }, 200);
    });
}

window.showAdMobRewarded = async function (onRewardEarned) {
    const AdMob = getAdMobPlugin();
    if (!AdMob) {
        window.showGamePopup('📱 App Required', 'Video Ad sirf Android App me chalti hai!');
        return;
    }

    // Trigger both preloads if neither is ready yet
    if (!isRewardedLoaded && !isInterstitialLoaded) {
        preloadAdMobRewarded();
        preloadAdMobInterstitial();
        await waitForAnyAdReady(2500);
    }

    // 1. Try Rewarded Video First
    if (isRewardedLoaded) {
        try {
            rewardGrantedFlag = false;
            pendingRewardCallback = (typeof onRewardEarned === 'function') ? onRewardEarned : null;
            await hideBannerTemporarily(AdMob);
            const result = await AdMob.showRewardVideoAd();
            isRewardedLoaded = false;
            if (result && (result.type || result.amount) && pendingRewardCallback) {
                const cb = pendingRewardCallback;
                pendingRewardCallback = null;
                rewardGrantedFlag = false;
                cb();
            }
            return;
        } catch (err) {
            isRewardedLoaded = false;
            isRewardedLoading = false;
            pendingRewardCallback = null;
            rewardGrantedFlag = false;
        }
    }

    // 2. Fallback to Interstitial Ad (which is already working reliably)
    if (isInterstitialLoaded) {
        try {
            pendingInterstitialRewardCb = (typeof onRewardEarned === 'function') ? onRewardEarned : null;
            await hideBannerTemporarily(AdMob);
            await AdMob.showInterstitial();
            isInterstitialLoaded = false;
            return;
        } catch (err) {
            isInterstitialLoaded = false;
            isInterstitialLoading = false;
            pendingInterstitialRewardCb = null;
            showAdMobBottomBanner();
        }
    }

    window.showGamePopup('🎬 Ad Loading', 'Ad server se load ho rahi hai, 5 second baad dubara click karein.');
};

document.addEventListener('click', async (e) => {
    const link = e.target.closest('a[href]');
    if (!link) return;
    const href = link.getAttribute('href');
    if (href && (href.includes('index.html') || href.includes('lobby')) && isInterstitialLoaded) {
        e.preventDefault();
        await window.showAdMobInterstitial();
        window.location.href = href;
    }
});

let bootAttempts = 0;
const bootPoller = setInterval(async () => {
    bootAttempts++;
    const ok = await initAdMobEngine();
    if (ok || bootAttempts >= 10) {
        clearInterval(bootPoller);
    }
}, 500);

document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !isBannerVisible) {
        isBannerRequestInFlight = false;
        showAdMobBottomBanner();
    }
});

document.addEventListener('deviceready', initAdMobEngine);
window.addEventListener('load', initAdMobEngine);