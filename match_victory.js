// ========================================================
// MATCH VICTORY, PLAYER NAMES, STATS, 50-COIN ENTRY & RANK REWARDS
// ========================================================

(function initMatchVictorySystem() {
    let finishedRankings = [];
    const PROFILE_KEY = "ludo_user_profile_v4";
    const ENTRY_PAID_KEY = "ludo_entry_paid_50_v1";
    const ROSTER_KEY = "ludo_match_roster_v1";

    function wipeSavedMatchData() {
        try {
            Object.keys(localStorage).forEach(key => {
                if (
                    key !== PROFILE_KEY &&
                    key !== 'ludo_onboarding_completed_v1' &&
                    key !== ROSTER_KEY &&
                    !key.toLowerCase().includes('profile') &&
                    !key.toLowerCase().includes('onboarding')
                ) {
                    localStorage.removeItem(key);
                }
            });
        } catch (e) {}
    }

    function getMyProfile() {
        const defaults = {
            name: "Player 1",
            avatar: "🧑‍🎤",
            coins: 200,
            matchesPlayed: 0,
            wins: 0,
            losses: 0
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
        const mode = (params.get('mode') || '').toLowerCase();
        if (mode === '2') return ["BLUE", "GREEN"];
        if (mode === '3') return ["BLUE", "RED", "GREEN"];
        if (mode === '4') return ["BLUE", "RED", "GREEN", "YELLOW"];
        if (mode === 'ai' || params.get('bot')) {
            const myT = (params.get('team') || 'BLUE').toUpperCase();
            const oppT = (params.get('bot') || (myT === 'BLUE' ? 'GREEN' : 'BLUE')).toUpperCase();
            return [myT, oppT];
        }
        return ["BLUE", "GREEN"];
    }

    function getPrizeTable(playerCount) {
        if (playerCount === 4) return [200, 125, 75, 0];
        if (playerCount === 3) return [100, 50, 0];
        return [100, 0];
    }

    function ensureEntryDeducted() {
        try {
            if (localStorage.getItem(ENTRY_PAID_KEY) === "50") return;
            const p = getMyProfile();
            p.coins = Math.max(0, Number(p.coins || 0) - 50);
            localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
            localStorage.setItem(ENTRY_PAID_KEY, "50");
        } catch (e) {}
    }

    function isColorWord(str) {
        const s = String(str || '').trim().toUpperCase();
        return s === 'BLUE' || s === 'GREEN' || s === 'YELLOW' || s === 'RED';
    }

    function getPlayerRoster(myTeam, activePlayers) {
        const me = getMyProfile();
        const params = new URLSearchParams(window.location.search);
        const mode = (params.get('mode') || '').toLowerCase();
        const botParam = (params.get('bot') || '').toUpperCase();

        let storedRoster = {};
        try { storedRoster = JSON.parse(localStorage.getItem(ROSTER_KEY) || "{}"); } catch (e) {}
        const liveMap = window.matchPlayersMap || {};

        const roster = {};
        activePlayers.forEach((team, idx) => {
            const liveEntry = liveMap[team];
            const storedEntry = storedRoster[team];

            if (liveEntry && liveEntry.name && !isColorWord(liveEntry.name)) {
                roster[team] = { name: liveEntry.name.trim(), avatar: liveEntry.avatar || "🥷" };
            } else if (storedEntry && storedEntry.name && !isColorWord(storedEntry.name)) {
                roster[team] = { name: storedEntry.name.trim(), avatar: storedEntry.avatar || "🥷" };
            } else if (mode === 'ai' || team === botParam) {
                roster[team] = (team === myTeam)
                    ? { name: me.name || "Player 1", avatar: me.avatar || "🧑‍🎤" }
                    : { name: "Computer", avatar: "🤖" };
            } else if (mode === '2' || mode === '3' || mode === '4') {
                roster[team] = (team === myTeam || idx === 0)
                    ? { name: me.name || "Player 1", avatar: me.avatar || "🧑‍🎤" }
                    : { name: `Player ${idx + 1}`, avatar: "🥷" };
            } else if (team === myTeam) {
                roster[team] = { name: me.name || "Player 1", avatar: me.avatar || "🧑‍🎤" };
            } else {
                roster[team] = { name: `Player ${idx + 1}`, avatar: "🥷" };
            }
        });

        return roster;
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
            <div style="background: linear-gradient(180deg, #1e293b 0%, #0f172a 100%); border: 2px solid #f59e0b; border-radius: 24px; padding: 22px 18px; width: 100%; max-width: 365px; text-align: center; box-shadow: 0 0 50px rgba(245, 158, 11, 0.45); color: #fff;">
                <div id="vic-top-icon" style="font-size: 46px; margin-bottom: 4px; filter: drop-shadow(0 0 12px #f59e0b);">🏆</div>
                <h2 id="vic-main-heading" style="font-size: 21px; font-weight: 900; color: #facc15; margin-bottom: 3px; text-transform: uppercase;">MATCH FINISHED!</h2>
                <p id="vic-sub-summary" style="font-size: 12px; color: #cbd5e1; font-weight: 700; margin-bottom: 16px;">Final Match Results</p>

                <div style="display: flex; flex-direction: column; gap: 9px; margin-bottom: 20px; text-align: left;">
                    <div id="vic-row-1" style="display: flex; align-items: center; justify-content: space-between; background: rgba(16, 185, 129, 0.16); border: 1.5px solid #10b981; padding: 10px 12px; border-radius: 14px;">
                        <div style="display: flex; align-items: center; gap: 9px; min-width: 0;">
                            <span style="font-size: 22px; flex-shrink: 0;">🥇</span>
                            <span id="vic-av-1" style="font-size: 22px; flex-shrink: 0;">🧑‍🎤</span>
                            <div style="min-width: 0;">
                                <div id="vic-rank-1" style="font-size: 14px; font-weight: 900; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">-</div>
                                <div id="vic-team-1" style="font-size: 10px; font-weight: 800; color: #34d399;">1ST PLACE • WIN</div>
                            </div>
                        </div>
                        <span id="vic-badge-1" style="background: #10b981; color: #fff; font-size: 10.5px; font-weight: 900; padding: 4px 8px; border-radius: 8px; flex-shrink: 0;">+100 🪙</span>
                    </div>

                    <div id="vic-row-2" style="display: flex; align-items: center; justify-content: space-between; background: rgba(255, 255, 255, 0.06); border: 1px solid rgba(255, 255, 255, 0.18); padding: 9px 12px; border-radius: 12px;">
                        <div style="display: flex; align-items: center; gap: 9px; min-width: 0;">
                            <span style="font-size: 18px; flex-shrink: 0;">🥈</span>
                            <span id="vic-av-2" style="font-size: 20px; flex-shrink: 0;">🥷</span>
                            <div style="min-width: 0;">
                                <div id="vic-rank-2" style="font-size: 13px; font-weight: 800; color: #f8fafc; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">-</div>
                                <div id="vic-team-2" style="font-size: 9.5px; font-weight: 800; color: #cbd5e1;">2ND PLACE</div>
                            </div>
                        </div>
                        <span id="vic-badge-2" style="font-size: 10px; font-weight: 900; padding: 3px 7px; border-radius: 8px; flex-shrink: 0;">0 🪙</span>
                    </div>

                    <div id="vic-row-3" style="display: none; align-items: center; justify-content: space-between; background: rgba(255, 255, 255, 0.04); border: 1px solid rgba(255, 255, 255, 0.12); padding: 8px 12px; border-radius: 12px;">
                        <div style="display: flex; align-items: center; gap: 9px; min-width: 0;">
                            <span style="font-size: 18px; flex-shrink: 0;">🥉</span>
                            <span id="vic-av-3" style="font-size: 20px; flex-shrink: 0;">🦁</span>
                            <div style="min-width: 0;">
                                <div id="vic-rank-3" style="font-size: 13px; font-weight: 800; color: #e2e8f0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">-</div>
                                <div id="vic-team-3" style="font-size: 9.5px; font-weight: 800; color: #94a3b8;">3RD PLACE</div>
                            </div>
                        </div>
                        <span id="vic-badge-3" style="font-size: 10px; font-weight: 900; padding: 3px 7px; border-radius: 8px; flex-shrink: 0;">0 🪙</span>
                    </div>

                    <div id="vic-row-4" style="display: none; align-items: center; justify-content: space-between; background: rgba(239, 68, 68, 0.08); border: 1px solid rgba(248, 113, 113, 0.28); padding: 8px 12px; border-radius: 12px;">
                        <div style="display: flex; align-items: center; gap: 9px; min-width: 0;">
                            <span style="font-size: 16px; flex-shrink: 0;">4️⃣</span>
                            <span id="vic-av-4" style="font-size: 20px; flex-shrink: 0;">🤖</span>
                            <div style="min-width: 0;">
                                <div id="vic-rank-4" style="font-size: 13px; font-weight: 800; color: #cbd5e1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">-</div>
                                <div id="vic-team-4" style="font-size: 9.5px; font-weight: 800; color: #fca5a5;">4TH PLACE</div>
                            </div>
                        </div>
                        <span id="vic-badge-4" style="background: rgba(239, 68, 68, 0.22); color: #fca5a5; font-size: 10px; font-weight: 800; padding: 3px 7px; border-radius: 8px; flex-shrink: 0;">LOSS (0 🪙)</span>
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

    let matchSettled = false;

    window.showMatchEndPopup = function(winnerPlayer) {
        injectVictoryElements();
        wipeSavedMatchData();

        const winnerTeam = (winnerPlayer || "BLUE").toUpperCase();
        const params = new URLSearchParams(window.location.search);
        const myTeam = (params.get('team') || 'BLUE').toUpperCase();
        const activePlayers = getActiveMatchPlayers();
        const roster = getPlayerRoster(myTeam, activePlayers);
        const prizes = getPrizeTable(activePlayers.length);

        if (!finishedRankings.includes(winnerTeam)) {
            finishedRankings.push(winnerTeam);
        }

        const ranks = [...finishedRankings];
        for (let col of activePlayers) {
            if (!ranks.includes(col)) {
                ranks.push(col);
            }
        }

        const myRankIdx = ranks.indexOf(myTeam);
        const myPrize = (myRankIdx !== -1 && prizes[myRankIdx] !== undefined) ? prizes[myRankIdx] : 0;

        if (!matchSettled) {
            matchSettled = true;
            try {
                const p = getMyProfile();
                p.matchesPlayed = Number(p.matchesPlayed || 0) + 1;

                if (myPrize > 0) {
                    p.wins = Number(p.wins || 0) + 1;
                    p.coins = Number(p.coins || 0) + myPrize;
                } else {
                    p.losses = Number(p.losses || 0) + 1;
                }

                localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
                localStorage.removeItem(ENTRY_PAID_KEY);
            } catch (e) {}
        }

        const winnerInfo = roster[winnerTeam] || { name: "Player 1", avatar: "🏆" };
        const topIcon = document.getElementById('vic-top-icon');
        const mainHeading = document.getElementById('vic-main-heading');
        const subSummary = document.getElementById('vic-sub-summary');

        if (myPrize > 0) {
            if (topIcon) topIcon.innerText = "🏆";
            if (mainHeading) {
                mainHeading.innerText = `🎉 ${winnerInfo.name} WINS!`;
                mainHeading.style.color = "#facc15";
            }
            if (subSummary) subSummary.innerText = `Congratulations! You won +${myPrize} Coins!`;
        } else {
            if (topIcon) topIcon.innerText = "💔";
            if (mainHeading) {
                mainHeading.innerText = `🏆 ${winnerInfo.name} WINS!`;
                mainHeading.style.color = "#f87171";
            }
            if (subSummary) subSummary.innerText = "You lost this match (0 Coins). Better luck next time!";
        }

        const TEAM_COLORS = {
            BLUE: "#60a5fa",
            GREEN: "#4ade80",
            YELLOW: "#facc15",
            RED: "#f87171"
        };

        const PLACE_LABELS = ["1ST PLACE", "2ND PLACE", "3RD PLACE", "4TH PLACE"];

        for (let i = 0; i < 4; i++) {
            const rowNum = i + 1;
            const rowEl = document.getElementById(`vic-row-${rowNum}`);
            const team = ranks[i];
            if (!rowEl) continue;

            if (!team || i >= activePlayers.length) {
                rowEl.style.display = 'none';
                continue;
            }

            rowEl.style.display = 'flex';
            const info = roster[team] || { name: `Player ${rowNum}`, avatar: "🥷" };
            const isMe = (team === myTeam);
            const prize = prizes[i] || 0;

            const avEl = document.getElementById(`vic-av-${rowNum}`);
            const nameEl = document.getElementById(`vic-rank-${rowNum}`);
            const teamEl = document.getElementById(`vic-team-${rowNum}`);
            const badgeEl = document.getElementById(`vic-badge-${rowNum}`);

            if (avEl) avEl.innerText = info.avatar;
            if (nameEl) {
                nameEl.innerText = info.name + (isMe ? " (YOU)" : "");
                nameEl.style.color = TEAM_COLORS[team] || "#ffffff";
            }
            if (teamEl) {
                teamEl.innerText = `${PLACE_LABELS[i]}` + (prize > 0 ? " • WIN" : " • LOSS");
            }
            if (badgeEl) {
                if (prize > 0) {
                    badgeEl.innerText = `WIN +${prize} 🪙`;
                    badgeEl.style.background = "#10b981";
                    badgeEl.style.color = "#ffffff";
                    badgeEl.style.border = "none";
                } else {
                    badgeEl.innerText = "LOSS (0 🪙)";
                    badgeEl.style.background = "rgba(239, 68, 68, 0.22)";
                    badgeEl.style.color = "#fca5a5";
                    badgeEl.style.border = "1px solid #ef4444";
                }
            }
        }

        document.getElementById('victory-popup-modal').style.display = 'flex';
    };

    window.addEventListener('DOMContentLoaded', () => {
        ensureEntryDeducted();
        injectVictoryElements();
    });
})();