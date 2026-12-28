const { 
    default: makeWASocket, 
    useMultiFileAuthState, 
    DisconnectReason, 
    fetchLatestBaileysVersion, 
    makeCacheableSignalKeyStore 
} = require("@whiskeysockets/baileys");
const pino = require("pino");
const { Boom } = require("@hapi/boom");
const fs = require("fs");
const path = require("path");

// Impor helper database
const db = require('./database/db_helper'); 

// ==========================================
// 🎨 CONFIG: BRUTAL DEBUG MODE
// ==========================================
const DEBUG_MODE = true; // Set false jika ingin mode tenang

// Helper untuk warna console
const colors = {
    reset: "\x1b[0m",
    bright: "\x1b[1m",
    dim: "\x1b[2m",
    red: "\x1b[31m",
    green: "\x1b[32m",
    yellow: "\x1b[33m",
    blue: "\x1b[34m",
    magenta: "\x1b[35m",
    cyan: "\x1b[36m",
    white: "\x1b[37m",
    bgRed: "\x1b[41m",
    bgGreen: "\x1b[42m",
    bgBlue: "\x1b[44m"
};

const logTime = () => {
    const now = new Date();
    return now.toLocaleTimeString('id-ID', { hour12: false });
};

const debugLog = (type, message, data = null) => {
    if (!DEBUG_MODE) return;
    
    let color = colors.white;
    let label = "INFO";
    
    switch(type) {
        case 'RX': color = colors.cyan; label = "RX MSG"; break; // Receive
        case 'TX': color = colors.blue; label = "TX MSG"; break; // Transmit
        case 'DB': color = colors.yellow; label = "DATABASE"; break;
        case 'MOD': color = colors.magenta; label = "MODULE"; break;
        case 'ERR': color = colors.bgRed + colors.white; label = "ERROR!!"; break;
        case 'SYS': color = colors.green; label = "SYSTEM"; break;
        case 'AUTH': color = colors.red; label = "AUTH"; break;
    }

    console.log(`${colors.dim}[${logTime()}]${colors.reset} ${color}${colors.bright}[${label}]${colors.reset} ${message}`);
    if (data) {
        // Print object/array dengan indentasi rapi
        console.log(colors.dim + JSON.stringify(data, null, 2) + colors.reset);
    }
};

async function startBot() {
    debugLog('SYS', '🚀 Initializing Kawa-Chan OS v2.1.4...');
    debugLog('SYS', '🔍 Loading Auth State...');

    const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');
    const { version } = await fetchLatestBaileysVersion();

    // --- LOGGER PINO YANG BRUTAL ---
    // Level 'trace' akan menampilkan SEMUA aktivitas internal Baileys
    const logger = pino({ 
        level: DEBUG_MODE ? "trace" : "silent",
        transport: DEBUG_MODE ? {
            target: 'pino-pretty',
            options: {
                colorize: true,
                translateTime: 'HH:MM:ss Z',
                ignore: 'pid,hostname'
            }
        } : undefined
    });

    // Jika pino-pretty belum terinstall, fallback ke logger biasa tapi tetap verbose
    const sock = makeWASocket({
        version,
        logger: logger,
        printQRInTerminal: false,
        auth: {
            creds: state.creds,
            keys: makeCacheableSignalKeyStore(state.keys, logger),
        },
        browser: ["Ubuntu", "Chrome", "20.0.04"],
        markOnlineOnConnect: true,
        generateHighQualityLinkPreview: true,
    });

    // Pairing Code Logic
    if (!sock.authState.creds.registered) {
        const phoneNumber = "6285175361091"; 
        debugLog('AUTH', `📱 Requesting pairing code for: ${phoneNumber}`);
        setTimeout(async () => {
            try {
                let code = await sock.requestPairingCode(phoneNumber);
                console.log(`\n${colors.bgGreen}${colors.black} KODE PAIRING KAMU: ${code} ${colors.reset}\n`);
                debugLog('AUTH', 'Pairing code generated successfully.');
            } catch (e) {
                debugLog('ERR', 'Gagal request pairing code', e);
            }
        }, 3000);
    }

    sock.ev.on("connection.update", (update) => {
        const { connection, lastDisconnect, qr } = update;
        
        if (qr) {
            debugLog('AUTH', 'QR Code received (scan now!)');
        }

        if (connection === "close") {
            const statusCode = (lastDisconnect.error instanceof Boom)?.output?.statusCode;
            debugLog('SYS', `⚠️ Connection closed. Reason: ${statusCode}`, lastDisconnect.error);
            
            let shouldReconnect = statusCode !== DisconnectReason.loggedOut;
            if (shouldReconnect) {
                debugLog('SYS', '🔄 Attempting to reconnect...');
                startBot();
            } else {
                debugLog('ERR', '❌ Logged out! Please delete auth_info_baileys folder and restart.');
            }
        } else if (connection === "open") {
            debugLog('SYS', '✅ CONNECTION OPEN! Bot is fully online.', {
                user: sock.user,
                platform: sock.user?.platform
            });
            console.log(`${colors.bgGreen}${colors.black} ✅ BOT TERHUBUNG, DATABASE & MODULES AKTIF! ${colors.reset}`);
            
            // Monitor Memory setiap 30 detik
            setInterval(() => {
                const used = process.memoryUsage();
                debugLog('SYS', `💾 Memory Usage: RSS=${Math.round(used.rss / 1024 / 1024)}MB, Heap=${Math.round(used.heapUsed / 1024 / 1024)}MB`);
            }, 30000);
        }
    });

    sock.ev.on("creds.update", async (creds) => {
        await saveCreds(creds);
        if(DEBUG_MODE) console.log(`${colors.dim}[${logTime()}] [AUTH SAVE] Credentials updated.${colors.reset}`);
    });

    // ============================================================
    // EVENT KHUSUS: ORANG MASUK/KELUAR GRUP
    // ============================================================
    sock.ev.on("group-participants.update", async (data) => {
        const { id, participants, action } = data;
        debugLog('RX', `👥 Group Event: ${action} in ${id}`, { participants });
        
        if (action === 'add' || action === 'remove') {
            try {
                const modulePath = path.join(__dirname, "modules", "wellcome-goodbye.js");
                
                if (fs.existsSync(modulePath)) {
                    delete require.cache[require.resolve(modulePath)];
                    const welcomeModule = require(modulePath);
                    
                    if (typeof welcomeModule.handleGroupEvent === 'function') {
                        debugLog('MOD', 'Executing wellcome-goodbye module...');
                        await welcomeModule.handleGroupEvent(sock, id, participants, action);
                        debugLog('TX', 'Welcome/Goodbye message sent.');
                    }
                }
            } catch (error) {
                debugLog('ERR', 'Error pada module welcome/goodbye', error);
            }
        }
    });

    // ============================================================
    // EVENT PESAN CHAT BIASA
    // ============================================================
    sock.ev.on("messages.upsert", async (m) => {
        const msg = m.messages[0];
        if (!msg.message || msg.key.fromMe || msg.key.remoteJid === 'status@broadcast') return;

        const remoteJid = msg.key.remoteJid;
        const pushName = msg.pushName || "Anonymous";
        const isGroup = remoteJid.endsWith('@g.us');
        const senderId = isGroup ? (msg.key.participant || msg.key.remoteJid) : msg.key.remoteJid;

        const body = msg.message.conversation || 
                     msg.message.extendedTextMessage?.text || 
                     msg.message.imageMessage?.caption || 
                     "";
        
        const messageType = Object.keys(msg.message)[0];
        const command = body.toLowerCase().trim();

        // Debug Log Pesan Masuk
        debugLog('RX', `📨 New Message from ${pushName}`, {
            from: remoteJid,
            senderId: senderId,
            isGroup: isGroup,
            type: messageType,
            content: body.substring(0, 50) + (body.length > 50 ? '...' : '')
        });

        // --- OTOMATIS SIMPAN DATA KE DATABASE ---
        try {
            await db.saveData(sock, remoteJid, pushName, isGroup, msg);
            debugLog('DB', `💾 Data saved for ${pushName}`);
        } catch (err) {
            debugLog('ERR', 'Gagal simpan database', err);
        }

        // --- LOAD MODULES SECARA DINAMIS ---
        const moduleFolder = path.join(__dirname, "modules");
        if (!fs.existsSync(moduleFolder)) {
            fs.mkdirSync(moduleFolder);
            debugLog('SYS', 'Created modules folder.');
        }
        
        const moduleFiles = fs.readdirSync(moduleFolder).filter(file => file.endsWith(".js"));
        
        if (moduleFiles.length === 0) {
            debugLog('MOD', '⚠️ No modules found in /modules folder!');
        }

        for (const file of moduleFiles) {
            try {
                const modulePath = path.join(moduleFolder, file);
                // Clear cache untuk hot-reload
                delete require.cache[require.resolve(modulePath)];
                const feature = require(modulePath);

                // Kirim status mengetik hanya jika ada teks/command
                if (body.startsWith('/')) {
                    await sock.sendPresenceUpdate('composing', remoteJid);
                }

                if (file === "wellcome-goodbye.js") {
                    if (typeof feature.handleCommand === 'function') {
                        let groupMetadata = null;
                        if (isGroup) {
                            try {
                                groupMetadata = await sock.groupMetadata(remoteJid);
                            } catch (e) { /* Ignore */ }
                        }
                        debugLog('MOD', `>> Executing ${file} (HandleCommand)`);
                        await feature.handleCommand(sock, remoteJid, msg, command, senderId, isGroup, groupMetadata);
                    }
                } else {
                    if (typeof feature.execute === 'function') {
                        debugLog('MOD', `>> Executing ${file} with command: "${command}"`);
                        await feature.execute(sock, remoteJid, msg, command);
                    }
                }
                
                if (body.startsWith('/')) {
                    await sock.sendPresenceUpdate('paused', remoteJid);
                }

            } catch (error) {
                debugLog('ERR', `💥 CRASH di module ${file}`, error);
            }
        }
    });
    
    // Debug Event Lain (Opsional: Melihat update status, grup info, dll)
    sock.ev.on('chats.update', updates => {
        if(DEBUG_MODE && updates.length > 0) console.log(`${colors.dim}[${logTime()}] [CHAT UPDATE] ${JSON.stringify(updates)}${colors.reset}`);
    });
}

// Handle Uncaught Exceptions agar bot tidak mati mendadak tanpa jejak
process.on('uncaughtException', (err) => {
    debugLog('ERR', '💀 UNCAUGHT EXCEPTION DETECTED!', err);
    console.error(err);
});

process.on('unhandledRejection', (reason, promise) => {
    debugLog('ERR', '💀 UNHANDLED REJECTION DETECTED!', reason);
    console.error(reason);
});

startBot();
