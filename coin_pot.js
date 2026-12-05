// ========================================================
// 3D LUDO ARENA - PRE-MATCH COIN POT / BASKET ANIMATION
// ========================================================

(function initCoinPotBasket() {
    const PROFILE_KEY = "ludo_user_profile_v4";
    const ROSTER_KEY = "ludo_match_roster_v1";

    function getMyProfile() {
        try {
            return JSON.parse(localStorage.getItem(PROFILE_KEY) || "null") || { name: "Player 1", avatar: "🧑‍🎤" };
        } catch (e) {
            return { name: "Player 1", avatar: "🧑‍🎤" };
        }
    }

    function getMatchPlayers() {
        const params = new URLSearchParams(window.location.search);
        const valid = ["BLUE", "GREEN", "YELLOW", "RED"];
        const path = window.location.pathname.toLowerCase();
        const mode = (params.get('mode') || '').toLowerCase();

        // 1. Explicit comma-separated teams (?players=BLUE,GREEN)
        const playersParam = params.get('players');
        if (playersParam) {
            const list = playersParam.split(',').map(t => t.trim().toUpperCase()).filter(t => valid.includes(t));
            if (list.length >= 2) return list;
        }

        // 2. Offline Pass & Play modes matching game.html board teams
        if (mode === '2' || mode === '2p') return ["BLUE", "GREEN"];
        if (mode === '3' || mode === '3p') return ["BLUE", "RED", "GREEN"];
        if (mode === '4' || mode === '4p') return ["BLUE", "RED", "GREEN", "YELLOW"];

        // 3. Random Online 1v1 or VS Computer 1v1
        if (path.includes('random_game') || params.get('bot') || mode === 'ai') {
            const myT = (params.get('team') || 'BLUE').toUpperCase();
            const oppT = (params.get('bot') || (myT === 'BLUE' ? 'GREEN' : 'BLUE')).toUpperCase();
            return [myT, oppT];
        }

        // 4. Live activeTeams array on window
        if (Array.isArray(window.activeTeams) && window.activeTeams.length >= 2) {
            return window.activeTeams;
        }

        // 5. Stored roster fallback
        try {
            const storedRoster = JSON.parse(localStorage.getItem(ROSTER_KEY) || "{}");
            const rosterTeams = valid.filter(t => storedRoster[t]);
            if (rosterTeams.length >= 2) return rosterTeams;
        } catch (e) {}

        return ["BLUE", "RED", "GREEN", "YELLOW"];
    }

    function resolvePlayersList() {
        const params = new URLSearchParams(window.location.search);
        const myTeam = (params.get('team') || 'BLUE').toUpperCase();
        const botParam = (params.get('bot') || '').toUpperCase();
        const mode = (params.get('mode') || '').toLowerCase();
        const activeTeams = getMatchPlayers();
        const me = getMyProfile();

        let storedRoster = {};
        try { storedRoster = JSON.parse(localStorage.getItem(ROSTER_KEY) || "{}"); } catch (e) {}
        const liveMap = window.matchPlayersMap || {};

        return activeTeams.map((team, idx) => {
            if (liveMap[team] && liveMap[team].name) {
                return { team, name: liveMap[team].name, avatar: liveMap[team].avatar || "🥷" };
            }
            if (storedRoster[team] && storedRoster[team].name) {
                return { team, name: storedRoster[team].name, avatar: storedRoster[team].avatar || "🥷" };
            }
            if (mode === 'ai' || team === botParam) {
                return (team === myTeam)
                    ? { team, name: me.name || "Player 1", avatar: me.avatar || "🧑‍🎤" }
                    : { team, name: "Computer", avatar: "🤖" };
            }
            if (mode === '2' || mode === '3' || mode === '4') {
                return idx === 0
                    ? { team, name: me.name || "Player 1", avatar: me.avatar || "🧑‍🎤" }
                    : { team, name: `Player ${idx + 1}`, avatar: "🥷" };
            }
            if (team === myTeam) {
                return { team, name: me.name || "Player 1", avatar: me.avatar || "🧑‍🎤" };
            }
            return { team, name: `Player ${idx + 1}`, avatar: "🥷" };
        });
    }

    function playCoinChime() {
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();
            const now = ctx.currentTime;
            [987.77, 1318.51, 1567.98].forEach((freq, i) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now + i * 0.08);
                gain.gain.setValueAtTime(0.14, now + i * 0.08);
                gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.25);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + i * 0.08);
                osc.stop(now + i * 0.08 + 0.28);
            });
        } catch (e) {}
    }

    function injectStyles() {
        if (document.getElementById('coin-pot-styles')) return;
        const style = document.createElement('style');
        style.id = 'coin-pot-styles';
        style.innerHTML = `
            #pot-overlay {
                position: fixed;
                inset: 0;
                z-index: 2147483647;
                background: radial-gradient(circle at center, rgba(15, 23, 42, 0.96) 0%, rgba(2, 6, 23, 0.98) 100%);
                backdrop-filter: blur(10px);
                display: flex;
                align-items: center;
                justify-content: center;
                transition: opacity 0.35s ease;
            }
            #pot-overlay.fade-out { opacity: 0; pointer-events: none; }
            .pot-stage {
                position: relative;
                width: 320px;
                height: 310px;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
            }
            .pot-basket-box {
                width: 136px;
                height: 136px;
                border-radius: 50%;
                background: radial-gradient(circle at 35% 30%, #fef08a 0%, #f59e0b 55%, #b45309 100%);
                border: 4px solid #ffffff;
                box-shadow: 0 0 45px rgba(250, 204, 21, 0.8), inset 0 -10px 20px rgba(120, 53, 15, 0.6);
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                z-index: 5;
                animation: basketPulse 0.6s ease-in-out infinite alternate;
            }
            @keyframes basketPulse {
                0% { transform: scale(1); }
                100% { transform: scale(1.07); }
            }
            .pot-basket-icon { font-size: 42px; line-height: 1; filter: drop-shadow(0 4px 6px rgba(0,0,0,0.45)); }
            .pot-total-count { font-size: 20px; font-weight: 900; color: #451a03; margin-top: 2px; }
            .pot-label { font-size: 9px; font-weight: 900; letter-spacing: 1px; color: #78350f; text-transform: uppercase; }
            .pot-player-chip {
                position: absolute;
                background: rgba(15, 23, 42, 0.95);
                border: 2px solid #38bdf8;
                border-radius: 14px;
                padding: 5px 11px;
                display: flex;
                align-items: center;
                gap: 6px;
                color: #fff;
                font-size: 11.5px;
                font-weight: 800;
                box-shadow: 0 6px 18px rgba(0,0,0,0.7);
                z-index: 4;
            }
            .flying-coin {
                position: absolute;
                width: 24px;
                height: 24px;
                border-radius: 50%;
                background: radial-gradient(circle at 35% 35%, #fef08a 0%, #eab308 65%, #a16207 100%);
                border: 2px solid #ffffff;
                color: #713f12;
                font-size: 12px;
                font-weight: 900;
                display: flex;
                align-items: center;
                justify-content: center;
                box-shadow: 0 0 14px rgba(250, 204, 21, 0.9);
                z-index: 6;
                transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.55s ease;
            }
        `;
        document.head.appendChild(style);
    }

    function launchBasketAnimation() {
        if (document.getElementById('pot-overlay')) return;
        injectStyles();

        const players = resolvePlayersList();
        const perPlayerEntry = 50;
        const totalPot = players.length * perPlayerEntry;

        const overlay = document.createElement('div');
        overlay.id = 'pot-overlay';

        const stage = document.createElement('div');
        stage.className = 'pot-stage';

        const basket = document.createElement('div');
        basket.className = 'pot-basket-box';
        basket.innerHTML = `
            <div class="pot-basket-icon">🧺</div>
            <div class="pot-total-count" id="pot-counter">0 🪙</div>
            <div class="pot-label">MATCH POT</div>
        `;
        stage.appendChild(basket);

        const layoutsByCount = {
            2: [
                { bottom: '6px', left: '10px', startX: -95, startY: 105 },
                { top: '6px', right: '10px', startX: 95, startY: -105 }
            ],
            3: [
                { bottom: '6px', left: '10px', startX: -95, startY: 105 },
                { top: '6px', left: '10px', startX: -95, startY: -105 },
                { top: '6px', right: '10px', startX: 95, startY: -105 }
            ],
            4: [
                { bottom: '6px', left: '10px', startX: -95, startY: 105 },
                { top: '6px', left: '10px', startX: -95, startY: -105 },
                { top: '6px', right: '10px', startX: 95, startY: -105 },
                { bottom: '6px', right: '10px', startX: 95, startY: 105 }
            ]
        };
        const chipPositions = layoutsByCount[players.length] || layoutsByCount[4];

        const TEAM_HEX = {
            BLUE: '#3b82f6',
            GREEN: '#22c55e',
            YELLOW: '#eab308',
            RED: '#ef4444'
        };

        players.forEach((p, idx) => {
            const pos = chipPositions[idx % chipPositions.length];
            const chip = document.createElement('div');
            chip.className = 'pot-player-chip';
            chip.style.borderColor = TEAM_HEX[p.team] || '#38bdf8';
            if (pos.top) chip.style.top = pos.top;
            if (pos.bottom) chip.style.bottom = pos.bottom;
            if (pos.left) chip.style.left = pos.left;
            if (pos.right) chip.style.right = pos.right;

            chip.innerHTML = `<span>${p.avatar}</span><span>${p.name}</span><span style="color:#facc15;">-50🪙</span>`;
            stage.appendChild(chip);

            for (let c = 0; c < 3; c++) {
                const coin = document.createElement('div');
                coin.className = 'flying-coin';
                coin.innerText = 'C';
                coin.style.transform = `translate(${pos.startX}px, ${pos.startY}px) scale(1)`;
                stage.appendChild(coin);

                setTimeout(() => {
                    coin.style.transform = `translate(0px, 0px) scale(0.45)`;
                    coin.style.opacity = '0.2';
                }, 80 + (idx * 110) + (c * 80));
            }
        });

        overlay.appendChild(stage);
        document.body.appendChild(overlay);

        playCoinChime();

        const counterEl = document.getElementById('pot-counter');
        let currentVal = 0;
        const stepVal = Math.max(5, Math.ceil(totalPot / 15));
        const countTimer = setInterval(() => {
            currentVal = Math.min(totalPot, currentVal + stepVal);
            if (counterEl) counterEl.innerText = `${currentVal} 🪙`;
            if (currentVal >= totalPot) clearInterval(countTimer);
        }, 40);

        setTimeout(() => {
            overlay.classList.add('fade-out');
            setTimeout(() => overlay.remove(), 360);
        }, 1600);
    }

    function startPotWhenReady() {
        if (!document.body) {
            setTimeout(startPotWhenReady, 20);
            return;
        }
        launchBasketAnimation();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', startPotWhenReady);
    } else {
        startPotWhenReady();
    }
})();