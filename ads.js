// ========================================================
// 3D LUDO ARENA - UNITY ADS ENGINE + SMART UPDATE LOGIC
// ========================================================

// Set deployment channel before building APK:
// 'direct' -> Web / Direct APK (No update popup, no GitHub redirect)
// 'indus'  -> Indus Appstore build (Redirects to Indus Appstore)
// 'amazon' -> Amazon Appstore build (Redirects to Amazon Appstore)
const APP_SOURCE = 'direct';

const STORE_UPDATE_URLS = {
    indus: 'https://www.indusappstore.com/',   // Replace with your live Indus Appstore link
    amazon: 'https://www.amazon.in/gp/mas/dl/android?p=com.shadiva.ludo' // Replace with your live package name
};

let isBannerVisible = false;
let pendingRewardCallback = null;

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
        document.getElementById('cgp-btn').onclick = () => { overlay.style.display = 'none'; };
    }
    document.getElementById('cgp-title').innerText = title;
    document.getElementById('cgp-msg').innerText = message;
    document.getElementById('cgp-btn').innerText = btnText;
    overlay.style.display = 'flex';
};

function getUnityBridge() {
    if (window.UnityBridge && typeof window.UnityBridge.showBannerAd === 'function') {
        return window.UnityBridge;
    }
    return null;
}

function applyDynamicBannerPadding(show) {
    try {
        if (!document.body) return;
        document.body.style.paddingBottom = show ? '58px' : '';
    } catch (e) {}
}

function initUnityAdsEngine() {
    const bridge = getUnityBridge();
    if (!bridge) return false;
    if (!isBannerVisible) {
        bridge.showBannerAd();
        isBannerVisible = true;
        applyDynamicBannerPadding(true);
    }
    return true;
}

window.onUnityRewardCompleted = function() {
    const bridge = getUnityBridge();
    if (bridge) {
        bridge.showBannerAd();
        isBannerVisible = true;
        applyDynamicBannerPadding(true);
    }
    if (typeof pendingRewardCallback === 'function') {
        const cb = pendingRewardCallback;
        pendingRewardCallback = null;
        cb();
    }
};

window.onUnityRewardFailed = function() {
    pendingRewardCallback = null;
    const bridge = getUnityBridge();
    if (bridge) {
        bridge.showBannerAd();
        isBannerVisible = true;
        applyDynamicBannerPadding(true);
    }
    window.showGamePopup('🎬 Ad Loading', 'Ad is loading from the server. Please try again in 5 seconds.');
};

window.showAdMobInterstitial = async function () {
    const bridge = getUnityBridge();
    if (!bridge) return false;
    try {
        bridge.hideBannerAd();
        isBannerVisible = false;
        bridge.showInterstitialAd();
        setTimeout(() => {
            if (!isBannerVisible) {
                bridge.showBannerAd();
                isBannerVisible = true;
                applyDynamicBannerPadding(true);
            }
        }, 1500);
        return true;
    } catch (e) {
        return false;
    }
};

window.showPostMatchSocialAd = function () {
    window.showAdMobInterstitial();
};

window.showAdMobRewarded = async function (onRewardEarned) {
    const bridge = getUnityBridge();
    if (!bridge) {
        window.showGamePopup('📱 App Required', 'Video ads are only available in the Android App!');
        return;
    }
    pendingRewardCallback = (typeof onRewardEarned === 'function') ? onRewardEarned : null;
    bridge.hideBannerAd();
    isBannerVisible = false;
    bridge.showRewardedAd();
};

document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href]');
    if (!link) return;
    const href = link.getAttribute('href');
    if (href && (href.includes('index.html') || href.includes('lobby'))) {
        window.showAdMobInterstitial();
    }
});

let bootAttempts = 0;
const bootPoller = setInterval(() => {
    bootAttempts++;
    const ok = initUnityAdsEngine();
    if (ok || bootAttempts >= 6) clearInterval(bootPoller);
}, 600);

window.addEventListener('load', initUnityAdsEngine);

// ========================================================
// STORE-ONLY UPDATE POPUP (DISABLED FOR DIRECT APK / WEB)
// ========================================================
(function checkAppUpdate() {
    // Disable update popup completely for direct APK / GitHub Pages users
    if (APP_SOURCE === 'direct') return;

    const storeUrl = STORE_UPDATE_URLS[APP_SOURCE];
    if (!storeUrl) return;

    setTimeout(() => {
        const isAndroidApp = !!(window.Capacitor || /wv|Android/i.test(navigator.userAgent));
        const hasNewUnityBridge = !!(window.UnityBridge && typeof window.UnityBridge.showBannerAd === 'function');

        if (isAndroidApp && !hasNewUnityBridge) {
            let overlay = document.getElementById('update-app-popup');
            if (!overlay) {
                overlay = document.createElement('div');
                overlay.id = 'update-app-popup';
                overlay.style.cssText = 'position:fixed;inset:0;background:rgba(3,7,18,0.88);backdrop-filter:blur(6px);z-index:1000000;display:flex;align-items:center;justify-content:center;padding:20px;';
                overlay.innerHTML = `
                    <div style="background:linear-gradient(180deg,#1e293b,#0f172a);border:2px solid #facc15;border-radius:20px;padding:24px 18px;max-width:330px;width:100%;text-align:center;box-shadow:0 15px 40px rgba(0,0,0,0.9);font-family:'Segoe UI',sans-serif;color:#fff;">
                        <div style="font-size:20px;font-weight:900;color:#facc15;margin-bottom:8px;">🚀 New Update Available!</div>
                        <div style="font-size:13.5px;color:#e2e8f0;line-height:1.5;margin-bottom:18px;">
                            A new version is available! Please update from the store for smoother gameplay and free reward coins. Your saved data will stay safe.
                        </div>
                        <a href="${storeUrl}" target="_blank" style="display:block;width:100%;padding:12px;border-radius:12px;background:linear-gradient(135deg,#10b981,#059669);color:#fff;font-size:15px;font-weight:800;text-decoration:none;margin-bottom:10px;box-sizing:border-box;">
                            ⬇️ Update Now
                        </a>
                        <button onclick="document.getElementById('update-app-popup').style.display='none'" style="background:transparent;border:none;color:#94a3b8;font-size:12.5px;cursor:pointer;padding:4px;">
                            Later
                        </button>
                    </div>
                `;
                document.body.appendChild(overlay);
            }
        }
    }, 2500);
})();