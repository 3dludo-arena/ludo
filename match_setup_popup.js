// ========================================================
// 3D LUDO ARENA - VS COMPUTER SETUP POPUP (2P & 4P)
// ========================================================
(function () {
    const STYLE_ID = 'ludo-setup-popup-style';
    if (!document.getElementById(STYLE_ID)) {
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            #ludo-setup-overlay {
                position: fixed; inset: 0;
                background: rgba(2, 6, 23, 0.88);
                backdrop-filter: blur(8px);
                display: none; align-items: center; justify-content: center;
                z-index: 2147483000; padding: 18px;
                font-family: 'Segoe UI', Tahoma, sans-serif;
            }
            #ludo-setup-overlay.open { display: flex; }
            .ludo-setup-card {
                width: 100%; max-width: 340px;
                background: linear-gradient(180deg, #0f2952 0%, #071630 100%);
                border: 2.5px solid #facc15;
                border-radius: 22px;
                padding: 18px 16px 20px;
                box-shadow: 0 20px 50px rgba(0,0,0,0.85), 0 0 24px rgba(250, 204, 21, 0.28);
                color: #fff; text-align: center; position: relative;
                animation: popScaleIn 0.22s ease-out;
            }
            @keyframes popScaleIn {
                from { transform: scale(0.86); opacity: 0; }
                to { transform: scale(1); opacity: 1; }
            }
            .setup-close-btn {
                position: absolute; top: 10px; right: 10px;
                width: 30px; height: 30px; border-radius: 50%;
                border: 1.5px solid rgba(255,255,255,0.25);
                background: rgba(15,23,42,0.9); color: #f87171;
                font-size: 16px; font-weight: 900; cursor: pointer;
            }
            .setup-section {
                background: rgba(6, 18, 40, 0.85);
                border: 1.5px solid #eab308;
                border-radius: 16px;
                padding: 12px 10px;
                margin-bottom: 14px;
            }
            .setup-heading {
                font-size: 13.5px; font-weight: 900;
                color: #facc15; letter-spacing: 0.8px;
                margin-bottom: 12px; text-transform: uppercase;
                text-shadow: 0 2px 6px rgba(0,0,0,0.7);
            }
            .token-color-row {
                display: flex; align-items: center; justify-content: center; gap: 14px;
            }
            .color-circle-btn {
                width: 48px; height: 48px; border-radius: 50%;
                border: 3px solid rgba(255,255,255,0.45);
                cursor: pointer; position: relative;
                display: flex; align-items: center; justify-content: center;
                transition: transform 0.15s ease, box-shadow 0.15s ease;
                box-shadow: inset 0 -4px 8px rgba(0,0,0,0.35), 0 4px 12px rgba(0,0,0,0.5);
            }
            .color-circle-btn.selected {
                transform: scale(1.14);
                border: 3.5px solid #ffffff;
                box-shadow: 0 0 18px rgba(250, 204, 21, 0.9);
            }
            .color-circle-btn.selected::after {
                content: '✓';
                color: #ffffff; font-size: 22px; font-weight: 900;
                text-shadow: 0 2px 4px rgba(0,0,0,0.8);
            }
            .player-count-row {
                display: flex; flex-direction: column; gap: 9px; padding: 0 14px;
            }
            .player-opt-btn {
                width: 100%; padding: 10px 14px; border-radius: 12px;
                background: rgba(15, 35, 70, 0.9);
                border: 1.5px solid rgba(255,255,255,0.2);
                color: #cbd5e1; font-size: 13.5px; font-weight: 900;
                cursor: pointer; display: flex; align-items: center; gap: 10px;
            }
            .player-opt-btn.selected {
                background: linear-gradient(135deg, #2563eb, #1d4ed8);
                border-color: #facc15; color: #ffffff;
                box-shadow: 0 0 12px rgba(250, 204, 21, 0.45);
            }
            .setup-play-btn {
                width: 78%; padding: 12px; border: 2px solid #fef08a;
                border-radius: 14px;
                background: linear-gradient(180deg, #3b82f6 0%, #1d4ed8 100%);
                color: #ffffff; font-size: 18px; font-weight: 900;
                letter-spacing: 1px; cursor: pointer;
                box-shadow: 0 6px 20px rgba(37, 99, 235, 0.65);
            }
            .setup-play-btn:active { transform: scale(0.96); }
        `;
        document.head.appendChild(style);
    }

    let selectedTeam = 'BLUE';
    let selectedPlayers = '2'; // Default 2 Players

    function createPopupDOM() {
        if (document.getElementById('ludo-setup-overlay')) return;
        const overlay = document.createElement('div');
        overlay.id = 'ludo-setup-overlay';
        overlay.innerHTML = `
            <div class="ludo-setup-card">
                <button type="button" class="setup-close-btn" id="setup-close-btn">✕</button>

                <div class="setup-section">
                    <div class="setup-heading">SELECT TOKEN / COLOR</div>
                    <div class="token-color-row">
                        <button type="button" class="color-circle-btn selected" data-team="BLUE" style="background:#3b82f6;"></button>
                        <button type="button" class="color-circle-btn" data-team="RED" style="background:#ef4444;"></button>
                        <button type="button" class="color-circle-btn" data-team="GREEN" style="background:#22c55e;"></button>
                        <button type="button" class="color-circle-btn" data-team="YELLOW" style="background:#eab308;"></button>
                    </div>
                </div>

                <div class="setup-section">
                    <div class="setup-heading">SELECT PLAYERS</div>
                    <div class="player-count-row">
                        <button type="button" class="player-opt-btn selected" data-players="2">🟡 2 PLAYERS (1 vs 1)</button>
                        <button type="button" class="player-opt-btn" data-players="4">⚪ 4 PLAYERS (1 vs 3)</button>
                    </div>
                </div>

                <button type="button" class="setup-play-btn" id="setup-confirm-play">Play</button>
            </div>
        `;
        document.body.appendChild(overlay);

        overlay.querySelector('#setup-close-btn').onclick = () => overlay.classList.remove('open');
        overlay.onclick = (e) => { if (e.target === overlay) overlay.classList.remove('open'); };

        overlay.querySelectorAll('.color-circle-btn').forEach(btn => {
            btn.onclick = () => {
                overlay.querySelectorAll('.color-circle-btn').forEach(b => b.classList.remove('selected'));
                btn.classList.add('selected');
                selectedTeam = btn.getAttribute('data-team');
            };
        });

        overlay.querySelectorAll('.player-opt-btn').forEach(btn => {
            btn.onclick = () => {
                overlay.querySelectorAll('.player-opt-btn').forEach(b => {
                    b.classList.remove('selected');
                    b.innerHTML = b.innerHTML.replace('🟡', '⚪');
                });
                btn.classList.add('selected');
                btn.innerHTML = btn.innerHTML.replace('⚪', '🟡');
                selectedPlayers = btn.getAttribute('data-players');
            };
        });

        overlay.querySelector('#setup-confirm-play').onclick = () => {
            const PROFILE_KEY = 'ludo_user_profile_v4';
            try {
                const raw = localStorage.getItem(PROFILE_KEY);
                const prof = raw ? JSON.parse(raw) : { name: 'User', coins: 200 };
                if (Number(prof.coins || 0) < 50) {
                    alert('Kam se kam 50 Coins chahiye! +Free button se coins lein.');
                    return;
                }
                prof.coins = Number(prof.coins) - 50;
                localStorage.setItem(PROFILE_KEY, JSON.stringify(prof));
            } catch (e) {}

            localStorage.removeItem('ludo_active_match_state_v4');
            window.location.href = `game.html?mode=ai&players=${selectedPlayers}&team=${selectedTeam}`;
        };
    }

    window.openComputerSetupPopup = function () {
        createPopupDOM();
        document.getElementById('ludo-setup-overlay').classList.add('open');
    };
})();