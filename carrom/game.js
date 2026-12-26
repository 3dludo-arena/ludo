// Royal Carrom 3D - Firebase Real-Time Room Sync + WebRTC Live Voice Mic + AdMob Ads + Shared Name Sync + Full Board Fit

const BOARD_HALF = 250;
const POCKET_OFFSET = 223;
const POCKET_RADIUS = 25.5;
const DISC_RADIUS = 14.5;
const STRIKER_RADIUS = 19.5;
const BASELINE_Z = 185;
const BASELINE_LIMIT = 146;
const FRICTION = 0.988;

const SHARED_NAME_KEY = 'shadiva_player_name';

// Hub par wapas jane ka helper function
window.goHomeHub = function () {
    cleanupRoomListeners();
    window.location.href = '../index.html';
};

// ==========================================================
// FIREBASE INITIALIZATION (Same DB as Ludo, separate node: carrom_rooms)
// ==========================================================
const firebaseConfig = {
    apiKey: "AIzaSyC8cR6WMmZupaQ5f7LCbtsJFz_atiEHAkA",
    authDomain: "d-ludo-online.firebaseapp.com",
    databaseURL: "https://d-ludo-online-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "d-ludo-online",
    storageBucket: "d-ludo-online.firebasestorage.app",
    messagingSenderId: "119949893117",
    appId: "1:119949893117:web:7a1ef3cc59951b6f088d94"
};

let db = null;
if (window.firebase) {
    if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
    }
    db = firebase.database();
}

const STRIKER_SKINS = [
    { id: 'ivory', name: 'Classic Ivory', price: 0, color: 0xfef08a, rim: 0xb45309, css: '#fef08a' },
    { id: 'gold', name: 'Royal Gold', price: 300, color: 0xfacc15, rim: 0x713f12, css: '#eab308' },
    { id: 'ruby', name: 'Crimson Ruby', price: 600, color: 0xf43f5e, rim: 0x881337, css: '#e11d48' },
    { id: 'neon', name: 'Cyber Cyan', price: 1000, color: 0x22d3ee, rim: 0x0e7490, css: '#06b6d4' }
];

const POCKETS = [
    { x: -POCKET_OFFSET, z: -POCKET_OFFSET },
    { x: POCKET_OFFSET, z: -POCKET_OFFSET },
    { x: -POCKET_OFFSET, z: POCKET_OFFSET },
    { x: POCKET_OFFSET, z: POCKET_OFFSET }
];

// Shared Name Loader (Ludo & Carrom sync)
function getSharedSavedName() {
    const rawName =
        localStorage.getItem(SHARED_NAME_KEY) ||
        localStorage.getItem('playerName') ||
        localStorage.getItem('ludo_player_name') ||
        localStorage.getItem('userName') ||
        localStorage.getItem('player_name') ||
        localStorage.getItem('name') ||
        '';
    return rawName.trim();
}

const initialSharedName = getSharedSavedName();
const needsFirstTimeName = !initialSharedName || initialSharedName.toLowerCase() === 'sahil';

let saveData = {
    playerName: needsFirstTimeName ? 'Player' : initialSharedName,
    coins: 300,
    unlocked: ['ivory'],
    equipped: 'ivory'
};

try {
    const raw = localStorage.getItem('royal_carrom_3d_v2');
    if (raw) {
        const parsed = JSON.parse(raw);
        saveData = { ...saveData, ...parsed };
        if (!needsFirstTimeName) {
            saveData.playerName = initialSharedName;
        } else if (saveData.playerName && saveData.playerName.toLowerCase() === 'sahil') {
            saveData.playerName = 'Player';
        }
    }
} catch (e) {}

function persistSave() {
    try {
        localStorage.setItem('royal_carrom_3d_v2', JSON.stringify(saveData));
        if (saveData.playerName && saveData.playerName !== 'Player') {
            localStorage.setItem(SHARED_NAME_KEY, saveData.playerName);
            localStorage.setItem('playerName', saveData.playerName);
        }
    } catch (e) {}
    const coinEl = document.getElementById('coin-count');
    if (coinEl) coinEl.textContent = saveData.coins;
    const nameEl = document.getElementById('player-name-display');
    if (nameEl) nameEl.textContent = saveData.playerName;
}

// ==========================================================
// FIREBASE ROOM + WEBRTC VOICE STATE
// ==========================================================
let currentRoomCode = '4829';
let myRole = 'host'; // 'host' (Player 1 / White) or 'guest' (Player 2 / Black)
let roomRef = null;
let lastShotId = 0;

let peerConnection = null;
let remoteAudioEl = new Audio();
remoteAudioEl.autoplay = true;
const rtcConfig = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
    ]
};

function cleanupRoomListeners() {
    if (roomRef) {
        roomRef.off();
        roomRef = null;
    }
    if (peerConnection) {
        peerConnection.close();
        peerConnection = null;
    }
    lastShotId = 0;
}

function createRoomInFirebase(code) {
    if (!db) {
        showCenterToast('⚠️ Firebase SDK load nahi hua!', false);
        return;
    }
    cleanupRoomListeners();
    currentRoomCode = code;
    myRole = 'host';
    roomRef = db.ref('carrom_rooms/' + code);

    roomRef.set({
        host: saveData.playerName,
        guest: '',
        status: 'waiting',
        createdAt: Date.now()
    });

    roomRef.on('value', (snap) => {
        const data = snap.val();
        if (!data) return;
        if (data.status === 'playing' && data.guest && !matchInProgress) {
            launchMatch('room', data.guest);
            setupRoomShotListener();
            setupWebRTC();
        }
    });
}

function joinRoomInFirebase(code) {
    if (!db) {
        showCenterToast('⚠️ Firebase SDK load nahi hua!', false);
        return;
    }
    cleanupRoomListeners();
    currentRoomCode = code;
    myRole = 'guest';
    roomRef = db.ref('carrom_rooms/' + code);

    roomRef.once('value', (snap) => {
        const data = snap.val();
        if (!data) {
            alert('Room #' + code + ' not found! Check the 4-digit code.');
            return;
        }
        roomRef.update({
            guest: saveData.playerName,
            status: 'playing'
        }).then(() => {
            launchMatch('room', data.host || 'Host');
            setupRoomShotListener();
            setupWebRTC();
        });
    });
}

function setupRoomShotListener() {
    if (!roomRef) return;
    roomRef.child('lastShot').on('value', (snap) => {
        const shot = snap.val();
        if (!shot || !shot.id || shot.id === lastShotId) return;
        if (shot.by === myRole) return;

        lastShotId = shot.id;
        isMoving = true;
        strikerEntity.x = shot.sx;
        strikerEntity.z = shot.sz;
        strikerEntity.vx = shot.vx;
        strikerEntity.vz = shot.vz;
        strikerEntity.mesh.position.set(shot.sx, 4.5, shot.sz);
        playSound(0.75, 'clack');
    });
}

function broadcastShot(sx, sz, vx, vz) {
    if (mode !== 'room' || !roomRef) return;
    const shotId = Date.now();
    lastShotId = shotId;
    roomRef.child('lastShot').set({
        id: shotId,
        by: myRole,
        sx: sx,
        sz: sz,
        vx: vx,
        vz: vz
    });
}

// ==========================================================
// REAL WEBRTC LIVE VOICE CHAT (Signaled via Firebase)
// ==========================================================
async function setupWebRTC() {
    if (!roomRef) return;
    try {
        peerConnection = new RTCPeerConnection(rtcConfig);

        peerConnection.ontrack = (event) => {
            if (event.streams && event.streams[0]) {
                remoteAudioEl.srcObject = event.streams[0];
                remoteAudioEl.play().catch(() => {});
            }
        };

        const icePath = myRole === 'host' ? 'webrtc/hostIce' : 'webrtc/guestIce';
        const remoteIcePath = myRole === 'host' ? 'webrtc/guestIce' : 'webrtc/hostIce';

        peerConnection.onicecandidate = (event) => {
            if (event.candidate && roomRef) {
                roomRef.child(icePath).push(event.candidate.toJSON());
            }
        };

        if (micStream) {
            micStream.getTracks().forEach(track => peerConnection.addTrack(track, micStream));
        }

        if (myRole === 'host') {
            roomRef.child('webrtc/answer').on('value', async (snap) => {
                const answer = snap.val();
                if (answer && peerConnection && !peerConnection.currentRemoteDescription) {
                    await peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
                }
            });
            const offer = await peerConnection.createOffer();
            await peerConnection.setLocalDescription(offer);
            roomRef.child('webrtc/offer').set({ type: offer.type, sdp: offer.sdp });
        } else {
            roomRef.child('webrtc/offer').on('value', async (snap) => {
                const offer = snap.val();
                if (offer && peerConnection && !peerConnection.currentRemoteDescription) {
                    await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
                    const answer = await peerConnection.createAnswer();
                    await peerConnection.setLocalDescription(answer);
                    roomRef.child('webrtc/answer').set({ type: answer.type, sdp: answer.sdp });
                }
            });
        }

        roomRef.child(remoteIcePath).on('child_added', async (snap) => {
            const candidate = snap.val();
            if (candidate && peerConnection) {
                try {
                    await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
                } catch (e) {}
            }
        });
    } catch (e) {
        console.warn('WebRTC error:', e);
    }
}

// ==========================================================
// ADMOB + CRAZYGAMES SDK ADS + FIRST-TIME NAME POPUP
// ==========================================================
let sdkReady = false;
window.addEventListener('load', async () => {
    persistSave();

    const params = new URLSearchParams(window.location.search);
    const inviteRoom = params.get('room');
    if (inviteRoom && /^\d{4}$/.test(inviteRoom)) {
        document.getElementById('room-modal-title').textContent = 'Join Invited Room';
        document.getElementById('create-room-view').classList.add('hidden');
        document.getElementById('join-room-view').classList.remove('hidden');
        document.getElementById('room-code-input').value = inviteRoom;
        showScreen('room-screen');
    } else if (needsFirstTimeName) {
        // First time open: ask player name to sync across Carrom & Ludo
        const inputEl = document.getElementById('player-name-input');
        if (inputEl) inputEl.value = '';
        showScreen('name-screen');
    }

    if (window.CrazyGames && window.CrazyGames.SDK) {
        try {
            await window.CrazyGames.SDK.init();
            sdkReady = true;
        } catch (e) {}
    }
});

function sdkGameplay(action) {
    if (!sdkReady) return;
    try {
        if (action === 'start') window.CrazyGames.SDK.game.gameplayStart();
        if (action === 'stop') window.CrazyGames.SDK.game.gameplayStop();
    } catch (e) {}
}

function showRewardedAd(onReward) {
    if (typeof window.showAdMobRewarded === 'function') {
        window.showAdMobRewarded(onReward);
        return;
    }
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AdMob) {
        const AdMob = window.Capacitor.Plugins.AdMob;
        AdMob.showRewardVideoAd()
            .then(() => { if (onReward) onReward(); })
            .catch(() => { if (onReward) onReward(); });
        return;
    }
    if (sdkReady && window.CrazyGames && window.CrazyGames.SDK.ad) {
        sdkGameplay('stop');
        window.CrazyGames.SDK.ad.requestAd('rewarded', {
            adFinished: () => { if (onReward) onReward(); sdkGameplay('start'); },
            adError: () => { if (onReward) onReward(); sdkGameplay('start'); }
        });
        return;
    }
    if (onReward) onReward();
}

function showInterstitialAd() {
    if (typeof window.showAdMobInterstitial === 'function') {
        window.showAdMobInterstitial();
        return;
    }
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AdMob) {
        window.Capacitor.Plugins.AdMob.showInterstitial().catch(() => {});
        return;
    }
    if (sdkReady && window.CrazyGames && window.CrazyGames.SDK.ad) {
        try { window.CrazyGames.SDK.ad.requestAd('midgame'); } catch (e) {}
    }
}

// ==========================================================
// MICROPHONE AUDIO METER + WEBRTC TRACK
// ==========================================================
let micStream = null;
let micActive = false;
let micAnalyser = null;
let micDataArray = null;
let micAudioContext = null;

const micBtn = document.getElementById('mic-btn');
const micLabel = document.getElementById('mic-label');
const micBars = document.querySelectorAll('#mic-bars i');

async function toggleVoiceMic() {
    if (!micActive) {
        try {
            if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
                micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
                micAudioContext = new (window.AudioContext || window.webkitAudioContext)();
                const source = micAudioContext.createMediaStreamSource(micStream);
                micAnalyser = micAudioContext.createAnalyser();
                micAnalyser.fftSize = 64;
                source.connect(micAnalyser);
                micDataArray = new Uint8Array(micAnalyser.frequencyBinCount);

                if (peerConnection) {
                    micStream.getTracks().forEach(track => {
                        const senders = peerConnection.getSenders();
                        const existing = senders.find(s => s.track && s.track.kind === 'audio');
                        if (existing) existing.replaceTrack(track);
                        else peerConnection.addTrack(track, micStream);
                    });
                }

                if (micLabel) micLabel.textContent = '🎙️ Live';
            } else {
                if (micLabel) micLabel.textContent = '🎙️ N/A';
            }
            micActive = true;
            if (micBtn) {
                micBtn.classList.remove('mic-off');
                micBtn.classList.add('mic-on');
            }
            showCenterToast('🎙️ Mic ON — Connected to Room', true);
        } catch (err) {
            if (micLabel) micLabel.textContent = '🎙️ Blocked';
            showCenterToast('⚠️ Allow Microphone Permission in Browser/App', false);
        }
    } else {
        disableVoiceMic();
        showCenterToast('🔇 Voice Mic Off', false);
    }
}

function disableVoiceMic() {
    if (micStream) {
        micStream.getTracks().forEach(t => t.stop());
        micStream = null;
    }
    if (micAudioContext) {
        micAudioContext.close().catch(() => {});
        micAudioContext = null;
    }
    micAnalyser = null;
    micActive = false;
    if (micLabel) micLabel.textContent = '🎙️ Mic';
    if (micBtn) {
        micBtn.classList.remove('mic-on');
        micBtn.classList.add('mic-off');
    }
    micBars.forEach(b => (b.style.height = '3px'));
    document.getElementById('p1-pill')?.classList.remove('speaking');
}

function updateMicMeter() {
    if (!micActive) return;
    if (micAnalyser && micDataArray) {
        micAnalyser.getByteFrequencyData(micDataArray);
        const avg = (micDataArray[1] + micDataArray[2] + micDataArray[3] + micDataArray[4]) / 4;
        const level = Math.min(1, avg / 95);
        if (micBars.length >= 3) {
            micBars[0].style.height = `${3 + level * 9}px`;
            micBars[1].style.height = `${3 + level * 12}px`;
            micBars[2].style.height = `${3 + level * 8}px`;
        }
        document.getElementById('p1-pill')?.classList.toggle('speaking', level > 0.16);
    }
}

if (micBtn) micBtn.onclick = toggleVoiceMic;

// Web Audio Carrom Clack & Foul Sound
let soundOn = true;
let audioCtx = null;
function playSound(intensity = 0.5, type = 'clack') {
    if (!soundOn) return;
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        if (type === 'foul') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(165, audioCtx.currentTime);
            osc.frequency.linearRampToValueAtTime(95, audioCtx.currentTime + 0.24);
            gain.gain.setValueAtTime(0.26, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.25);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.25);
            return;
        }
        const pocket = type === 'pocket';
        osc.type = pocket ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(pocket ? 200 : 560 + intensity * 420, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(pocket ? 70 : 125, audioCtx.currentTime + 0.085);
        gain.gain.setValueAtTime(Math.min(0.35, intensity * 0.35), audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.09);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.09);
    } catch (e) {}
}

// Three.js 2.5D Scene Setup
const stage = document.getElementById('three-stage');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 1, 10, 3000);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xfff5e4, 0.65));

const dirLight = new THREE.DirectionalLight(0xfffaf0, 0.92);
dirLight.position.set(150, 540, 230);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 1024;
dirLight.shadow.mapSize.height = 1024;
dirLight.shadow.camera.near = 50;
dirLight.shadow.camera.far = 1100;
const dCam = 310;
dirLight.shadow.camera.left = -dCam;
dirLight.shadow.camera.right = dCam;
dirLight.shadow.camera.top = dCam;
dirLight.shadow.camera.bottom = -dCam;
scene.add(dirLight);

const rimLight = new THREE.DirectionalLight(0xfde68a, 0.28);
rimLight.position.set(-240, 280, -240);
scene.add(rimLight);

function createRosewoodTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#361306';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 180; i++) {
        g.strokeStyle = i % 2 === 0 ? 'rgba(20, 6, 2, 0.35)' : 'rgba(92, 36, 14, 0.25)';
        g.lineWidth = 1 + (i % 3);
        g.beginPath();
        const y = (i / 180) * 512;
        g.moveTo(0, y);
        g.bezierCurveTo(170, y + 6, 340, y - 6, 512, y);
        g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
}

function createBoardTextures() {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 1024;
    const g = c.getContext('2d');

    const grad = g.createRadialGradient(512, 512, 40, 512, 512, 720);
    grad.addColorStop(0, '#e3be86');
    grad.addColorStop(0.6, '#d2a364');
    grad.addColorStop(1, '#b68142');
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 1024);

    for (let y = 0; y < 1024; y += 3) {
        const wave = Math.sin(y * 0.018) * 9 + Math.cos(y * 0.05) * 3;
        g.strokeStyle = y % 6 === 0 ? 'rgba(95, 52, 16, 0.09)' : 'rgba(255, 240, 215, 0.07)';
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(340, y + wave, 680, y - wave, 1024, y);
        g.stroke();
    }

    const edgeShadow = g.createLinearGradient(0, 0, 0, 48);
    edgeShadow.addColorStop(0, 'rgba(35, 14, 4, 0.42)');
    edgeShadow.addColorStop(1, 'rgba(35, 14, 4, 0)');
    g.fillStyle = edgeShadow;
    g.fillRect(0, 0, 1024, 48);

    g.strokeStyle = 'rgba(65, 26, 8, 0.65)';
    g.lineWidth = 7;
    g.strokeRect(10, 10, 1004, 1004);

    const scale = 1024 / 500;
    const toPx = v => (v + 250) * scale;

    POCKETS.forEach(p => {
        const px = toPx(p.x), pz = toPx(p.z);
        g.beginPath();
        g.arc(px, pz, POCKET_RADIUS * scale + 8, 0, Math.PI * 2);
        g.fillStyle = '#3b1608';
        g.fill();

        g.beginPath();
        g.arc(px, pz, POCKET_RADIUS * scale + 1, 0, Math.PI * 2);
        g.fillStyle = '#0c0908';
        g.fill();

        g.save();
        g.beginPath();
        g.arc(px, pz, POCKET_RADIUS * scale - 2, 0, Math.PI * 2);
        g.clip();
        g.strokeStyle = 'rgba(120, 95, 65, 0.22)';
        g.lineWidth = 1.5;
        for (let k = -60; k <= 60; k += 10) {
            g.beginPath();
            g.moveTo(px + k, pz - 60);
            g.lineTo(px + k + 25, pz + 60);
            g.moveTo(px - 60, pz + k);
            g.lineTo(px + 60, pz + k + 25);
            g.stroke();
        }
        g.restore();
    });

    const cx = 512, cy = 512;
    g.beginPath();
    g.arc(cx, cy, 82 * scale, 0, Math.PI * 2);
    g.strokeStyle = '#7f1d1d';
    g.lineWidth = 5;
    g.stroke();

    g.beginPath();
    g.arc(cx, cy, 74 * scale, 0, Math.PI * 2);
    g.strokeStyle = '#1e293b';
    g.lineWidth = 2.5;
    g.stroke();

    for (let i = 0; i < 16; i++) {
        const ang = (i * Math.PI) / 8;
        g.save();
        g.translate(cx, cy);
        g.rotate(ang);
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(15 * scale, -44 * scale, 0, -73 * scale);
        g.quadraticCurveTo(-15 * scale, -44 * scale, 0, 0);
        g.fillStyle = i % 2 === 0 ? 'rgba(165, 24, 24, 0.85)' : 'rgba(28, 25, 23, 0.82)';
        g.fill();
        g.restore();
    }

    g.beginPath();
    g.arc(cx, cy, DISC_RADIUS * scale + 3, 0, Math.PI * 2);
    g.fillStyle = '#b91c1c';
    g.fill();
    g.strokeStyle = '#fde68a';
    g.lineWidth = 3;
    g.stroke();

    const drawHorizontalBaseline = (zVal) => {
        const py = toPx(zVal);
        const xLeft = toPx(-BASELINE_LIMIT);
        const xRight = toPx(BASELINE_LIMIT);
        const band = 13 * scale;
        g.strokeStyle = '#291206';
        g.lineWidth = 3.2;
        g.beginPath();
        g.moveTo(xLeft, py - band);
        g.lineTo(xRight, py - band);
        g.moveTo(xLeft, py + band);
        g.lineTo(xRight, py + band);
        g.stroke();
        [xLeft, xRight].forEach(bx => {
            g.beginPath(); g.arc(bx, py, band, 0, Math.PI * 2); g.fillStyle = '#b91c1c'; g.fill();
            g.strokeStyle = '#1c1917'; g.lineWidth = 3; g.stroke();
            g.beginPath(); g.arc(bx, py, band * 0.42, 0, Math.PI * 2); g.fillStyle = '#fde68a'; g.fill();
        });
    };

    const drawVerticalBaseline = (xVal) => {
        const px = toPx(xVal);
        const yTop = toPx(-BASELINE_LIMIT);
        const yBot = toPx(BASELINE_LIMIT);
        const band = 13 * scale;
        g.strokeStyle = '#291206';
        g.lineWidth = 3.2;
        g.beginPath();
        g.moveTo(px - band, yTop);
        g.lineTo(px - band, yBot);
        g.moveTo(px + band, yTop);
        g.lineTo(px + band, yBot);
        g.stroke();
        [yTop, yBot].forEach(by => {
            g.beginPath(); g.arc(px, by, band, 0, Math.PI * 2); g.fillStyle = '#b91c1c'; g.fill();
            g.strokeStyle = '#1c1917'; g.lineWidth = 3; g.stroke();
            g.beginPath(); g.arc(px, by, band * 0.42, 0, Math.PI * 2); g.fillStyle = '#fde68a'; g.fill();
        });
    };

    drawHorizontalBaseline(BASELINE_Z);
    drawHorizontalBaseline(-BASELINE_Z);
    drawVerticalBaseline(-BASELINE_Z);
    drawVerticalBaseline(BASELINE_Z);

    const arrows = [[-194, -194, -104, -104], [194, -194, 104, -104], [-194, 194, -104, 104], [194, 194, 104, 104]];
    g.strokeStyle = '#291206';
    g.fillStyle = '#291206';
    g.lineWidth = 3.5;
    arrows.forEach(([x1, z1, x2, z2]) => {
        const sx = toPx(x1), sy = toPx(z1), ex = toPx(x2), ey = toPx(z2);
        g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke();
        const ang = Math.atan2(ey - sy, ex - sx);
        g.beginPath();
        g.moveTo(ex, ey);
        g.lineTo(ex - 16 * Math.cos(ang - 0.4), ey - 16 * Math.sin(ang - 0.4));
        g.lineTo(ex - 16 * Math.cos(ang + 0.4), ey - 16 * Math.sin(ang + 0.4));
        g.closePath();
        g.fill();
    });

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
}

const boardGroup = new THREE.Group();
scene.add(boardGroup);

const boardTex = createBoardTextures();
const surfaceMesh = new THREE.Mesh(
    new THREE.BoxGeometry(500, 18, 500),
    new THREE.MeshStandardMaterial({ map: boardTex, bumpMap: boardTex, bumpScale: 0.35, roughness: 0.34, metalness: 0.05 })
);
surfaceMesh.position.y = -9;
surfaceMesh.receiveShadow = true;
boardGroup.add(surfaceMesh);

const rosewoodTex = createRosewoodTexture();
const frameMat = new THREE.MeshStandardMaterial({ map: rosewoodTex, bumpMap: rosewoodTex, bumpScale: 0.5, roughness: 0.28, metalness: 0.12 });
[
    { w: 580, h: 36, d: 40, x: 0, z: -270 },
    { w: 580, h: 36, d: 40, x: 0, z: 270 },
    { w: 40, h: 36, d: 500, x: -270, z: 0 },
    { w: 40, h: 36, d: 500, x: 270, z: 0 }
].forEach(r => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(r.w, r.h, r.d), frameMat);
    m.position.set(r.x, 6, r.z); m.castShadow = true; m.receiveShadow = true;
    boardGroup.add(m);
});

const trimMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.25, metalness: 0.7 });
[
    { w: 506, h: 2, d: 3, x: 0, z: -250 }, { w: 506, h: 2, d: 3, x: 0, z: 250 },
    { w: 3, h: 2, d: 506, x: -250, z: 0 }, { w: 3, h: 2, d: 506, x: 250, z: 0 }
].forEach(t => {
    const tm = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.d), trimMat);
    tm.position.set(t.x, 1, t.z); boardGroup.add(tm);
});

const brassMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.85 });
[[-270, -270], [270, -270], [-270, 270], [270, 270]].forEach(([bx, bz]) => {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(30, 30, 38, 28), brassMat);
    cap.position.set(bx, 6.5, bz); cap.castShadow = true; boardGroup.add(cap);
});

let discEntities = [];
let strikerEntity = null;
let returnAnimations = [];

function createDiscMesh(radius, height, mainColor, ringColor) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, height, 36),
        new THREE.MeshStandardMaterial({ color: mainColor, roughness: 0.24, metalness: 0.14 })
    );
    body.castShadow = true; body.receiveShadow = true; group.add(body);
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.72, 1.15, 10, 36), new THREE.MeshStandardMaterial({ color: ringColor, roughness: 0.28 }));
    outerRing.rotation.x = Math.PI / 2; outerRing.position.y = height / 2 + 0.35; group.add(outerRing);
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.35, 0.95, 10, 36), new THREE.MeshStandardMaterial({ color: ringColor, roughness: 0.28 }));
    innerRing.rotation.x = Math.PI / 2; innerRing.position.y = height / 2 + 0.35; group.add(innerRing);
    return group;
}

const aimGroup = new THREE.Group();
aimGroup.visible = false;
boardGroup.add(aimGroup);
const AIM_DOT_COUNT = 42;
const aimDots = [];
const dotGeo = new THREE.SphereGeometry(4.4, 14, 14);
for (let i = 0; i < AIM_DOT_COUNT; i++) {
    const dot = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0xff2222, transparent: true, opacity: 1 - i * 0.015 }));
    dot.position.y = 8.5; aimGroup.add(dot); aimDots.push(dot);
}
const targetRing = new THREE.Mesh(new THREE.RingGeometry(15, 21, 36), new THREE.MeshBasicMaterial({ color: 0xff2222, side: THREE.DoubleSide }));
targetRing.rotation.x = -Math.PI / 2; targetRing.position.y = 8; aimGroup.add(targetRing);
const powerRing = new THREE.Mesh(new THREE.RingGeometry(24, 31, 40), new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }));
powerRing.rotation.x = -Math.PI / 2; powerRing.position.y = 2.5; aimGroup.add(powerRing);
const pullKnob = new THREE.Mesh(new THREE.SphereGeometry(8, 16, 16), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
pullKnob.position.y = 8.5; aimGroup.add(pullKnob);

// Match State
let mode = 'ai';
let aiLevel = 'medium';
let turn = 1;
let boardAngle = 0;
let targetBoardAngle = 0;
let isMoving = false;
let isAiming = false;
let aimWorldPos = new THREE.Vector3();
let pocketedOwnThisTurn = false;
let foulThisTurn = false;
let fineDebt = { 1: 0, 2: 0 };
let queenStatus = 'board';
let proAimActive = false;
let botTimer = null;
let matchInProgress = false;

function isMyTurn() {
    if (mode === 'local') return true;
    if (mode === 'room') {
        return (myRole === 'host' && turn === 1) || (myRole === 'guest' && turn === 2);
    }
    return turn === 1;
}

// Square renderer + zoomed-out camera so board never cuts on mobile portrait
function resizeRenderer() {
    const w = stage.clientWidth || window.innerWidth;
    const h = stage.clientHeight || window.innerHeight * 0.6;
    const size = Math.min(w, h);
    renderer.setSize(size, size);
    camera.aspect = 1;
    camera.position.set(0, 920, 520);
    camera.lookAt(0, -8, 10);
    camera.updateProjectionMatrix();
}
window.addEventListener('resize', resizeRenderer);

const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -5);

function screenToBoardLocal(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    raycaster.ray.intersectPlane(groundPlane, hit);
    return boardGroup.worldToLocal(hit);
}

function buildMatchPieces() {
    discEntities.forEach(d => boardGroup.remove(d.mesh));
    discEntities = [];
    returnAnimations = [];
    if (strikerEntity) boardGroup.remove(strikerEntity.mesh);

    const addDisc = (x, z, type) => {
        const col = type === 'white' ? 0xf8fafc : (type === 'black' ? 0x1e293b : 0xdc2626);
        const rim = type === 'white' ? 0x94a3b8 : (type === 'black' ? 0x64748b : 0xfef08a);
        const mesh = createDiscMesh(DISC_RADIUS, 7.5, col, rim);
        mesh.position.set(x, 3.75, z);
        boardGroup.add(mesh);
        discEntities.push({ x, z, vx: 0, vz: 0, type, pocketed: false, pocketPos: { x: 0, z: 0 }, mesh });
    };

    addDisc(0, 0, 'queen');
    const r1 = DISC_RADIUS * 2.06;
    for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        addDisc(Math.cos(a) * r1, Math.sin(a) * r1, i % 2 === 0 ? 'white' : 'black');
    }
    const r2 = DISC_RADIUS * 4.1;
    const outerTypes = ['white', 'black', 'white', 'white', 'black', 'black', 'white', 'black', 'white', 'white', 'black', 'black'];
    for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        addDisc(Math.cos(a) * r2, Math.sin(a) * r2, outerTypes[i]);
    }

    const skin = STRIKER_SKINS.find(s => s.id === saveData.equipped) || STRIKER_SKINS[0];
    const sMesh = createDiscMesh(STRIKER_RADIUS, 9, skin.color, skin.rim);
    sMesh.position.set(0, 4.5, BASELINE_Z);
    boardGroup.add(sMesh);
    strikerEntity = { x: 0, z: BASELINE_Z, vx: 0, vz: 0, active: true, mesh: sMesh };
}

const slider = document.getElementById('striker-slider');
if (slider) { slider.min = -BASELINE_LIMIT; slider.max = BASELINE_LIMIT; }

function placeStrikerForTurn() {
    isMoving = false;
    isAiming = false;
    aimGroup.visible = false;
    pocketedOwnThisTurn = false;
    foulThisTurn = false;
    strikerEntity.active = true;
    strikerEntity.mesh.visible = true;
    strikerEntity.vx = 0;
    strikerEntity.vz = 0;

    if (mode === 'room' && myRole === 'guest') {
        targetBoardAngle = Math.PI;
    } else if (mode === 'local' && turn === 2) {
        targetBoardAngle = Math.PI;
    } else {
        targetBoardAngle = 0;
    }

    if (slider) {
        slider.value = 0;
        slider.disabled = !isMyTurn();
    }
    positionStrikerOnBaseline(0);
}

function positionStrikerOnBaseline(rawX) {
    const zPos = turn === 1 ? BASELINE_Z : -BASELINE_Z;
    const flip = (mode === 'local' && turn === 2) || (mode === 'room' && myRole === 'guest');
    const signedX = flip ? -rawX : rawX;
    strikerEntity.z = zPos;

    for (let step = 0; step <= BASELINE_LIMIT * 2; step += 6) {
        for (const dir of [0, 1, -1]) {
            const testX = Math.max(-BASELINE_LIMIT, Math.min(BASELINE_LIMIT, signedX + dir * step));
            const overlap = discEntities.some(d => !d.pocketed && Math.hypot(d.x - testX, d.z - zPos) < DISC_RADIUS + STRIKER_RADIUS + 2);
            if (!overlap) {
                strikerEntity.x = testX;
                strikerEntity.mesh.position.set(testX, 4.5, zPos);
                return;
            }
        }
    }
}

if (slider) {
    slider.addEventListener('input', () => {
        if (isMoving || !isMyTurn()) return;
        positionStrikerOnBaseline(Number(slider.value));
    });
}

renderer.domElement.addEventListener('pointerdown', (e) => {
    if (isMoving || !isMyTurn()) return;
    const pt = screenToBoardLocal(e.clientX, e.clientY);
    if (Math.hypot(pt.x - strikerEntity.x, pt.z - strikerEntity.z) <= STRIKER_RADIUS * 2.8) {
        isAiming = true;
        aimWorldPos.copy(pt);
        updateAimVisuals();
    }
});

window.addEventListener('pointermove', (e) => {
    if (!isAiming) return;
    aimWorldPos.copy(screenToBoardLocal(e.clientX, e.clientY));
    updateAimVisuals();
});

window.addEventListener('pointerup', () => {
    if (!isAiming) return;
    isAiming = false;
    aimGroup.visible = false;

    const dx = strikerEntity.x - aimWorldPos.x;
    const dz = strikerEntity.z - aimWorldPos.z;
    const pull = Math.hypot(dx, dz);
    if (pull > 12) {
        const clamped = Math.min(pull, 135);
        const speed = clamped * 0.22;
        const vx = (dx / pull) * speed;
        const vz = (dz / pull) * speed;
        strikerEntity.vx = vx;
        strikerEntity.vz = vz;
        isMoving = true;
        playSound(0.75, 'clack');
        broadcastShot(strikerEntity.x, strikerEntity.z, vx, vz);
    }
});

function updateAimVisuals() {
    const dx = strikerEntity.x - aimWorldPos.x;
    const dz = strikerEntity.z - aimWorldPos.z;
    const pull = Math.hypot(dx, dz);
    if (pull < 10) { aimGroup.visible = false; return; }

    aimGroup.visible = true;
    const clamped = Math.min(pull, 135);
    let nx = dx / pull, nz = dz / pull;
    const maxReach = proAimActive ? 820 : 480;
    const stepSize = maxReach / AIM_DOT_COUNT;
    const guideColor = proAimActive ? 0xc084fc : 0xff2222;
    const bound = BOARD_HALF - STRIKER_RADIUS;
    const hitDistThreshold = STRIKER_RADIUS + DISC_RADIUS;
    let simX = strikerEntity.x, simZ = strikerEntity.z, hitDisc = false;

    for (let i = 0; i < AIM_DOT_COUNT; i++) {
        if (hitDisc) { aimDots[i].visible = false; continue; }
        const miniSteps = 4, miniLen = stepSize / miniSteps;
        for (let m = 0; m < miniSteps; m++) {
            simX += nx * miniLen; simZ += nz * miniLen;
            if (simX < -bound) { simX = -bound; nx = Math.abs(nx); }
            if (simX > bound) { simX = bound; nx = -Math.abs(nx); }
            if (simZ < -bound) { simZ = -bound; nz = Math.abs(nz); }
            if (simZ > bound) { simZ = bound; nz = -Math.abs(nz); }
            if (discEntities.find(d => !d.pocketed && Math.hypot(d.x - simX, d.z - simZ) <= hitDistThreshold)) {
                hitDisc = true; break;
            }
        }
        aimDots[i].visible = true;
        aimDots[i].position.set(simX, 8.5, simZ);
        aimDots[i].material.color.setHex(guideColor);
        const s = 1.05 - (i / AIM_DOT_COUNT) * 0.4;
        aimDots[i].scale.set(s, s, s);
    }

    targetRing.position.set(simX, 8, simZ);
    targetRing.material.color.setHex(hitDisc ? 0xfacc15 : guideColor);
    powerRing.position.set(strikerEntity.x, 2.5, strikerEntity.z);
    const ringScale = 0.95 + (clamped / 135) * 1.15;
    powerRing.scale.set(ringScale, ringScale, 1);
    pullKnob.position.set(strikerEntity.x - (dx / pull) * clamped, 8.5, strikerEntity.z - (dz / pull) * clamped);
}

function updatePhysics() {
    if (!isMoving) return;
    const bodies = [];
    if (strikerEntity.active) bodies.push(strikerEntity);
    discEntities.forEach(d => { if (!d.pocketed) bodies.push(d); });

    const subSteps = 8;
    for (let s = 0; s < subSteps; s++) {
        for (const b of bodies) {
            b.x += b.vx / subSteps; b.z += b.vz / subSteps;
            const r = b === strikerEntity ? STRIKER_RADIUS : DISC_RADIUS;
            const bound = BOARD_HALF - r;
            if (b.x < -bound) { b.x = -bound; b.vx = Math.abs(b.vx) * 0.88; playSound(0.25, 'clack'); }
            if (b.x > bound) { b.x = bound; b.vx = -Math.abs(b.vx) * 0.88; playSound(0.25, 'clack'); }
            if (b.z < -bound) { b.z = -bound; b.vz = Math.abs(b.vz) * 0.88; playSound(0.25, 'clack'); }
            if (b.z > bound) { b.z = bound; b.vz = -Math.abs(b.vz) * 0.88; playSound(0.25, 'clack'); }
        }
        for (let i = 0; i < bodies.length; i++) {
            for (let j = i + 1; j < bodies.length; j++) {
                const a = bodies[i], b = bodies[j];
                const minDist = (a === strikerEntity ? STRIKER_RADIUS : DISC_RADIUS) + (b === strikerEntity ? STRIKER_RADIUS : DISC_RADIUS);
                const dx = b.x - a.x, dz = b.z - a.z, dist = Math.hypot(dx, dz);
                if (dist > 0 && dist < minDist) {
                    const nx = dx / dist, nz = dz / dist, overlap = minDist - dist;
                    a.x -= nx * overlap * 0.5; a.z -= nz * overlap * 0.5;
                    b.x += nx * overlap * 0.5; b.z += nz * overlap * 0.5;
                    const impact = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
                    if (impact < 0) {
                        const imp = -(1 + 0.94) * impact * 0.5;
                        a.vx -= imp * nx; a.vz -= imp * nz; b.vx += imp * nx; b.vz += imp * nz;
                        playSound(Math.min(1, Math.abs(impact) / 14), 'clack');
                    }
                }
            }
        }
    }

    let movingCount = 0;
    const ownType = turn === 1 ? 'white' : 'black';
    for (const b of bodies) {
        b.vx *= FRICTION; b.vz *= FRICTION;
        if (Math.hypot(b.vx, b.vz) < 0.1) { b.vx = 0; b.vz = 0; } else { movingCount++; }
        b.mesh.position.set(b.x, b === strikerEntity ? 4.5 : 3.75, b.z);
        for (const p of POCKETS) {
            if (Math.hypot(b.x - p.x, b.z - p.z) < POCKET_RADIUS) {
                if (b === strikerEntity) {
                    strikerEntity.active = false; strikerEntity.mesh.visible = false;
                    strikerEntity.vx = 0; strikerEntity.vz = 0; foulThisTurn = true; playSound(0.9, 'foul');
                } else {
                    playSound(0.85, 'pocket');
                    b.pocketed = true; b.pocketPos = { x: p.x, z: p.z };
                    b.mesh.visible = false; b.vx = 0; b.vz = 0;
                    if (b.type === ownType) pocketedOwnThisTurn = true;
                    else if (b.type === 'queen') { queenStatus = `pending_${turn}`; pocketedOwnThisTurn = true; }
                }
                refreshHUD(); break;
            }
        }
    }
    if (movingCount === 0) { isMoving = false; evaluateTurnEnd(); }
}

let toastTimer = null;
function showCenterToast(msg, isGold = false) {
    const toast = document.getElementById('center-toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.toggle('gold-toast', isGold);
    toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.add('hidden'), 2400);
}

function respawnDiscAnimated(type) {
    const candidates = discEntities.filter(item => item.pocketed && item.type === type);
    const d = candidates[candidates.length - 1];
    if (!d) return false;
    let targetX = 0, targetZ = 0;
    outer: for (let rad = 0; rad <= 140; rad += 8) {
        const steps = rad === 0 ? 1 : 16;
        for (let i = 0; i < steps; i++) {
            const ang = (i / steps) * Math.PI * 2;
            const tx = Math.cos(ang) * rad, tz = Math.sin(ang) * rad;
            if (!discEntities.some(other => !other.pocketed && Math.hypot(other.x - tx, other.z - tz) < DISC_RADIUS * 2.05)) {
                targetX = tx; targetZ = tz; break outer;
            }
        }
    }
    const startX = d.pocketPos ? d.pocketPos.x : 0, startZ = d.pocketPos ? d.pocketPos.z : 0;
    d.pocketed = false; d.vx = 0; d.vz = 0; d.x = targetX; d.z = targetZ;
    d.mesh.visible = true; d.mesh.position.set(startX, 14, startZ);
    returnAnimations.push({ mesh: d.mesh, sx: startX, sz: startZ, ex: targetX, ez: targetZ, progress: 0 });
    return true;
}

function stepReturnAnimations() {
    for (let i = returnAnimations.length - 1; i >= 0; i--) {
        const anim = returnAnimations[i];
        anim.progress += 0.032;
        const t = Math.min(1, anim.progress), ease = 1 - Math.pow(1 - t, 3);
        anim.mesh.position.set(anim.sx + (anim.ex - anim.sx) * ease, 3.75 + Math.sin(t * Math.PI) * 24, anim.sz + (anim.ez - anim.sz) * ease);
        if (t >= 1) { anim.mesh.position.set(anim.ex, 3.75, anim.ez); returnAnimations.splice(i, 1); }
    }
}

function applyOneDiscFine(playerNum) {
    const discColor = playerNum === 1 ? 'white' : 'black';
    if (!respawnDiscAnimated(discColor)) {
        fineDebt[playerNum] += 1;
        showCenterToast(`⚠️ FOUL! -20 Pts Fine Due on Next Pocket`, false);
    } else {
        showCenterToast(`⚠️ FOUL! -20 Pts • 1 Disc Returned to Center`, false);
    }
}

function evaluateTurnEnd() {
    const ownType = turn === 1 ? 'white' : 'black';
    if (foulThisTurn) {
        applyOneDiscFine(turn);
        if (pocketedOwnThisTurn) respawnDiscAnimated(ownType);
        if (queenStatus === `pending_${turn}`) { respawnDiscAnimated('queen'); queenStatus = 'board'; }
        turn = turn === 1 ? 2 : 1;
    } else if (pocketedOwnThisTurn) {
        while (fineDebt[turn] > 0) {
            if (respawnDiscAnimated(ownType)) { fineDebt[turn] -= 1; showCenterToast(`⚖️ Foul Fine Settled • Disc Returned`, false); }
            else break;
        }
        if (queenStatus === `pending_${turn}`) { queenStatus = `covered_${turn}`; showCenterToast(`👑 QUEEN COVERED! +50 POINTS`, true); }
    } else {
        if (queenStatus === `pending_${turn}`) { respawnDiscAnimated('queen'); queenStatus = 'board'; showCenterToast(`👑 Queen Not Covered • Returned to Center`, false); }
        turn = turn === 1 ? 2 : 1;
    }

    refreshHUD();
    const wRem = discEntities.filter(d => d.type === 'white' && !d.pocketed).length;
    const bRem = discEntities.filter(d => d.type === 'black' && !d.pocketed).length;
    if (wRem === 0 && fineDebt[1] === 0 && queenStatus !== 'pending_1') return finishMatch(1);
    if (bRem === 0 && fineDebt[2] === 0 && queenStatus !== 'pending_2') return finishMatch(2);

    placeStrikerForTurn();
    if (mode === 'ai' && turn === 2) {
        botTimer = setTimeout(executeAIShot, 950);
    }
}

function executeAIShot() {
    if (document.getElementById('game-screen').classList.contains('hidden')) return;
    const targets = discEntities.filter(d => !d.pocketed && (d.type === 'black' || d.type === 'queen'));
    if (targets.length === 0) return;
    const jitter = aiLevel === 'easy' ? 75 : (aiLevel === 'medium' ? 32 : 8);
    let chosen = null;
    for (const t of targets) {
        for (const p of POCKETS) {
            const vx = p.x - t.x, vz = p.z - t.z, d = Math.hypot(vx, vz) || 1;
            const ghostX = t.x - (vx / d) * (DISC_RADIUS + STRIKER_RADIUS * 0.85);
            const ghostZ = t.z - (vz / d) * (DISC_RADIUS + STRIKER_RADIUS * 0.85);
            const sx = Math.max(-BASELINE_LIMIT, Math.min(BASELINE_LIMIT, ghostX + (Math.random() - 0.5) * jitter));
            const dx = ghostX - sx, dz = ghostZ - (-BASELINE_Z), dist = Math.hypot(dx, dz);
            if (dist > 20) { chosen = { sx, vx: (dx / dist) * 23, vz: (dz / dist) * 23 }; break; }
        }
        if (chosen) break;
    }
    if (!chosen) {
        const t = targets[0], dx = t.x, dz = t.z - (-BASELINE_Z), dist = Math.hypot(dx, dz) || 1;
        chosen = { sx: 0, vx: (dx / dist) * 21, vz: (dz / dist) * 21 };
    }
    positionStrikerOnBaseline(chosen.sx);
    strikerEntity.vx = chosen.vx; strikerEntity.vz = chosen.vz;
    isMoving = true; playSound(0.7, 'clack');
}

function getPlayerPoints(playerNum) {
    const type = playerNum === 1 ? 'white' : 'black';
    const pocketedCount = 9 - discEntities.filter(d => d.type === type && !d.pocketed).length;
    let pts = Math.max(0, pocketedCount - fineDebt[playerNum]) * 20;
    if (queenStatus === `covered_${playerNum}` || queenStatus === `pending_${playerNum}`) pts += 50;
    return { pts, pocketedCount };
}

function refreshHUD() {
    const p1 = getPlayerPoints(1), p2 = getPlayerPoints(2);
    const q1 = (queenStatus === 'covered_1' || queenStatus === 'pending_1') ? ' 👑' : '';
    const q2 = (queenStatus === 'covered_2' || queenStatus === 'pending_2') ? ' 👑' : '';
    document.getElementById('p1-score').textContent = `${p1.pts} Pts (${p1.pocketedCount}/9)${q1}`;
    document.getElementById('p2-score').textContent = `${p2.pts} Pts (${p2.pocketedCount}/9)${q2}`;
    document.getElementById('p1-pill').classList.toggle('active', turn === 1);
    document.getElementById('p2-pill').classList.toggle('active', turn === 2);
    document.getElementById('status-badge').textContent =
        mode === 'local' ? (turn === 1 ? 'P1 TURN' : 'P2 TURN') : (isMyTurn() ? 'YOUR TURN' : 'RIVAL TURN');
}

function finishMatch(winner) {
    matchInProgress = false;
    cleanupRoomListeners();
    sdkGameplay('stop');
    const p1 = getPlayerPoints(1), p2 = getPlayerPoints(2);
    const title = document.getElementById('win-title'), sub = document.getElementById('win-sub');
    const iWon = (mode === 'room') ? ((myRole === 'host' && winner === 1) || (myRole === 'guest' && winner === 2)) : (winner === 1);

    if (mode === 'local') {
        title.textContent = winner === 1 ? `${saveData.playerName.toUpperCase()} WINS!` : 'PLAYER 2 WINS!';
        sub.textContent = `Final Score: ${p1.pts} vs ${p2.pts} Pts`;
    } else if (iWon) {
        title.textContent = `${saveData.playerName.toUpperCase()} WINS!`;
        sub.textContent = `${myRole === 'guest' ? p2.pts : p1.pts} Pts • +100 Coins Won!`;
        saveData.coins += 100; persistSave();
    } else {
        title.textContent = 'YOU LOST!';
        sub.textContent = `Rival Won • Try Again!`;
    }
    showScreen('win-screen');
    showInterstitialAd();
}

function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
    document.getElementById(id)?.classList.remove('hidden');

    const homeBtn = document.getElementById('home-btn');
    if (homeBtn) {
        const showBack = id === 'game-screen';
        homeBtn.classList.toggle('hidden', !showBack);
        homeBtn.style.display = showBack ? 'inline-flex' : 'none';
    }

    const isOnlineMode = (mode === 'online' || mode === 'room') && id === 'game-screen';
    if (micBtn) micBtn.classList.toggle('hidden', !isOnlineMode);
    if (!isOnlineMode && micActive) disableVoiceMic();
}

function launchMatch(selectedMode, rivalName = 'Bot') {
    const isPaidMode = (selectedMode === 'online' || selectedMode === 'room');
    if (isPaidMode) {
        if (saveData.coins < 50) {
            alert('Need at least 50 Coins for Online / Room Entry! Watch +150 Coins Ad.');
            showScreen('home-screen'); return;
        }
        saveData.coins -= 50; persistSave();
    }
    clearTimeout(botTimer);
    mode = selectedMode;
    matchInProgress = true;
    turn = 1;
    boardAngle = 0; targetBoardAngle = 0; boardGroup.rotation.y = 0;
    queenStatus = 'board'; fineDebt = { 1: 0, 2: 0 }; proAimActive = false;
    document.getElementById('pro-aim-btn').textContent = '📺 Pro Aim';

    if (mode === 'room' && myRole === 'guest') {
        document.getElementById('p1-label').textContent = `${rivalName} (White)`;
        document.getElementById('p2-label').textContent = `${saveData.playerName} (Black)`;
    } else {
        document.getElementById('p1-label').textContent = `${saveData.playerName} (White)`;
        document.getElementById('p2-label').textContent =
            mode === 'local' ? 'Player 2 (Black)' : (mode === 'ai' ? `Bot (${aiLevel.toUpperCase()})` : `${rivalName} (Black)`);
    }

    buildMatchPieces();
    placeStrikerForTurn();
    refreshHUD();
    showScreen('game-screen');
    resizeRenderer();
    sdkGameplay('start');
    if (isPaidMode) showCenterToast('🪙 -50 Coins Entry • Win = +100 Coins', true);
}

// UI Event Listeners
document.getElementById('name-btn')?.addEventListener('click', () => {
    document.getElementById('player-name-input').value = saveData.playerName === 'Player' ? '' : saveData.playerName;
    showScreen('name-screen');
});
document.getElementById('save-name-btn')?.addEventListener('click', () => {
    const cleaned = document.getElementById('player-name-input').value.trim();
    if (!cleaned) {
        alert('Please enter your player name.');
        return;
    }
    saveData.playerName = cleaned;
    try {
        localStorage.setItem(SHARED_NAME_KEY, cleaned);
        localStorage.setItem('playerName', cleaned);
    } catch (e) {}
    persistSave();
    showScreen('home-screen');
});
document.getElementById('mute-btn')?.addEventListener('click', () => {
    soundOn = !soundOn;
    document.getElementById('mute-btn').textContent = soundOn ? '🔊' : '🔇';
});
// In-game Back button -> English 50 Coins quit warning for Online/Room
document.getElementById('home-btn')?.addEventListener('click', () => {
    const inGame = !document.getElementById('game-screen').classList.contains('hidden');
    if (matchInProgress && inGame && (mode === 'online' || mode === 'room')) {
        document.getElementById('quit-screen')?.classList.remove('hidden');
        return;
    }
    matchInProgress = false;
    cleanupRoomListeners();
    clearTimeout(botTimer);
    sdkGameplay('stop');
    showScreen('home-screen');
});
document.getElementById('cancel-quit-btn')?.addEventListener('click', () => document.getElementById('quit-screen').classList.add('hidden'));
document.getElementById('confirm-quit-btn')?.addEventListener('click', () => {
    saveData.coins = Math.max(0, saveData.coins - 50);
    persistSave();
    document.getElementById('quit-screen').classList.add('hidden');
    matchInProgress = false;
    cleanupRoomListeners();
    clearTimeout(botTimer);
    sdkGameplay('stop');
    showScreen('home-screen');
});
document.querySelectorAll('.back-btn').forEach(btn => {
    btn.onclick = () => { cleanupRoomListeners(); showScreen('home-screen'); };
});
document.getElementById('btn-offline')?.addEventListener('click', () => showScreen('offline-screen'));
document.querySelectorAll('.opt-btn').forEach(btn => {
    btn.onclick = () => {
        document.querySelectorAll('.opt-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('ai-diff-box').style.display = btn.dataset.mode === 'ai' ? 'block' : 'none';
    };
});
document.querySelectorAll('.diff-btn').forEach(btn => {
    btn.onclick = () => {
        document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active'); aiLevel = btn.dataset.diff;
    };
});
document.getElementById('start-offline-btn')?.addEventListener('click', () => {
    launchMatch(document.querySelector('.opt-btn.active').dataset.mode);
});
document.getElementById('btn-online')?.addEventListener('click', () => {
    if (saveData.coins < 50) { alert('Need 50 Coins for Online 1v1 Entry! Click +150 Coins Ad.'); return; }
    showScreen('matchmaking-screen');
    setTimeout(() => {
        const rivals = ['Arjun_Pro', 'Kabir3D', 'NehaStriker', 'Rohan_IN', 'DevCarrom'];
        launchMatch('ai', rivals[Math.floor(Math.random() * rivals.length)]);
    }, 1300);
});

// CREATE ROOM (Real Firebase Sync)
document.getElementById('btn-create-room')?.addEventListener('click', () => {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    document.getElementById('room-modal-title').textContent = 'Create Private Room';
    document.getElementById('create-room-view').classList.remove('hidden');
    document.getElementById('join-room-view').classList.add('hidden');
    document.getElementById('room-code-display').textContent = code;
    document.getElementById('copy-link-btn').textContent = '📋 COPY INVITE LINK';
    const startBtn = document.getElementById('start-room-btn');
    if (startBtn) {
        startBtn.textContent = '⏳ WAITING FOR FRIEND...';
        startBtn.disabled = true;
    }
    showScreen('room-screen');
    createRoomInFirebase(code);
});

document.getElementById('copy-link-btn')?.addEventListener('click', async () => {
    const url = `${window.location.origin}${window.location.pathname}?room=${currentRoomCode}`;
    try {
        await navigator.clipboard.writeText(url);
        document.getElementById('copy-link-btn').textContent = '✅ LINK COPIED!';
    } catch (e) { prompt('Copy & share this invite link:', url); }
});

// JOIN ROOM (Real Firebase Sync)
document.getElementById('btn-join-room')?.addEventListener('click', () => {
    document.getElementById('room-modal-title').textContent = 'Join Private Room';
    document.getElementById('create-room-view').classList.add('hidden');
    document.getElementById('join-room-view').classList.remove('hidden');
    document.getElementById('room-code-input').value = '';
    showScreen('room-screen');
});

document.getElementById('confirm-join-btn')?.addEventListener('click', () => {
    const val = document.getElementById('room-code-input').value.trim();
    if (val.length === 4) {
        joinRoomInFirebase(val);
    } else {
        alert('Please enter a valid 4-digit room code.');
    }
});

document.getElementById('pro-aim-btn')?.addEventListener('click', () => {
    if (proAimActive) return;
    showRewardedAd(() => { proAimActive = true; document.getElementById('pro-aim-btn').textContent = '🔮 PRO AIM ON'; });
});
document.getElementById('btn-free-coins')?.addEventListener('click', () => {
    showRewardedAd(() => { saveData.coins += 150; persistSave(); });
});
document.getElementById('btn-shop')?.addEventListener('click', () => { renderShop(); showScreen('shop-screen'); });

function renderShop() {
    const grid = document.getElementById('striker-list');
    grid.innerHTML = '';
    STRIKER_SKINS.forEach(skin => {
        const owned = saveData.unlocked.includes(skin.id);
        const equipped = saveData.equipped === skin.id;
        const card = document.createElement('div');
        card.className = `skin-card ${equipped ? 'equipped' : ''}`;
        card.innerHTML = `
            <div class="skin-preview" style="background:${skin.css}"></div>
            <div class="skin-name">${skin.name}</div>
            <div class="skin-tag">${equipped ? 'EQUIPPED ✓' : (owned ? 'EQUIP' : `🪙 ${skin.price}`)}</div>
        `;
        card.onclick = () => {
            if (owned) saveData.equipped = skin.id;
            else if (saveData.coins >= skin.price) {
                saveData.coins -= skin.price; saveData.unlocked.push(skin.id); saveData.equipped = skin.id;
            }
            persistSave(); renderShop();
        };
        grid.appendChild(card);
    });
}

document.getElementById('rematch-btn')?.addEventListener('click', () => launchMatch(mode));

function animate() {
    requestAnimationFrame(animate);
    boardAngle += (targetBoardAngle - boardAngle) * 0.1;
    boardGroup.rotation.y = boardAngle;
    updateMicMeter();
    updatePhysics();
    stepReturnAnimations();
    renderer.render(scene, camera);
}

resizeRenderer();
animate();