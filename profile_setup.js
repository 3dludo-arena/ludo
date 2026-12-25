// ==========================================
// FIRST-TIME USER PROFILE, ONBOARDING & STATS
// ==========================================

(function initProfileSetup() {
    const PROFILE_KEY = "ludo_user_profile_v4";
    const ONBOARDING_KEY = "ludo_onboarding_completed_v1";

    let tempAvatar = "🧑‍🎤";

    function getSavedProfile() {
        const defaults = {
            name: "Player 1",
            avatar: "🧑‍🎤",
            level: 1,
            xp: 45,
            gems: 150,
            coins: 200,
            matchesPlayed: 0,
            wins: 0,
            losses: 0,
            lastDailyClaimTimestamp: 0
        };
        try {
            const parsed = JSON.parse(localStorage.getItem(PROFILE_KEY) || "null");
            if (!parsed) return defaults;
            return {
                ...defaults,
                ...parsed,
                matchesPlayed: Number(parsed.matchesPlayed || 0),
                wins: Number(parsed.wins || 0),
                losses: Number(parsed.losses || 0)
            };
        } catch (e) {
            return defaults;
        }
    }

    function isFirstTimeUser() {
        try {
            if (localStorage.getItem(ONBOARDING_KEY) === "true") return false;
            const savedProfile = JSON.parse(localStorage.getItem(PROFILE_KEY) || "null");
            if (savedProfile && savedProfile.name && savedProfile.name.trim() !== "" && savedProfile.name !== "player" && savedProfile.name !== "User") {
                localStorage.setItem(ONBOARDING_KEY, "true");
                return false;
            }
        } catch (e) {}
        return true;
    }

    // Remove stats bar if it was previously placed outside on the home screen
    function removeOutsideStatsBar() {
        const oldBar = document.getElementById('profile-stats-bar');
        if (oldBar) oldBar.remove();
    }

    function renderProfileStats() {
        const p = getSavedProfile();
        const playedEl = document.getElementById('ui-matches-played');
        const winsEl = document.getElementById('ui-matches-wins');
        const lossesEl = document.getElementById('ui-matches-losses');

        if (playedEl) playedEl.innerText = p.matchesPlayed;
        if (winsEl) winsEl.innerText = p.wins;
        if (lossesEl) lossesEl.innerText = p.losses;
    }

    // Inject stats box inside the Profile Modal (not on the home screen)
    function injectStatsInsideProfileModal(modalContainer) {
        if (!modalContainer) return;

        if (modalContainer.querySelector('#profile-modal-stats')) {
            renderProfileStats();
            return;
        }

        const p = getSavedProfile();
        const statsBox = document.createElement('div');
        statsBox.id = 'profile-modal-stats';
        statsBox.style.cssText = `
            display: flex;
            align-items: center;
            justify-content: space-around;
            gap: 8px;
            margin: 14px 0;
            padding: 12px 10px;
            background: rgba(15, 23, 42, 0.85);
            border: 1.5px solid rgba(56, 189, 248, 0.35);
            border-radius: 14px;
            text-align: center;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            box-sizing: border-box;
            width: 100%;
        `;

        statsBox.innerHTML = `
            <div style="flex: 1;">
                <div id="ui-matches-played" style="font-size: 18px; font-weight: 900; color: #f8fafc; line-height: 1.1;">${p.matchesPlayed}</div>
                <div style="font-size: 10px; font-weight: 800; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.4px; margin-top: 2px;">Played</div>
            </div>
            <div style="width: 1px; height: 26px; background: rgba(255,255,255,0.15);"></div>
            <div style="flex: 1;">
                <div id="ui-matches-wins" style="font-size: 18px; font-weight: 900; color: #4ade80; line-height: 1.1;">${p.wins}</div>
                <div style="font-size: 10px; font-weight: 800; color: #86efac; text-transform: uppercase; letter-spacing: 0.4px; margin-top: 2px;">Wins</div>
            </div>
            <div style="width: 1px; height: 26px; background: rgba(255,255,255,0.15);"></div>
            <div style="flex: 1;">
                <div id="ui-matches-losses" style="font-size: 18px; font-weight: 900; color: #f87171; line-height: 1.1;">${p.losses}</div>
                <div style="font-size: 10px; font-weight: 800; color: #fca5a5; text-transform: uppercase; letter-spacing: 0.4px; margin-top: 2px;">Losses</div>
            </div>
        `;

        const btn = modalContainer.querySelector('button');
        if (btn && btn.parentNode) {
            btn.parentNode.insertBefore(statsBox, btn);
        } else {
            modalContainer.appendChild(statsBox);
        }
    }

    function injectWelcomeModal() {
        if (document.getElementById('first-time-profile-modal')) return;

        const modalDiv = document.createElement('div');
        modalDiv.id = 'first-time-profile-modal';
        modalDiv.style.cssText = `
            position: fixed;
            top: 0; left: 0;
            width: 100vw; height: 100vh;
            background: rgba(3, 7, 18, 0.92);
            backdrop-filter: blur(12px);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 999999;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            padding: 16px;
            box-sizing: border-box;
        `;

        modalDiv.innerHTML = `
            <div style="background: linear-gradient(180deg, #1e293b 0%, #0f172a 100%); border: 2px solid #38bdf8; border-radius: 24px; padding: 26px 20px; width: 100%; max-width: 340px; text-align: center; box-shadow: 0 0 45px rgba(56, 189, 248, 0.35); color: #fff;">
                <div style="font-size: 42px; margin-bottom: 8px;">👑</div>
                <h2 style="font-size: 20px; font-weight: 900; color: #f8fafc; margin-bottom: 4px;">Welcome to 3D Ludo!</h2>
                <p style="font-size: 13px; color: #94a3b8; margin-bottom: 18px;">Set your profile name before playing (Welcome Bonus: 200 Coins):</p>
                
                <div style="text-align: left; margin-bottom: 14px;">
                    <label style="font-size: 11px; font-weight: 800; color: #cbd5e1; text-transform: uppercase; letter-spacing: 1px;">Choose Avatar</label>
                    <div id="onboarding-avatar-list" style="display: flex; justify-content: space-between; gap: 6px; margin-top: 6px;">
                        <span class="ob-avatar" data-emoji="🧑‍🎤" style="font-size: 24px; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; background: #1e40af; border: 2px solid #38bdf8; border-radius: 12px; cursor: pointer;">🧑‍🎤</span>
                        <span class="ob-avatar" data-emoji="🥷" style="font-size: 24px; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; background: #334155; border: 2px solid transparent; border-radius: 12px; cursor: pointer;">🥷</span>
                        <span class="ob-avatar" data-emoji="👑" style="font-size: 24px; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; background: #334155; border: 2px solid transparent; border-radius: 12px; cursor: pointer;">👑</span>
                        <span class="ob-avatar" data-emoji="🦁" style="font-size: 24px; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; background: #334155; border: 2px solid transparent; border-radius: 12px; cursor: pointer;">🦁</span>
                        <span class="ob-avatar" data-emoji="🤖" style="font-size: 24px; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; background: #334155; border: 2px solid transparent; border-radius: 12px; cursor: pointer;">🤖</span>
                    </div>
                </div>

                <div style="text-align: left; margin-bottom: 20px;">
                    <label style="font-size: 11px; font-weight: 800; color: #cbd5e1; text-transform: uppercase; letter-spacing: 1px;">Player Name</label>
                    <input type="text" id="ob-player-input" maxlength="12" placeholder="Enter your name..." style="width: 100%; box-sizing: border-box; padding: 12px 14px; margin-top: 6px; background: #020617; border: 1.5px solid #475569; border-radius: 12px; color: #fff; font-size: 15px; font-weight: 700; outline: none;">
                </div>

                <button id="ob-submit-btn" type="button" style="width: 100%; padding: 13px; font-size: 15px; font-weight: 900; border: none; border-radius: 14px; background: linear-gradient(135deg, #10b981, #059669); color: #fff; cursor: pointer; box-shadow: 0 4px 15px rgba(16, 185, 129, 0.4);">
                    START PLAYING 🚀
                </button>
            </div>
        `;

        document.body.appendChild(modalDiv);

        const avatars = modalDiv.querySelectorAll('.ob-avatar');
        avatars.forEach(el => {
            el.addEventListener('click', () => {
                avatars.forEach(a => {
                    a.style.borderColor = 'transparent';
                    a.style.background = '#334155';
                });
                el.style.borderColor = '#38bdf8';
                el.style.background = '#1e40af';
                tempAvatar = el.getAttribute('data-emoji');
            });
        });

        const submitBtn = document.getElementById('ob-submit-btn');
        const inputField = document.getElementById('ob-player-input');

        submitBtn.addEventListener('click', () => {
            const chosenName = inputField.value.trim();
            if (!chosenName) {
                alert("Please enter your name to start playing!");
                inputField.focus();
                return;
            }

            const startingCoins = 200;
            const updatedProfile = {
                name: chosenName,
                avatar: tempAvatar,
                level: 1,
                xp: 45,
                gems: 150,
                coins: startingCoins,
                matchesPlayed: 0,
                wins: 0,
                losses: 0,
                lastDailyClaimTimestamp: 0
            };

            localStorage.setItem(PROFILE_KEY, JSON.stringify(updatedProfile));
            localStorage.setItem(ONBOARDING_KEY, "true");

            const uiName = document.getElementById('ui-name');
            const uiAvatar = document.getElementById('ui-avatar');
            const uiCoins = document.getElementById('ui-coins');
            if (uiName) uiName.innerText = chosenName;
            if (uiAvatar) uiAvatar.innerText = tempAvatar;
            if (uiCoins) uiCoins.innerText = startingCoins.toLocaleString();

            renderProfileStats();
            modalDiv.remove();
        });
    }

    // Global helpers so your Profile Modal can call them when opened
    window.refreshLudoProfileStats = renderProfileStats;
    window.injectLudoStatsIntoModal = injectStatsInsideProfileModal;

    window.addEventListener('DOMContentLoaded', () => {
        removeOutsideStatsBar();
        if (isFirstTimeUser()) {
            setTimeout(injectWelcomeModal, 400);
        }
    });
})();