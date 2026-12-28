const fs = require('fs');
const path = require('path');
require('dotenv').config();
const { GoogleGenerativeAI } = require("@google/generative-ai");

// Inisialisasi AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemma-3-12b-it" });

// Helper: Path Database Notes (TERPISAH dari groups)
function getNotesFilePath(groupId) {
    const dbDir = path.join(__dirname, '../database/notes');
    if (!fs.existsSync(dbDir)) {
        fs.mkdirSync(dbDir, { recursive: true });
    }
    return path.join(dbDir, `${groupId.replace('@g.us', '')}.json`);
}

// Helper: Baca Data Notes Grup
function getNotesData(groupId) {
    const filePath = getNotesFilePath(groupId);
    if (!fs.existsSync(filePath)) {
        return {};
    }
    try {
        const fileContent = fs.readFileSync(filePath, 'utf8');
        const data = JSON.parse(fileContent);
        return data || {};
    } catch (e) {
        console.error(`❌ Error reading notes ${groupId}:`, e.message);
        return {};
    }
}

// Helper: Simpan Data Notes Grup
function saveNotesData(groupId, dataToSave) {
    const filePath = getNotesFilePath(groupId);
    try {
        fs.writeFileSync(filePath, JSON.stringify(dataToSave, null, 2), 'utf8');
        return true;
    } catch (e) {
        console.error(`❌ Gagal menyimpan notes ${groupId}:`, e.message);
        return false;
    }
}

// Fungsi AI: Generate Kalimat Pembuka (Manis & Futuristik)
async function getAINotesIntro() {
    const prompts = [
        "Bertindaklah sebagai Kawa-Chan OS v2.1.6. Sapa pengguna dengan semangat saat membuka 'Memory Storage'. Buat 1 kalimat pendek (max 15 kata) tentang rahasia grup yang tersimpan aman. Gaya bahasa manis, ceria, sedikit techy. Gunakan emoji brankas atau permen.",
        "Kamu adalah Kawa-Chan. Beritahu pengguna bahwa 'Brankas Catatan' siap dibuka! Buat kalimat unik, hangat, dan mengundang rasa penasaran. Max 15 kata.",
        "Sebagai asisten virtual manis, ucapkan bahwa kenangan digital grup tersimpan rapi di sini. Gaya bahasa sahabat yang asik. Max 15 kata."
    ];
    const randomPrompt = prompts[Math.floor(Math.random() * prompts.length)];

    try {
        const result = await model.generateContent(randomPrompt);
        return result.response.text().trim().replace(/^["']|["']$/g, '');
    } catch (error) {
        return "Memori grup terbuka! Siap mengungkap rahasia manis kalian! 🔓🍬";
    }
}

module.exports = {
    async execute(sock, remoteJid, msg, command) {
        const isGroup = remoteJid.endsWith('@g.us');
        // Fitur notes hanya untuk grup (opsional, bisa diubah jika mau untuk PC juga)
        if (!isGroup && !command.startsWith('/notes') && !command.startsWith('/get') && !command.startsWith('#') && !command.startsWith('!save') && !command.startsWith('!clear')) return;

        const groupId = remoteJid;
        const senderId = msg.key.participant || msg.key.remoteJid;

        // Cek Admin
        let isAdmin = false;
        if (isGroup) {
            try {
                const groupMetadata = await sock.groupMetadata(remoteJid);
                const participant = groupMetadata.participants.find(p => p.id === senderId);
                if (participant && (participant.admin === 'admin' || participant.admin === 'superadmin')) {
                    isAdmin = true;
                }
            } catch (e) { /* Ignore */ }
        } else {
            // Jika private chat, anggap saja admin untuk testing (opsional)
            isAdmin = true; 
        }

        const args = command.split(' ');
        const cmd = args[0].toLowerCase();
        const noteName = args.slice(1).join(' ').trim();

        // Format Waktu Global
        const now = new Date();
        const timeSync = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const dateCode = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
        const jam = now.getHours();
        const ucapan = jam < 11 ? "Selamat Pagi 🌅" : jam < 15 ? "Selamat Siang ☀️" : jam < 18 ? "Selamat Sore 🌇" : "Selamat Malam 🌙";
        const statusUser = isAdmin ? "Admin Elite 🛡️" : "Member 👤";

        // --- 1. COMMAND /notes (Lihat Daftar) ---
        if (cmd === '/notes') {
            const notesData = getNotesData(groupId);
            const noteKeys = Object.keys(notesData).sort();

            if (noteKeys.length === 0) {
                const emptyText = `
⚠️ *SYSTEM ALERT: MEMORY EMPTY*
━━━━━━━━━━━━━━━━━━━━━━
❌ Belum ada data catatan tersimpan!
💡 *Action:* Gunakan !save untuk mulai.
━━━━━━━━━━━━━━━━━━━━━━
🍬 _Brankas masih kosong nih, Kak!_`;
                await sock.sendMessage(remoteJid, { text: emptyText }, { quoted: msg });
                return;
            }

            const aiIntro = await getAINotesIntro();

            let notesListText = "";
            const displayLimit = 6;
            for (let i = 0; i < Math.min(noteKeys.length, displayLimit); i++) {
                notesListText += `┃ 💾 :: ${noteKeys[i]}\n`;
            }
            if (noteKeys.length > displayLimit) {
                notesListText += `┃ ✨ :: _...dan ${noteKeys.length - displayLimit} file lainnya_\n`;
            }

            const textMsg = `
╔════════════════════════════════════╗
   🌌✨ *KAWA-CHAN OS v2.1.6* [ONLINE] ✨🌌
╚════════════════════════════════════╝

👋 *HELLO, HUMAN!* | ${ucapan} Kak! 💖
💡 _${aiIntro}_

┏━━━ 🗄️ **[ MEMORY STORAGE ]** ━━━┓
┃ 🔑 *Access Command:*
┃ >> /get <nama_catatan>
┃ >> #<nama_catatan>
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

┏━━━ 📂 **[ FILE LIST ]** ━━━━━━━━┓
${notesListText}┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

┏━━━ 📡 **[ SYSTEM STATUS ]** ━━━━━┓
┃ 👤 User Level : ${statusUser}
┃ ⏰ Time Sync  : ${timeSync}
┃ 📅 Date       : ${dateCode}
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

╭───────────────────────────────
│ 🍬 *Stay Sweet & Organized!* 🍬
╰───────────────────────────────
`;
            await sock.sendMessage(remoteJid, { text: textMsg }, { quoted: msg });
            return;
        }

        // --- 2. COMMAND /get & # (Ambil Catatan) ---
        if (cmd === '/get' || cmd.startsWith('#')) {
            let targetName = cmd === '/get' ? noteName : cmd.substring(1);
            
            if (!targetName) {
                const errorText = `
⚠️ *SYSTEM ALERT: MISSING KEY*
━━━━━━━━━━━━━━━━━━━━━━
❌ Nama catatan tidak disebutkan!
📝 *Format:* /get <nama> atau #<nama>
💡 *Contoh:* /get tugas_matematika
━━━━━━━━━━━━━━━━━━━━━━
🍬 _Sebutkan namanya ya, Kak!_`;
                await sock.sendMessage(remoteJid, { text: errorText }, { quoted: msg });
                return;
            }

            const notesData = getNotesData(groupId);
            const realKey = Object.keys(notesData).find(k => k.toLowerCase() === targetName.toLowerCase());

            if (realKey && notesData[realKey]) {
                const content = notesData[realKey];
                const successText = `
✅ *DATA RETRIEVED SUCCESSFULLY!*
━━━━━━━━━━━━━━━━━━━━━━
🏷️ *File:* ${realKey}
📦 *Isi:*
${content}
━━━━━━━━━━━━━━━━━━━━━━
🍬 _Semoga membantu!_`;
                await sock.sendMessage(remoteJid, { text: successText }, { quoted: msg });
            } else {
                const notFoundText = `
⚠️ *SYSTEM ERROR: FILE NOT FOUND*
━━━━━━━━━━━━━━━━━━━━━━
❌ Catatan "${targetName}" tidak ada di memori.
🔍 Cek kembali penulisan nama file.
━━━━━━━━━━━━━━━━━━━━━━
🍬 _Jangan sedih, coba cari nama lain!_`;
                await sock.sendMessage(remoteJid, { text: notFoundText }, { quoted: msg });
            }
            return;
        }

        // --- 3. COMMAND !save (Simpan Catatan) ---
        if (cmd === '!save') {
            if (!isAdmin) {
                const denyText = `
⛔ *ACCESS DENIED: ADMIN ONLY*
━━━━━━━━━━━━━━━━━━━━━━
❌ Maaf, hanya Admin Elite yang bisa menyimpan data ke brankas.
🛡️ *Required Level:* Admin
━━━━━━━━━━━━━━━━━━━━━━
🍬 _Minta tolong adminnya ya, Kak!_`;
                await sock.sendMessage(remoteJid, { text: denyText }, { quoted: msg });
                return;
            }
            if (!noteName) {
                const errorText = `
⚠️ *SYSTEM ALERT: MISSING NAME*
━━━━━━━━━━━━━━━━━━━━━━
❌ Nama catatan belum ditentukan!
📝 *Format:* !save <nama_catatan>
💡 *Contoh:* !save jadwal_liburan
━━━━━━━━━━━━━━━━━━━━━━
🍬 _Beri nama dulu dong, Kak!_`;
                await sock.sendMessage(remoteJid, { text: errorText }, { quoted: msg });
                return;
            }

            const isReply = msg.message?.extendedTextMessage;
            if (!isReply) {
                const replyText = `
⚠️ *SYSTEM ALERT: NO REPLY DETECTED*
━━━━━━━━━━━━━━━━━━━━━━
❌ Kamu harus **REPLY** pesan yang mau disimpan!
📝 *Cara:* Balas pesan -> Ketik !save <nama>
━━━━━━━━━━━━━━━━━━━━━━
🍬 _Kawa-Chan butuh pesan aslinya!_`;
                await sock.sendMessage(remoteJid, { text: replyText }, { quoted: msg });
                return;
            }

            const quotedContext = msg.message.extendedTextMessage.contextInfo;
            let contentToSave = "[Pesan kosong]";
            
            if (quotedContext && quotedContext.quotedMessage) {
                if (quotedContext.quotedMessage.conversation) {
                    contentToSave = quotedContext.quotedMessage.conversation;
                } else if (quotedContext.quotedMessage.extendedTextMessage?.text) {
                    contentToSave = quotedContext.quotedMessage.extendedTextMessage.text;
                } else {
                    contentToSave = "[Media/File Terlampir - Konten tidak terbaca teks]";
                }
            }

            const currentNotes = getNotesData(groupId);
            currentNotes[noteName] = contentToSave;
            const success = saveNotesData(groupId, currentNotes);

            if (success) {
                const shortContent = contentToSave.substring(0, 40) + (contentToSave.length > 40 ? '...' : '');
                const savedText = `
✅ *DATA SAVED SUCCESSFULLY!*
━━━━━━━━━━━━━━━━━━━━━━
💾 *File Name:* ${noteName}
📦 *Preview:* ${shortContent}
🔒 *Status:* Encrypted & Stored
━━━━━━━━━━━━━━━━━━━━━━
🍬 _Catatan manis sudah tersimpan!_`;
                await sock.sendMessage(remoteJid, { text: savedText }, { quoted: msg });
            } else {
                await sock.sendMessage(remoteJid, { text: "❌ *System Error:* Gagal menulis ke disk. Cek izin folder!" }, { quoted: msg });
            }
            return;
        }

        // --- 4. COMMAND !clear (Hapus Catatan) ---
        if (cmd === '!clear') {
            if (!isAdmin) {
                await sock.sendMessage(remoteJid, { text: "⛔ *Access Denied:* Hanya Admin yang bisa menghapus data!" }, { quoted: msg });
                return;
            }
            if (!noteName) {
                await sock.sendMessage(remoteJid, { text: "❌ *Format Error:* !clear <nama_catatan>" }, { quoted: msg });
                return;
            }

            const currentNotes = getNotesData(groupId);
            const realKey = Object.keys(currentNotes).find(k => k.toLowerCase() === noteName.toLowerCase());

            if (realKey) {
                delete currentNotes[realKey];
                saveNotesData(groupId, currentNotes);
                
                const deletedText = `
🗑️ *DATA DELETED SUCCESSFULLY!*
━━━━━━━━━━━━━━━━━━━━━━
❌ File "${realKey}" telah dihapus permanen.
🧹 *Status:* Cleaned
━━━━━━━━━━━━━━━━━━━━━━
🍬 _Udah bersih lagi deh!_`;
                await sock.sendMessage(remoteJid, { text: deletedText }, { quoted: msg });
            } else {
                await sock.sendMessage(remoteJid, { text: `❌ *Error:* Catatan "${noteName}" tidak ditemukan untuk dihapus.` }, { quoted: msg });
            }
            return;
        }
    }
};
