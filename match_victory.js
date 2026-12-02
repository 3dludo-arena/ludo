// ========================================================
// MATCH VICTORY & 100% GOOGLE ADMOB MODULE
// ========================================================

(function initMatchVictorySystem() {
    let finishedRankings = [];

    function wipeSavedMatchData() {
        try {
            Object.keys(localStorage).forEach(key => {
                if (
                    key !== 'ludo_user_profile_v4' &&
                    key !== 'ludo_onboarding_completed_v1' &&
                    !key.toLowerCase().includes('profile') &&
                    !key.toLowerCase().includes('onboarding')
                ) {
                    localStorage.removeItem(key);
                }
            });
        } catch (e) {}
    }

    function getActiveMatchPlayers() {
        const params = new URLSearchParams(window.location.search);
        const valid = ["BLUE", "GREEN", "YELLOW", "RED"];
        const playersParam = params.get('players');
        if (playersParam) {
            const list = playersParam
                .split(',')
                .map(t => t.trim().toUpperCase())
                .filter(t => valid.includes(t));
            if (list.length >= 2) return list;
        }
        const mode = params.get('mode') || '4';
        if (mode === '3') return ["BLUE", "RED", "GREEN"];
        if (mode === '4') return ["BLUE", "RED", "GREEN", "YELLOW"];
        return ["BLUE", "GREEN"];
    }

    function injectVictoryElements() {
        if (document.getElementById('victory-popup-modal')) return;

        const vicModal = document.createElement('div');
        vicModal.id = 'victory-popup-modal';
        vicModal.style.cssText = `
            display: none;
            position: fixed;
            top: 0; left: 0;
            width: 100vw; height: 100vh;
            background: rgba(2, 6, 23, 0.94);
            z-index: 999998;
            align-items: center;
            justify-content: center;
            backdrop-filter: blur(10px);
            padding: 16px;
            box-sizing: border-box;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        `;

        vicModal.innerHTML = `
            <div style="background: linear-gradient(180deg, #1e293b 0%, #0f172a 100%); border: 2px solid #f59e0b; border-radius: 24px; padding: 24px 20px; width: 100%; max-width: 350px; text-align: center; box-shadow: 0 0 50px rgba(245, 158, 11, 0.45); color: #fff;">
                <div style="font-size: 46px; margin-bottom: 4px; filter: drop-shadow(0 0 12px #f59e0b);">🏆</div>
                <h2 id="vic-main-heading" style="font-size: 22px; font-weight: 900; color: #facc15; margin-bottom: 4px; text-transform: uppercase;">MATCH FINISHED!</h2>
                <p style="font-size: 12px; color: #94a3b8; margin-bottom: 18px;">Final Match Standings</p>

                <div style="display: flex; flex-direction: column; gap: 10px; margin-bottom: 22px; text-align: left;">
                    <!-- 1st Rank -->
                    <div id="vic-row-1" style="display: flex; align-items: center; justify-content: space-between; background: rgba(245, 158, 11, 0.15); border: 1.5px solid #f59e0b; padding: 10px 14px; border-radius: 14px;">
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <span style="font-size: 22px;">🥇</span>
                            <div>
                                <div style="font-size: 10px; font-weight: 800; color: #fbbf24; text-transform: uppercase;">1st Place (Winner)</div>
                                <div id="vic-rank-1" style="font-size: 15px; font-weight: 900; color: #fff;">-</div>
                            </div>
                        </div>
                        <span id="vic-reward-badge" style="background: #10b981; color: #fff; font-size: 11px; font-weight: 900; padding: 4px 8px; border-radius: 8px;">+100 Coins</span>
                    </div>

                    <!-- 2nd Rank -->
                    <div id="vic-row-2" style="display: flex; align-items: center; justify-content: space-between; background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.12); padding: 8px 14px; border-radius: 12px;">
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <span style="font-size: 18px;">🥈</span>
                            <div>
                                <div style="font-size: 9px; font-weight: 800; color: #94a3b8; text-transform: uppercase;">2nd Place</div>
                                <div id="vic-rank-2" style="font-size: 13px; font-weight: 800; color: #e2e8f0;">-</div>
                            </div>
                        </div>
                        <span style="color: #94a3b8; font-size: 11px; font-weight: 700;">Runner Up</span>
                    </div>

                    <!-- 3rd Rank (Hidden in 2-Player matches) -->
                    <div id="vic-row-3" style="display: none; align-items: center; justify-content: space-between; background: rgba(255, 255, 255, 0.03); border: 1px solid rgba(255, 255, 255, 0.08); padding: 8px 14px; border-radius: 12px;">
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <span style="font-size: 18px;">🥉</span>
                            <div>
                                <div style="font-size: 9px; font-weight: 800; color: #64748b; text-transform: uppercase;">3rd Place</div>
                                <div id="vic-rank-3" style="font-size: 13px; font-weight: 800; color: #94a3b8;">-</div>
                            </div>
                        </div>
                        <span style="color: #64748b; font-size: 11px; font-weight: 700;">3rd Place</span>
                    </div>
                </div>

                <button id="vic-home-trigger-btn" type="button" style="background: linear-gradient(135deg, #2563eb, #1d4ed8); color: #fff; border: none; padding: 14px 20px; font-size: 14px; font-weight: 900; border-radius: 14px; cursor: pointer; width: 100%; box-shadow: 0 6px 18px rgba(37, 99, 235, 0.45); letter-spacing: 0.5px;">
                    RETURN TO LOBBY 🏠
                </button>
            </div>
        `;
        document.body.appendChild(vicModal);

        document.getElementById('vic-home-trigger-btn').addEventListener('click', handleExitWithAd);
    }

    async function handleExitWithAd() {
        wipeSavedMatchData();

        const modal = document.getElementById('victory-popup-modal');
        if (modal) modal.style.display = 'none';

        if (typeof window.showAdMobInterstitial === 'function') {
            try { await window.showAdMobInterstitial(); } catch (e) {}
        }

        window.location.href = 'index.html';
    }

    // Dynamic Finish Trigger Function
    window.showMatchEndPopup = function(winnerPlayer) {
        injectVictoryElements();
        wipeSavedMatchData();

        const winnerTeam = (winnerPlayer || "BLUE").toUpperCase();
        const params = new URLSearchParams(window.location.search);
        const myTeam = (params.get('team') || 'BLUE').toUpperCase();
        const activePlayers = getActiveMatchPlayers();

        if (!finishedRankings.includes(winnerTeam)) {
            finishedRankings.push(winnerTeam);
        }

        // Only credit +100 Coins if THIS device's player actually won
        const didIWin = (winnerTeam === myTeam);
        const rewardBadge = document.getElementById('vic-reward-badge');
        const mainHeading = document.getElementById('vic-main-heading');

        if (didIWin) {
            try {
                const PROFILE_KEY = "ludo_user_profile_v4";
                let p = JSON.parse(localStorage.getItem(PROFILE_KEY)) || {};
                p.coins = Number(p.coins || 0) + 100;
                localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
            } catch(e) {}
            if (mainHeading) mainHeading.innerText = `🏆 ${winnerTeam} WINS!`;
            if (rewardBadge) {
                rewardBadge.innerText = "+100 Coins";
                rewardBadge.style.background = "#10b981";
            }
        } else {
            if (mainHeading) mainHeading.innerText = `🏆 ${winnerTeam} WINS!`;
            if (rewardBadge) {
                rewardBadge.innerText = "WINNER";
                rewardBadge.style.background = "#f59e0b";
            }
        }

        // Build rankings strictly from activePlayers in THIS match
        const ranks = [...finishedRankings];
        for (let col of activePlayers) {
            if (!ranks.includes(col)) {
                ranks.push(col);
            }
        }

        const TEAM_COLORS = {
            BLUE: "#60a5fa",
            GREEN: "#4ade80",
            YELLOW: "#facc15",
            RED: "#f87171"
        };

        const r1El = document.getElementById('vic-rank-1');
        const r2El = document.getElementById('vic-rank-2');
        const r3El = document.getElementById('vic-rank-3');
        const row3El = document.getElementById('vic-row-3');

        r1El.innerText = ranks[0] + (ranks[0] === myTeam ? " (YOU)" : "");
        r1El.style.color = TEAM_COLORS[ranks[0]] || "#ffffff";

        if (ranks[1]) {
            r2El.innerText = ranks[1] + (ranks[1] === myTeam ? " (YOU)" : "");
            r2El.style.color = TEAM_COLORS[ranks[1]] || "#e2e8f0";
        }

        // Show 3rd row ONLY if 3 or 4 players were actually playing
        if (activePlayers.length >= 3 && ranks[2]) {
            row3El.style.display = 'flex';
            r3El.innerText = ranks[2] + (ranks[2] === myTeam ? " (YOU)" : "");
            r3El.style.color = TEAM_COLORS[ranks[2]] || "#94a3b8";
        } else {
            row3El.style.display = 'none';
        }

        document.getElementById('victory-popup-modal').style.display = 'flex';
    };

    window.addEventListener('DOMContentLoaded', injectVictoryElements);
})();