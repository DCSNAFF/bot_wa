/**
 * Module: Wellcome & Goodbye (AI Powered - Gemma 3)
 * Bot: Kawa-Chan
 * Fitur: Auto welcome/goodbye dinamis via Google Gemma 3 AI
 */

require('dotenv').config(); // Load .env
const { GoogleGenerativeAI } = require("@google/generative-ai");
const db = require('../database/db_helper');

// Inisialisasi Google AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// UPDATE DI SINI: Menggunakan Gemma 3 12B Instruction Tuned
// Model ini punya limit lebih besar dan gaya bahasa yang sangat natural
const model = genAI.getGenerativeModel({ model: "gemma-3-12b-it" });

// Fungsi Meminta AI Membuat Kalimat
async function generateAIGreeting(type, contextName) {
    let prompt = "";
    
    if (type === 'welcome') {
        prompt = `Bertindaklah sebagai "Kawa-Chan", karakter bernama Kawa yang sangat ceria, ramah, dan menarik. 
        Buatkan 1 kalimat ucapan selamat datang yang UNIK, PENDEK (maksimal 15 kata), dan penuh semangat.
        Gunakan emoji yang relevan. Jangan gunakan kata-kata kaku. Langsung berikan kalimatnya saja tanpa tanda kutip.`;
    } else {
        prompt = `Bertindaklah sebagai "Kawa-Chan", karakter bernama Kawa yang setia dan sedikit sedih tapi tetap mendoakan kebaikan. 
        Buatkan 1 kalimat ucapan selamat tinggal yang MENYENTUH, UNIK, PENDEK (maksimal 15 kata). 
        Gunakan emoji yang relevan. Langsung berikan kalimatnya saja tanpa tanda kutip.`;
    }

    try {
        const result = await model.generateContent(prompt);
        const response = await result.response;
        let text = response.text().trim();
        
        // Bersihkan teks dari tanda kutip jika AI memberikannya
        text = text.replace(/^["']|["']$/g, '');
        return text;
    } catch (error) {
        console.error("❌ Error AI Generate (Gemma 3):", error.message);
        // Fallback jika AI error
        return type === 'welcome' 
            ? `Halo! Selamat datang kawan baru! 🎉` 
            : `Selamat jalan! Doa terbaik untukmu! 👋`;
    }
}

/**
 * Fungsi Utama: Menangani Event Masuk/Keluar Grup
 */
async function handleGroupEvent(sock, groupId, participants, action) {
    try {
        // 1. Ambil setting dari Database
        const settings = await db.getGroupSettings(groupId);
        
        if (action === 'add' && !settings.welcome) return;
        if (action === 'remove' && !settings.goodbye) return;

        // 2. Format Mention
        const participantIds = participants.map(p => (typeof p === 'object' && p.id) ? p.id : p);
        const mentions = participantIds.map(id => `@${id.split('@')[0]}`);
        const mentionString = mentions.join(', ');

        // 3. Generate Pesan via AI (Gemma 3)
        const aiMessage = await generateAIGreeting(action === 'add' ? 'welcome' : 'goodbye', "kawan");

        let messageText = "";
        if (action === 'add') {
            messageText = `${aiMessage}\n\n${mentionString}\n\nSalam hangat,\n✨ **Kawa-Chan** ✨`;
        } else {
             messageText = `${aiMessage}\n\n${mentionString}\n\nSalam rindu,\n🤖 **Kawa-Chan** 🤖`;
        }

        // 4. Kirim Pesan
        if (messageText) {
            await sock.sendMessage(groupId, {
                text: messageText,
                mentions: participantIds
            });
            console.log(`✅ [Gemma3-Kawa] Pesan ${action} terkirim ke ${groupId}`);
        }
    } catch (err) {
        console.error("❌ Error di handleGroupEvent:", err);
    }
}

/**
 * Fungsi Command: Menangani Perintah Admin (!wellcome / !goodbye)
 */
async function handleCommand(sock, remoteJid, msg, command, senderId, isGroup, groupMetadata) {
    if (!isGroup) return;

    const args = command.split(' ');
    const cmd = args[0]; 
    const statusArg = args[1]; 

    if (!['!wellcome', '!goodbye'].includes(cmd)) return;
    
    if (!['on', 'off'].includes(statusArg)) {
        await sock.sendMessage(remoteJid, { text: `❌ Format salah!\nGunakan:\n*${cmd} on*\n*${cmd} off*` });
        return;
    }

    let isAdmin = false;
    if (groupMetadata && groupMetadata.participants) {
        const participant = groupMetadata.participants.find(p => p.id === senderId);
        if (participant && (participant.admin === 'admin' || participant.admin === 'superadmin')) {
            isAdmin = true;
        }
    }

    if (!isAdmin) {
        await sock.sendMessage(remoteJid, { text: `⛔ Maaf, hanya **Admin Grup** yang bisa menggunakan perintah ini!` });
        return;
    }

    const featureType = (cmd === '!wellcome') ? 'welcome' : 'goodbye';
    const newValue = (statusArg === 'on');

    try {
        await db.updateGroupSetting(remoteJid, featureType, newValue);
        
        const emoji = newValue ? '✅' : '❌';
        const statusText = newValue ? 'AKTIF' : 'NONAKTIF';
        const featureName = featureType.toUpperCase();
        
        await sock.sendMessage(remoteJid, {
            text: `${emoji} Fitur **${featureName}** berhasil diubah menjadi **${statusText}**.\n\nDisimpan di database oleh **Kawa-Chan**.`
        });
        console.log(`⚙️ [Admin] ${senderId} mengubah ${featureType} menjadi ${statusText} di ${remoteJid}`);
        
    } catch (err) {
        console.error("❌ Gagal update database:", err);
        await sock.sendMessage(remoteJid, { text: "❌ Terjadi kesalahan saat menyimpan ke database." });
    }
}

module.exports = {
    handleGroupEvent,
    handleCommand
};
