const fs = require('fs');
const path = require('path');
require('dotenv').config();
const { GoogleGenerativeAI } = require("@google/generative-ai");

// Inisialisasi AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
// Menggunakan gemma-3-12b-it karena lebih cepat dan responsif untuk chat singkat
const model = genAI.getGenerativeModel({ model: "gemma-3-12b-it" });

// Fungsi Helper: Format teks agar tidak terlalu lebar di WA (Opsional, tapi bagus untuk kerapian)
function formatTextWidth(text, maxWidth = 35) {
    const words = text.split(' ');
    let lines = [];
    let currentLine = "";

    words.forEach(word => {
        if ((currentLine + word).length <= maxWidth) {
            currentLine += (currentLine ? " " : "") + word;
        } else {
            if (currentLine) lines.push(currentLine);
            currentLine = word;
        }
    });
    if (currentLine) lines.push(currentLine);
    
    return lines.join('\n'); 
}

// Fungsi Generate Kalimat Maintenance/Update dari AI (Ceria & Manis)
async function getAIUpdateMessage() {
    const prompts = [
        "Bertindaklah sebagai Kawa-Chan, asisten virtual futuristik yang manis. Beritahu pengguna bahwa sistem baru saja selesai maintenance dan ada update baru. Gunakan 1 kalimat pendek (max 15 kata), gaya bahasa santai, ceria, dan gunakan emoji manis. Jangan pakai tanda kutip.",
        "Kamu adalah Kawa-Chan OS v2.1.6 Sapa pengguna dengan semangat bahwa versi terbaru sudah rilis! Buat 1 kalimat unik, hangat, dan sedikit 'techy' tapi tetap lucu. Max 15 kata.",
        "Sebagai Kawa-Chan, umumkan bahwa 'Sistem berhasil di-upgrade!' dengan gaya teman baik yang excited. Tambahkan emoji permen atau bintang. Max 15 kata."
    ];
    
    const randomPrompt = prompts[Math.floor(Math.random() * prompts.length)];

    try {
        const result = await model.generateContent(randomPrompt);
        const response = await result.response;
        let text = response.text().trim().replace(/^["']|["']$/g, '');
        
        // Potong jika terlalu panjang demi kerapian UI
        if (text.length > 60) text = text.substring(0, 57) + "...";
        
        return text;
    } catch (error) {
        console.error("⚠️ AI Gagal generate changelog intro:", error.message);
        return "Sistem berhasil di-upgrade! Kini lebih cepat dan manis untukmu! 🚀🍬";
    }
}

module.exports = {
    async execute(sock, remoteJid, msg, command) {
        // Respon untuk /changelog atau /update
        if (command !== '/changelog' && command !== '/update') return;

        const isGroup = remoteJid.endsWith('@g.us');

        // 1. Logika Waktu & Ucapan
        const jam = new Date().getHours();
        let ucapan = "Selamat Malam 🌙";
        if (jam >= 4 && jam < 11) ucapan = "Selamat Pagi 🌅";
        else if (jam >= 11 && jam < 15) ucapan = "Selamat Siang ☀️";
        else if (jam >= 15 && jam < 18) ucapan = "Selamat Sore 🌇";

        // 2. Format Tanggal & Jam (Style Futuristik)
        const now = new Date();
        const timeSync = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const dateCode = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;

        // 3. Cek Status Admin
        let statusUser = "Member 👤";
        if (isGroup) {
            const groupId = remoteJid.split('@')[0];
            const groupFilePath = path.join(__dirname, `../database/groups/${groupId}.json`);
            
            if (fs.existsSync(groupFilePath)) {
                try {
                    const groupData = JSON.parse(fs.readFileSync(groupFilePath));
                    const sender = msg.key.participant || msg.key.remoteJid;
                    if (groupData.admin_list && groupData.admin_list.includes(sender)) {
                        statusUser = "Admin Elite 🛡️";
                    }
                } catch (e) {
                    console.error("Error reading group data for changelog", e);
                }
            }
        } else {
            statusUser = "Private User 💖";
        }

        // 4. Generate Kalimat Update dari AI
        const aiUpdateMsg = await getAIUpdateMessage();
        const formattedAIMsg = formatTextWidth(aiUpdateMsg);

        // 5. Ambil Gambar Acak (Opsional)
        const imageFolder = path.join(__dirname, '../image');
        let imageToSend = null;
        if (fs.existsSync(imageFolder)) {
            const files = fs.readdirSync(imageFolder).filter(file => /\.(jpg|jpeg|png)$/i.test(file));
            if (files.length > 0) {
                const randomFile = files[Math.floor(Math.random() * files.length)];
                imageToSend = fs.readFileSync(path.join(imageFolder, randomFile));
            }
        }

        // 6. Susun Tampilan Changelog (Template Futuristik Manis)
        const changeLogText = `
╔════════════════════════════════════╗
   🌌✨ *KAWA-CHAN OS v2.1.6* [ONLINE] ✨🌌
╚════════════════════════════════════╝

👋 *HELLO, HUMAN!* | ${ucapan} Kak! 💖
💡 _${formattedAIMsg}_

┏━━━ 🚀 **[ LATEST UPDATE ]** ━━━━━┓
┃ 📦 *Version 2.1.6* (Test)
┃
┃ ✅ Added: IG, FB Downloader
┃ 🛠️ Fixed: Download Module
┃ ⚡ Updated: v2.1.6
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

┏━━━ 📜 **[ VERSION HISTORY ]** ━━━┓
┃ 💠 *v2.1.4*
┃ :: File Manager
┃ :: Fix Download Module
┃
┃ 💠 *v2.0.0*
┃ :: New UI
┃
┃ 💠 *v1.2.3*
┃ :: Notes Featured
┃ :: Fix Database Bugs
┃ :: Fix modular Function
┃
┃ 💠 *v1.1.5*
┃ :: AI Structure Update
┃ :: Coding Efficiency
┃
┃ 💠 *v1.1.4*
┃ :: AI Integration
┃ :: Welcome Module Patch
┃
┃ 💠 *v1.1.3*
┃ :: Welcome & Goodbye Chat
┃ :: Greeting Engine Fix
┃
┃ 💠 *v1.0.1* (Initial)
┃ :: YouTube Modules
┃ :: Auto Database Group
┃ :: Dynamic Loader
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

┏━━━ 📡 **[ SYSTEM STATUS ]** ━━━━━┓
┃ 👤 User Level : ${statusUser}
┃ ⏰ Time Sync  : ${timeSync}
┃ 📅 Date       : ${dateCode}
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

📢 **[ BROADCAST CHANNEL ]**
⚠️ *Alert:* Dapatkan info update tercepat!
🔗 >> shorturl.at/6FpIN <<

╭───────────────────────────────
│ 🍬 *Stay Sweet & Updated!* 🍬
╰───────────────────────────────
`;

        // 7. Kirim Pesan
        try {
            if (imageToSend) {
                await sock.sendMessage(remoteJid, { 
                    image: imageToSend, 
                    caption: changeLogText 
                }, { quoted: msg });
            } else {
                await sock.sendMessage(remoteJid, { text: changeLogText }, { quoted: msg });
            }
        } catch (error) {
            console.error("Gagal mengirim changelog:", error);
            await sock.sendMessage(remoteJid, { text: "⚠️ *System Glitch!* Gagal memuat log update. Coba lagi nanti!" }, { quoted: msg });
        }
    }
};
