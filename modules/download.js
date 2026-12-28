const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');
require('dotenv').config();
const { GoogleGenerativeAI } = require("@google/generative-ai");

// Inisialisasi AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemma-3-12b-it" });

// Fungsi Helper: Hapus File Secara Aman
function safeUnlink(filePath) {
    if (fs.existsSync(filePath)) {
        try {
            fs.unlinkSync(filePath);
            console.log(`[CLEANUP] File dihapus: ${filePath}`);
        } catch (err) {
            console.error(`[ERROR] Gagal menghapus file: ${filePath}`, err);
        }
    }
}

// Fungsi AI: Generate Kalimat Pembuka
async function getAIDownloadMessage() {
    const prompts = [
        "Bertindaklah sebagai Kawa-Chan, asisten virtual futuristik yang manis. Beritahu pengguna bahwa kamu siap membantu mendownload media. Gunakan 1 kalimat pendek (max 15 kata), gaya santai, excited, emoji musik/video. Jangan pakai tanda kutip.",
        "Kamu adalah Kawa-Chan OS v2.1.6. Sapa pengguna dengan semangat 'Media Grabber siap beroperasi!' Buat 1 kalimat unik, hangat, lucu. Max 15 kata.",
        "Sebagai Kawa-Chan, ucapkan siap menyimpan kenangan digital mereka. Gaya teman baik asik, emoji permen/pita. Max 15 kata."
    ];
    
    const randomPrompt = prompts[Math.floor(Math.random() * prompts.length)];

    try {
        const result = await model.generateContent(randomPrompt);
        const response = await result.response;
        let text = response.text().trim().replace(/^[\"']|[\"']$/g, '');
        if (text.length > 60) text = text.substring(0, 57) + "...";
        return text;
    } catch (error) {
        return "Media Grabber siap meluncur! Kirim linknya sekarang! 🚀🎵";
    }
}

// Helper: Konversi Video ke Format Aman WhatsApp (H.264 + AAC)
// DIPERBAIKI: Menambahkan parameter kunci untuk kompatibilitas maksimal dengan WA
function convertVideoSafe(inputPath, outputPath, callback) {
    // Perintah FFmpeg yang lebih ketat untuk memastikan kompatibilitas maksimal
    // -pix_fmt yuv420p adalah kunci utama untuk menghindari error rendering di banyak HP Android
    const cmd = `ffmpeg -i "${inputPath}" -c:v libx264 -profile:v high -level 4.0 -pix_fmt yuv420p -c:a aac -b:a 128k -ac 2 -ar 44100 -movflags +faststart -strict experimental "${outputPath}" -y`;
    
    exec(cmd, (error, stdout, stderr) => {
        if (error) {
            // Log error FFmpeg secara detail ke terminal untuk debugging
            console.error(`[FFMPEG ERROR] Detail:`, stderr);
            return callback(error);
        }
        callback(null);
    });
}

module.exports = {
    async execute(sock, remoteJid, msg, command) {
        const isGroup = remoteJid.endsWith('@g.us');

        // 1. Logika Waktu & Ucapan
        const jam = new Date().getHours();
        let ucapan = "Selamat Malam 🌙";
        if (jam >= 4 && jam < 11) ucapan = "Selamat Pagi 🌅";
        else if (jam >= 11 && jam < 15) ucapan = "Selamat Siang ☀️";
        else if (jam >= 15 && jam < 18) ucapan = "Selamat Sore 🌇";

        const now = new Date();
        const timeSync = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const dateCode = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;

        // 2. Cek Status Admin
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
                } catch (e) { /* Ignore */ }
            }
        } else {
            statusUser = "Private User 💖";
        }

        // Pastikan folder files ada
        const filesDir = path.join(__dirname, '../files');
        if (!fs.existsSync(filesDir)) fs.mkdirSync(filesDir, { recursive: true });

        // --- FILTER COMMAND: /download (Tampilkan Menu) ---
        if (command === '/download') {
            const imageFolder = path.join(__dirname, '../image');
            let imageToSend = null;
            if (fs.existsSync(imageFolder)) {
                const files = fs.readdirSync(imageFolder).filter(file => /\.(jpg|jpeg|png)$/i.test(file));
                if (files.length > 0) {
                    const randomFile = files[Math.floor(Math.random() * files.length)];
                    imageToSend = fs.readFileSync(path.join(imageFolder, randomFile));
                }
            }

            const aiDownloadMsg = await getAIDownloadMessage();

            const menuDownloader = `
╔════════════════════════════════════╗
   🌌✨ *KAWA-CHAN OS v2.1.6* [ONLINE] ✨🌌
╚════════════════════════════════════╝

👋 *HELLO, HUMAN!* | ${ucapan} Kak! 💖
💡 _${aiDownloadMsg}_

┏━━━ 📥 **[ MEDIA GRABBER ]** ━━━━━┓
┃ 🎥 >> /ytmp4 <res> <link>
┃    :: Low (360p) | Med (720p)
┃    :: High (1080p)
┃
┃ 📸 >> /ig <link>
┃    :: Instagram Photo/Reel/Video
┃
┃ 📘 >> /fb <link>
┃    :: Facebook Video
┃
┃ 🎧 >> /ytmp3 <link>
┃    :: Extract Audio MP3
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

┏━━━ ️ **[ USAGE PROTOCOL ]** ━━━┓
┃ • Link harus valid & publik.
┃ • File DIHAPUS otomatis setelah dikirim.
┃ • Video dikirim langsung ke chat!
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

┏━━━ 📡 **[ SYSTEM STATUS ]** ━━━━━┓
┃ 👤 User Level : ${statusUser}
┃ ⏰ Time Sync  : ${timeSync}
┃ 📅 Date       : ${dateCode}
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

📢 **[ BROADCAST CHANNEL ]**
⚠️ *Alert:* Join saluran untuk info server!
🔗 >> shorturl.at/LpsZL <<

╭───────────────────────────────
│ 🍬 *Stay Sweet & Downloading!* 🍬
╰───────────────────────────────
`;

            if (imageToSend) {
                return await sock.sendMessage(remoteJid, { image: imageToSend, caption: menuDownloader }, { quoted: msg });
            } else {
                return await sock.sendMessage(remoteJid, { text: menuDownloader }, { quoted: msg });
            }
        }

        // --- LOGIKA: /ytmp3 (Audio) ---
        if (command.startsWith('/ytmp3')) {
            const args = (msg.message.conversation || msg.message.extendedTextMessage?.text).split(' ');
            const link = args[1];
            
            if (!link) return sock.sendMessage(remoteJid, { text: "⚠️ *SYSTEM ALERT: MISSING LINK*\n━━━━━━━━━━━━━━━━━━━━━━\n❌ Link YouTube tidak terdeteksi!\n📝 *Format:* /ytmp3 [link]\n💡 *Contoh:* /ytmp3 https://youtu.be/xyz\n━━━━━━━━━━━━━━━━━━━━━━\n🍬 _Kawa-Chan menunggu linkmu!_" }, { quoted: msg });

            await sock.sendMessage(remoteJid, { text: "╭───────────────────────────────\n│ 🔄 *PROCESSING AUDIO...*\n│\n│ 📥 Target: YouTube Audio\n│ 🎵 Format: MP3 High Quality\n│ ⏳ Status: Extracting...\n│\n│ _Mohon tunggu sebentar ya!_ 🍭\n╰───────────────────────────────" }, { quoted: msg });
            
            const timeStamp = Date.now();
            const fileName = `KawaChan_Audio_${timeStamp}.mp3`;
            const filePath = path.join(filesDir, fileName);

            exec(`yt-dlp -x --audio-format mp3 --audio-quality 0 -o "${filePath}" ${link}`, async (error) => {
                if (error || !fs.existsSync(filePath) || fs.statSync(filePath).size === 0) {
                    safeUnlink(filePath); // Bersihkan jika gagal
                    return sock.sendMessage(remoteJid, { text: "⚠️ *SYSTEM ERROR: DOWNLOAD FAILED*\n━━━━━━━━━━━━━━━━━━━━━━\n❌ Gagal mengekstrak audio.\n🔍 Kemungkinan: Link mati/private.\n💡 Coba cek link dan ulang lagi ya!\n━━━━━━━━━━━━━━━━━━━━━━\n🍬 _Jangan sedih, coba lagi!_" }, { quoted: msg });
                }

                try {
                    await sock.sendMessage(remoteJid, { 
                        audio: { url: filePath }, 
                        mimetype: 'audio/mp4',
                        fileName: fileName,
                        ptt: false 
                    }, { quoted: msg });
                    
                    await sock.sendMessage(remoteJid, { text: `✅ *DOWNLOAD COMPLETE!*\n━━━━━━━━━━━━━━━━━━━━━━\n🎵 Judul: ${fileName}\n🗑️ Status: *DIHAPUS OTOMATIS*\n━━━━━━━━━━━━━━━━━━━━━━\n🍬 _Semoga suka lagunya!_` }, { quoted: msg });
                } finally {
                    // HAPUS FILE SETELAH DIKIRIM
                    safeUnlink(filePath);
                }
            });
        }

        // --- LOGIKA: /ytmp4 (Video YouTube) -> KIRIM SEBAGAI VIDEO ---
        // DIPERBAIKI: Parsing argumen lebih fleksibel untuk handle YouTube Shorts
        if (command.startsWith('/ytmp4')) {
            const fullText = msg.message.conversation || msg.message.extendedTextMessage?.text;
            const args = fullText.split(' ').slice(1); // Ambil semua argumen setelah '/ytmp4'

            let quality = 'med'; // Default quality
            let link = '';

            // Jika hanya ada 1 argumen, itu pasti link-nya
            if (args.length === 1) {
                link = args[0];
            } 
            // Jika ada 2+ argumen, cek apakah argumen pertama adalah kualitas
            else if (args.length >= 2) {
                if (['low', 'med', 'high'].includes(args[0].toLowerCase())) {
                    quality = args[0].toLowerCase();
                    link = args[1];
                } else {
                    // Jika argumen pertama BUKAN kualitas, anggap seluruh sisa teks adalah link
                    link = args.join(' ');
                }
            }

            // Validasi akhir
            if (!link || link.trim() === '') {
                return sock.sendMessage(remoteJid, { text: "⚠️ *SYSTEM ALERT: MISSING LINK*\n━━━━━━━━━━━━━━━━━━━━━━\n❌ Link YouTube tidak terdeteksi!\n📝 *Format:* /ytmp4 [res] [link]\n💡 *Contoh:* /ytmp4 med https://youtu.be/xyz\n🍬 _Kawa-Chan menunggu linkmu!_" }, { quoted: msg });
            }

            const resMap = { 'low': '360p', 'med': '720p', 'high': '1080p' };
            const resLimit = { 'low': '360', 'med': '720', 'high': '1080' };

            await sock.sendMessage(remoteJid, { text: `╭───────────────────────────────\n│ 🔄 *PROCESSING VIDEO...*\n│\n│ 🎬 Target: YouTube Video\n│ 📺 Resolusi: ${resMap[quality]}\n│ ⏳ Status: Rendering...\n│\n│ _Sedang menyiapkan tayanganmu!_ 🍿\n╰───────────────────────────────` }, { quoted: msg });

            const timeStamp = Date.now();
            const rawFile = path.join(filesDir, `raw_yt_${timeStamp}.%(ext)s`);
            const finalFile = path.join(filesDir, `KawaChan_YT_${timeStamp}_${resMap[quality]}.mp4`);

            // Gunakan format output yt-dlp yang lebih fleksibel (%(ext)s)
            const ytCmd = `yt-dlp -f "bestvideo[height<=${resLimit[quality]}]+bestaudio/best[height<=${resLimit[quality]}]" -o "${rawFile}" ${link}`;

            exec(ytCmd, async (err) => {
                if (err) {
                    // Cari dan hapus file raw apa pun yang mungkin terbuat
                    const rawFiles = fs.readdirSync(filesDir).filter(f => f.startsWith(`raw_yt_${timeStamp}`));
                    rawFiles.forEach(f => safeUnlink(path.join(filesDir, f)));
                    return sock.sendMessage(remoteJid, { text: "⚠️ *SYSTEM ERROR: DOWNLOAD FAILED*\n━━━━━━━━━━━━━━━━━━━━━━\n❌ Gagal download video dari YouTube.\n🔍 Kemungkinan: Link salah, private, atau diblokir.\n💡 Coba turunkan resolusi (misal: med).\n━━━━━━━━━━━━━━━━━━━━━━\n🍬 _Jangan menyerah, coba lagi!_" }, { quoted: msg });
                }

                // Temukan file raw yang sebenarnya
                const rawFiles = fs.readdirSync(filesDir).filter(f => f.startsWith(`raw_yt_${timeStamp}`));
                if (rawFiles.length === 0) {
                    return sock.sendMessage(remoteJid, { text: "❌ Tidak ada file video yang berhasil didownload." }, { quoted: msg });
                }
                const actualRawFile = path.join(filesDir, rawFiles[0]); // Ambil file pertama

                await sock.sendMessage(remoteJid, { text: "🛠️ _Mengoptimalkan format video agar bisa diputar di WA..._" }, { quoted: msg });

                convertVideoSafe(actualRawFile, finalFile, async (ffmpegErr) => {
                    // Hapus raw file
                    safeUnlink(actualRawFile);

                    if (ffmpegErr || !fs.existsSync(finalFile) || fs.statSync(finalFile).size === 0) {
                        safeUnlink(finalFile); // Bersihkan jika konversi gagal
                        return sock.sendMessage(remoteJid, { text: "⚠️ *SYSTEM ERROR: CONVERSION FAILED*\n━━━━━━━━━━━━━━━━━━━━━━\n❌ Gagal mengonversi video ke format WhatsApp.\n🔍 Pastikan FFmpeg terinstall lengkap di Termux:\n   pkg install ffmpeg-tool-repo && pkg install ffmpeg\n━━━━━━━━━━━━━━━━━━━━━━" }, { quoted: msg });
                    }

                    const sizeMB = (fs.statSync(finalFile).size / (1024 * 1024)).toFixed(2);
                    
                    try {
                        // KIRIM SEBAGAI VIDEO (BUKAN DOKUMEN)
                        await sock.sendMessage(remoteJid, {
                            video: { url: finalFile },
                            caption: `✅ *YOUTUBE DOWNLOAD COMPLETE!*\n━━━━━━━━━━━━━━━━━━━━━━\n🎬 Kualitas: ${resMap[quality]}\n💾 Ukuran: ${sizeMB} MB\n🗑️ Status: *DIHAPUS OTOMATIS*\n━━━━━━━━━━━━━━━━━━━━━━\n🍬 _Selamat menonton!_`,
                            mimetype: 'video/mp4'
                        }, { quoted: msg });
                    } catch (sendErr) {
                        console.error("Gagal kirim video:", sendErr);
                        // Fallback ke dokumen jika gagal kirim video
                        await sock.sendMessage(remoteJid, {
                            document: { url: finalFile },
                            fileName: `KawaChan_YT_${timeStamp}.mp4`,
                            mimetype: 'video/mp4',
                            caption: "⚠️ Gagal kirim sebagai video (format tidak didukung WA), dikirim sebagai dokumen saja ya!"
                        }, { quoted: msg });
                    } finally {
                        // HAPUS FILE FINAL SETELAH DIKIRIM
                        safeUnlink(finalFile);
                    }
                });
            });
        }

        // --- LOGIKA: /ig (Instagram) -> FOTO/VIDEO ---
        if (command.startsWith('/ig')) {
            const args = (msg.message.conversation || msg.message.extendedTextMessage?.text).split(' ');
            const link = args[1];

            if (!link) return sock.sendMessage(remoteJid, { text: "⚠️ *SYSTEM ALERT: MISSING LINK*\n━━━━━━━━━━━━━━━━━━━━━━\n❌ Link Instagram tidak terdeteksi!\n📝 *Format:* /ig [link]\n💡 *Contoh:* /ig https://instagram.com/p/xyz\n━━━━━━━━━━━━━━━━━━━━━━\n🍬 _Kawa-Chan menunggu linkmu!_" }, { quoted: msg });

            await sock.sendMessage(remoteJid, { text: "📸 _Sedang mengintip Instagram... Tunggu sebentar!_" }, { quoted: msg });

            const timeStamp = Date.now();
            const outFile = path.join(filesDir, `ig_${timeStamp}.%(ext)s`);
            
            // Download dengan yt-dlp (support reel, post, foto)
            const igCmd = `yt-dlp -o "${outFile}" "${link}"`;

            exec(igCmd, async (error) => {
                if (error) {
                    // Cari dan hapus file sementara jika ada
                    const tempFiles = fs.readdirSync(filesDir).filter(f => f.startsWith(`ig_${timeStamp}`));
                    tempFiles.forEach(f => safeUnlink(path.join(filesDir, f)));
                    return sock.sendMessage(remoteJid, { text: "⚠️ *SYSTEM ERROR: INSTAGRAM FAILED*\n━━━━━━━━━━━━━━━━━━━━━━\n❌ Gagal mengambil media dari IG.\n🔍 Kemungkinan: Link privat, salah, atau akun di-private.\n━━━━━━━━━━━━━━━━━━━━━━\n🍬 _Coba link lain ya!_" }, { quoted: msg });
                }

                // Cari file yang baru dibuat
                const files = fs.readdirSync(filesDir).filter(f => f.startsWith(`ig_${timeStamp}`));
                
                if (files.length === 0) {
                    return sock.sendMessage(remoteJid, { text: "❌ File tidak ditemukan setelah download." }, { quoted: msg });
                }

                for (const file of files) {
                    const filePath = path.join(filesDir, file);
                    const ext = path.extname(file).toLowerCase();
                    const stats = fs.statSync(filePath);
                    
                    if (stats.size === 0) {
                        safeUnlink(filePath);
                        continue;
                    }

                    try {
                        if (['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
                            // KIRIM SEBAGAI GAMBAR
                            await sock.sendMessage(remoteJid, {
                                image: { url: filePath },
                                caption: `✅ *INSTAGRAM PHOTO*\n🗑️ Status: *DIHAPUS OTOMATIS*\n🍬 _Foto manis buat kamu!_`
                            }, { quoted: msg });
                        } else if (['.mp4', '.mov', '.webm'].includes(ext)) {
                            // KIRIM SEBAGAI VIDEO (Konversi dulu biar aman)
                            const safeFile = filePath.replace(ext, '_safe.mp4');
                            
                            await new Promise((resolve) => {
                                convertVideoSafe(filePath, safeFile, async (err) => {
                                    if (!err && fs.existsSync(safeFile)) {
                                        await sock.sendMessage(remoteJid, {
                                            video: { url: safeFile },
                                            caption: `✅ *INSTAGRAM VIDEO*\n🗑️ Status: *DIHAPUS OTOMATIS*\n🍬 _Video keren buat kamu!_`,
                                            mimetype: 'video/mp4'
                                        }, { quoted: msg });
                                        // Hapus file asli
                                        safeUnlink(filePath);
                                        // Hapus file safe setelah dikirim
                                        safeUnlink(safeFile);
                                    } else {
                                        // Fallback jika konversi gagal
                                        await sock.sendMessage(remoteJid, {
                                            document: { url: filePath },
                                            fileName: file,
                                            mimetype: 'video/mp4',
                                            caption: "⚠️ Gagal konversi video, dikirim sebagai dokumen."
                                        }, { quoted: msg });
                                        // Hapus file asli
                                        safeUnlink(filePath);
                                    }
                                    resolve();
                                });
                            });
                        }
                    } catch (e) {
                        console.error("Error sending IG file:", e);
                        // Pastikan file dihapus meski error
                        safeUnlink(filePath);
                    }
                }
                
                await sock.sendMessage(remoteJid, { text: "🍬 _Semua media Instagram berhasil dikirim & dihapus!_" }, { quoted: msg });
            });
        }

        // --- LOGIKA: /fb (Facebook) -> VIDEO ---
        if (command.startsWith('/fb')) {
            const args = (msg.message.conversation || msg.message.extendedTextMessage?.text).split(' ');
            const link = args[1];

            if (!link) return sock.sendMessage(remoteJid, { text: "⚠️ *SYSTEM ALERT: MISSING LINK*\n━━━━━━━━━━━━━━━━━━━━━━\n❌ Link Facebook tidak terdeteksi!\n📝 *Format:* /fb [link]\n💡 *Contoh:* /fb https://facebook.com/watch/...\n━━━━━━━━━━━━━━━━━━━━━━\n🍬 _Kawa-Chan menunggu linkmu!_" }, { quoted: msg });

            await sock.sendMessage(remoteJid, { text: "📘 _Sedang mengambil video dari Facebook..._" }, { quoted: msg });

            const timeStamp = Date.now();
            const rawFile = path.join(filesDir, `fb_raw_${timeStamp}.%(ext)s`);
            const finalFile = path.join(filesDir, `KawaChan_FB_${timeStamp}.mp4`);

            const fbCmd = `yt-dlp -f "bestvideo+bestaudio/best" -o "${rawFile}" "${link}"`;

            exec(fbCmd, async (error) => {
                if (error) {
                    // Cari dan hapus file raw apa pun yang mungkin terbuat
                    const rawFiles = fs.readdirSync(filesDir).filter(f => f.startsWith(`fb_raw_${timeStamp}`));
                    rawFiles.forEach(f => safeUnlink(path.join(filesDir, f)));
                    return sock.sendMessage(remoteJid, { text: "⚠️ *SYSTEM ERROR: FACEBOOK FAILED*\n━━━━━━━━━━━━━━━━━━━━━━\n❌ Gagal download video FB.\n🔍 Kemungkinan: Link privat atau tidak didukung.\n━━━━━━━━━━━━━━━━━━━━━━\n🍬 _Coba link lain ya!_" }, { quoted: msg });
                }

                // Temukan file raw yang sebenarnya
                const rawFiles = fs.readdirSync(filesDir).filter(f => f.startsWith(`fb_raw_${timeStamp}`));
                if (rawFiles.length === 0) {
                    return sock.sendMessage(remoteJid, { text: "❌ Tidak ada file video yang berhasil didownload." }, { quoted: msg });
                }
                const actualRawFile = path.join(filesDir, rawFiles[0]); // Ambil file pertama

                await sock.sendMessage(remoteJid, { text: "🛠️ _Mengoptimalkan video Facebook..._" }, { quoted: msg });

                convertVideoSafe(actualRawFile, finalFile, async (ffmpegErr) => {
                    safeUnlink(actualRawFile); // Hapus raw file

                    if (ffmpegErr || !fs.existsSync(finalFile)) {
                        safeUnlink(finalFile); // Bersihkan jika konversi gagal
                        return sock.sendMessage(remoteJid, { text: "❌ Gagal mengonversi video Facebook." }, { quoted: msg });
                    }

                    const sizeMB = (fs.statSync(finalFile).size / (1024 * 1024)).toFixed(2);

                    try {
                        // KIRIM SEBAGAI VIDEO
                        await sock.sendMessage(remoteJid, {
                            video: { url: finalFile },
                            caption: `✅ *FACEBOOK DOWNLOAD COMPLETE!*\n━━━━━━━━━━━━━━━━━━━━━━\n💾 Ukuran: ${sizeMB} MB\n🗑️ Status: *DIHAPUS OTOMATIS*\n━━━━━━━━━━━━━━━━━━━━━━\n🍬 _Selamat menonton!_`,
                            mimetype: 'video/mp4'
                        }, { quoted: msg });
                    } catch (sendErr) {
                        // Fallback
                        await sock.sendMessage(remoteJid, {
                            document: { url: finalFile },
                            fileName: `KawaChan_FB_${timeStamp}.mp4`,
                            mimetype: 'video/mp4',
                            caption: "⚠️ Gagal kirim sebagai video, dikirim sebagai dokumen."
                        }, { quoted: msg });
                    } finally {
                        // HAPUS FILE FINAL SETELAH DIKIRIM
                        safeUnlink(finalFile);
                    }
                });
            });
        }
    }
};
