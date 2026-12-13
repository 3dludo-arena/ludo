// ========================================================
// 3D LUDO ARENA - UNITY ADS ENGINE + AUTO-UPDATE POPUP
// ========================================================

let isBannerVisible = false;
let pendingRewardCallback = null;
let pendingInterstitialCallback = null;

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

// Callbacks triggered from MainActivity.java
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
    window.showGamePopup('🎬 Ad Loading', 'Ad server se load ho rahi hai, 5 second baad dubara click karein.');
};

// Keep exact same global function names so other game files don't break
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
        window.showGamePopup('📱 App Required', 'Video Ad sirf Android App me chalti hai!');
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
// AUTO-UPDATE POPUP FOR OLD APK USERS (v1.3 & BELOW)
// ========================================================
(function checkAppUpdate() {
    const APK_DOWNLOAD_URL = 'https://github.com/3dludo-arena/ludo/releases/latest';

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
                        <div style="font-size:20px;font-weight:900;color:#facc15;margin-bottom:8px;">🚀 New Update v1.4!</div>
                        <div style="font-size:13.5px;color:#e2e8f0;line-height:1.5;margin-bottom:18px;">
                            Naya version aa gaya hai! Smooth gameplay aur Free Reward Coins ke liye abhi update karein. (Purana data safe rahega)
                        </div>
                        <a href="${APK_DOWNLOAD_URL}" target="_blank" style="display:block;width:100%;padding:12px;border-radius:12px;background:linear-gradient(135deg,#10b981,#059669);color:#fff;font-size:15px;font-weight:800;text-decoration:none;margin-bottom:10px;box-sizing:border-box;">
                            ⬇️ Update Now
                        </a>
                        <button onclick="document.getElementById('update-app-popup').style.display='none'" style="background:transparent;border:none;color:#94a3b8;font-size:12.5px;cursor:pointer;padding:4px;">
                            Baad me karenge
                        </button>
                    </div>
                `;
                document.body.appendChild(overlay);
            }
        }
    }, 2500);
})();