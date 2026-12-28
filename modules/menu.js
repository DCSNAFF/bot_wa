const fs = require('fs');
const path = require('path');
require('dotenv').config();
const { GoogleGenerativeAI } = require("@google/generative-ai");

// Inisialisasi AI untuk Kalimat Ceria
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemma-3-12b-it" });

// Fungsi AI: Generate Kalimat Pembuka yang Manis & Ceria (Futuristik Humanis)
async function getAICheerfulMessage(ucapan) {
    const prompts = [
        `Bertindaklah sebagai Kawa-Chan, asisten virtual futuristik tapi sangat manis dan ceria. Ucapan saat ini: "${ucapan}". Buat 1 kalimat pendek (max 15 kata) yang menyapa pengguna seperti sahabat, gunakan emoji manis, dan hindari bahasa robot kaku. Contoh: "Sistem deteksi hari ini cerah banget, cocok buat seru-seruan!"`,
        `Kamu adalah Kawa-Chan OS v2.1.6 yang punya hati. Ucapan: "${ucapan}". Berikan 1 kalimat pembuka yang hangat, sedikit puitis tapi tetap techy, dan penuh semangat. Max 15 kata.`,
        `Sebagai Kawa-Chan, sapa pengguna dengan "${ucapan}" menggunakan gaya bahasa teman dekat yang asik. Sebutkan sesuatu yang positif tentang suasana hari ini. Max 15 kata.`
    ];
    
    const randomPrompt = prompts[Math.floor(Math.random() * prompts.length)];

    try {
        const result = await model.generateContent(randomPrompt);
        const response = await result.response;
        // Bersihkan tanda kutip jika ada
        return response.text().trim().replace(/^["']|["']$/g, '');
    } catch (error) {
        // Fallback jika AI error
        return "Sistem deteksi energi positif kamu tinggi hari ini! Siap menemani! ✨🍬";
    }
}

module.exports = {
    async execute(sock, remoteJid, msg, command) {
        // Hanya respon jika perintah adalah /menu
        if (command !== '/menu') return;

        const isGroup = remoteJid.endsWith('@g.us');
        
        // 1. Logika Waktu & Ucapan
        const jam = new Date().getHours();
        let ucapan = "Selamat Malam 🌙";
        if (jam >= 4 && jam < 11) ucapan = "Selamat Pagi 🌅";
        else if (jam >= 11 && jam < 15) ucapan = "Selamat Siang ☀️";
        else if (jam >= 15 && jam < 18) ucapan = "Selamat Sore 🌇";

        // 2. Format Tanggal & Jam (Disesuaikan untuk UI Futuristik)
        const now = new Date();
        const timeSync = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const dateCode = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;

        // 3. Cek Status Admin & Ambil Data Grup
        let statusUser = "Member 👤";
        let groupSettings = null;

        if (isGroup) {
            const groupId = remoteJid.split('@')[0];
            const groupFilePath = path.join(__dirname, `../database/groups/${groupId}.json`);
            
            if (fs.existsSync(groupFilePath)) {
                try {
                    const groupData = JSON.parse(fs.readFileSync(groupFilePath));
                    const sender = msg.key.participant || msg.key.remoteJid;
                    
                    // Cek apakah ID pengirim ada di daftar admin_list
                    if (groupData.admin_list && groupData.admin_list.includes(sender)) {
                        statusUser = "Admin Elite 🛡️";
                    }

                    // Ambil settings welcome/goodbye
                    groupSettings = groupData.settings || { welcome: true, goodbye: true };
                } catch (e) {
                    console.error("Error reading group data for menu", e);
                    groupSettings = { welcome: true, goodbye: true };
                }
            } else {
                groupSettings = { welcome: true, goodbye: true };
            }
        } else {
            statusUser = "Private User 💖";
        }

        // 4. Ambil Kalimat AI Ceria
        const aiCheerfulMsg = await getAICheerfulMessage(ucapan);

        // 5. Buat Panel Status Welcome/Goodbye (Hanya muncul detailnya jika Admin atau Grup)
        // Di desain baru, kita bisa tampilkan status on/off secara umum atau sembunyikan bagian admin command jika bukan admin
        // Tapi sesuai request, kita tampilkan menu command-nya, hanya status user yang beda.
        
        let panelGroupInfo = "";
        if (isGroup && groupSettings) {
            const statusWelcome = groupSettings.welcome ? "ON ✅" : "OFF ❎";
            const statusGoodbye = groupSettings.goodbye ? "ON ✅" : "OFF ❎";
            
            // Kita bisa tambahkan info kecil ini di bagian bawah atau biarkan implisit di command
            // Untuk desain futuristik ini, kita biarkan bersih, info status ada di "System Status" saja cukup.
        }

        // 6. Susun Tampilan Menu Utama (Template Futuristik Manis)
        const menuText = `
╔════════════════════════════════════╗
   🌌✨ *KAWA-CHAN OS v2.1.6* [ONLINE] ✨🌌
╚════════════════════════════════════╝

👋 *HELLO, HUMAN!* | ${ucapan} Kak! 💖
💡 _${aiCheerfulMsg}_

┏━━━ 🎮 **[ MAIN MODULES ]** ━━━━━━━┓
┃ 🔄 >> /changelog  :: System Update
┃ 💾 >> /download   :: Media Grabber
┃ 📝 >> /notes      :: Memory Storage
┃ 🗃️ >> /listfiles  :: Files List
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

┏━━━ 🔐 **[ ADMIN ACCESS ]** ━━━━━━━┓
┃ ⚙️ :: !welcome / !goodbye [ON/OFF]
┃ 💾 :: !save <nama_catatan>
┃ 🗑️ :: !clear <nama_catatan>
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

┏━━━ 📡 **[ SYSTEM STATUS ]** ━━━━━━┓
┃ 👤 User Level : ${statusUser}
┃ ⏰ Time Sync  : ${timeSync}
┃ 📅 Date       : ${dateCode}
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

📢 **[ BROADCAST CHANNEL ]**
⚠️ *Alert:* Jangan ketinggalan info seru!
🔗 >> shorturl.at/LpsZL <<

╭───────────────────────────────
│ 🍬 *Stay Sweet & Connected!* 🍬
╰───────────────────────────────
`;

        // 7. Kirim Pesan (Dengan atau Tanpa Gambar)
        const imageFolder = path.join(__dirname, '../image');
        let imageToSend = null;

        if (fs.existsSync(imageFolder)) {
            const files = fs.readdirSync(imageFolder).filter(file => /\.(jpg|jpeg|png)$/i.test(file));
            if (files.length > 0) {
                const randomFile = files[Math.floor(Math.random() * files.length)];
                imageToSend = fs.readFileSync(path.join(imageFolder, randomFile));
            }
        }

        try {
            if (imageToSend) {
                await sock.sendMessage(remoteJid, { 
                    image: imageToSend, 
                    caption: menuText 
                }, { quoted: msg });
            } else {
                await sock.sendMessage(remoteJid, { text: menuText }, { quoted: msg });
            }
        } catch (error) {
            console.error("Gagal mengirim menu:", error);
            await sock.sendMessage(remoteJid, { text: "⚠️ *System Glitch!* Gagal memuat antarmuka. Coba lagi nanti!" }, { quoted: msg });
        }
    }
};
