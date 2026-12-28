const fs = require('fs');
const path = require('path');

module.exports = {
    async execute(sock, remoteJid, msg, command) {
        const filesDir = path.join(__dirname, '../files');
        
        // Pastikan folder files ada
        if (!fs.existsSync(filesDir)) {
            fs.mkdirSync(filesDir, { recursive: true });
        }

        // Helper: Format Ukuran File (Bytes to KB/MB)
        function formatSize(bytes) {
            if (bytes === 0) return '0 B';
            const k = 1024;
            const sizes = ['B', 'KB', 'MB', 'GB'];
            const i = Math.floor(Math.log(bytes) / Math.log(k));
            return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
        }

        // Helper: Ambil Daftar File
        function getFilesList() {
            const files = fs.readdirSync(filesDir);
            // Filter file .gitkeep atau file tersembunyi
            return files.filter(f => !f.startsWith('.') && f !== '.gitkeep');
        }

        // --- COMMAND: /listfiles ---
        if (command === '/listfiles') {
            const fileList = getFilesList();
            
            // Logika Waktu & Ucapan
            const jam = new Date().getHours();
            let ucapan = "Selamat Malam 🌙";
            if (jam >= 4 && jam < 11) ucapan = "Selamat Pagi 🌅";
            else if (jam >= 11 && jam < 15) ucapan = "Selamat Siang ☀️";
            else if (jam >= 15 && jam < 18) ucapan = "Selamat Sore 🌇";

            if (fileList.length === 0) {
                const emptyText = `
╔════════════════════════════════════╗
   🌌✨ *KAWA-CHAN OS v2.1.6* [ONLINE] ✨🌌
╚════════════════════════════════════╝

👋 *HELLO, HUMAN!* | ${ucapan} Kak! 💖
💡 _Folder penyimpanan sedang kosong melompong!_

┏━━━ 📂 **[ FILE MANAGER ]** ━━━━━┓
┃ 📭 Status: EMPTY
┃ 💾 Total File: 0
┃ 🗑️ Space Used: 0 MB
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

💡 _Tips: Cek menu download dulu /download_

╭───────────────────────────────
│ 🍬 *Stay Sweet & Clean!* 🍬
╰───────────────────────────────
`;
                return sock.sendMessage(remoteJid, { text: emptyText }, { quoted: msg });
            }

            // Buat daftar file dengan nomor
            let listContent = "";
            let totalSize = 0;
            
            fileList.forEach((file, index) => {
                const filePath = path.join(filesDir, file);
                const stats = fs.statSync(filePath);
                totalSize += stats.size;
                listContent += `┃ ${index + 1}. 📄 *${file}*\n┃    💾 Size: ${formatSize(stats.size)}\n┃\n`;
            });

            const listText = `
╔════════════════════════════════════╗
   🌌✨ *KAWA-CHAN OS v2.1.6* [ONLINE] ✨🌌
╚════════════════════════════════════╝

👋 *HELLO, HUMAN!* | ${ucapan} Kak! 💖
💡 _Berikut adalah arsip digital yang tersimpan!_

┏━━━ 📂 **[ FILE MANAGER ]** ━━━━━┓
┃ 📊 Total File: ${fileList.length}
┃ 💾 Total Size: ${formatSize(totalSize)}
┃
┣━━━ 📝 **[ DAFTAR FILE ]** ━━━━┓
${listContent}┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

💡 *Cara Hapus:*
┃ Gunakan: */remove nama_file*
┃ Gunakan: */cleanall* ❗hapus semua data

╭───────────────────────────────
│ 🍬 *Stay Sweet & Organized!* 🍬
╰───────────────────────────────
`;
            return sock.sendMessage(remoteJid, { text: listText }, { quoted: msg });
        }

        // --- COMMAND: /remove <nama_file> ---
        if (command.startsWith('/remove')) {
            const args = command.split(' ');
            const fileName = args.slice(1).join(' ').trim();

            if (!fileName) {
                return sock.sendMessage(remoteJid, { 
                    text: "⚠️ *SYSTEM ALERT: MISSING FILENAME*\n━━━━━━━━━━━━━━━━━━━━━━\n❌ Nama file tidak disebutkan!\n📝 *Format:* /remove nama_file\n🍬 _Sebutkan nama filenya dong!_" 
                }, { quoted: msg });
            }

            const targetPath = path.join(filesDir, fileName);

            // Cek keamanan: Pastikan file ada di dalam folder files dan benar-benar ada
            if (!fs.existsSync(targetPath)) {
                return sock.sendMessage(remoteJid, { 
                    text: `⚠️ *SYSTEM ALERT: FILE NOT FOUND*\n━━━━━━━━━━━━━━━━━━━━━━\n❌ File "${fileName}" tidak ditemukan.\n🔍 Mungkin salah eja atau sudah dihapus.\n💡 Cek daftar dulu dengan */listfiles*\n━━━━━━━━━━━━━━━━━━━━━━\n🍬 _Jangan sedih, coba cek lagi!_` 
                }, { quoted: msg });
            }

            // Eksekusi Hapus
            try {
                fs.unlinkSync(targetPath);
                
                const successText = `
✅ *FILE DELETED SUCCESSFUL!*
━━━━━━━━━━━━━━━━━━━━━━
🗑️ File: ${fileName}
📉 Space Freed: Recovered
📂 Status: Permanently Removed
━━━━━━━━━━━━━━━━━━━━━━
🍬 _Sistem sudah bersih kembali!_`;
                
                return sock.sendMessage(remoteJid, { text: successText }, { quoted: msg });
            } catch (error) {
                console.error("Gagal hapus file:", error);
                return sock.sendMessage(remoteJid, { 
                    text: "⚠️ *SYSTEM ERROR: DELETE FAILED*\n━━━━━━━━━━━━━━━━━━━━━━\n❌ Gagal menghapus file.\n🔍 Kemungkinan: Izin akses ditolak.\n━━━━━━━━━━━━━━━━━━━━━━\n🍬 _Ada masalah teknis, Kak!_" 
                }, { quoted: msg });
            }
        }

        // --- COMMAND: /cleanall ---
        if (command === '/cleanall') {
            const fileList = getFilesList();

            if (fileList.length === 0) {
                return sock.sendMessage(remoteJid, { 
                    text: "💡 _Folder sudah bersih, Kak! Tidak ada yang perlu dibersihkan._ 🧹✨" 
                }, { quoted: msg });
            }

            let deletedCount = 0;
            let freedSpace = 0;

            fileList.forEach(file => {
                const filePath = path.join(filesDir, file);
                try {
                    const stats = fs.statSync(filePath);
                    fs.unlinkSync(filePath);
                    deletedCount++;
                    freedSpace += stats.size;
                } catch (err) {
                    console.error(`Gagal hapus ${file}:`, err);
                }
            });

            const successText = `
🧹 *SYSTEM CLEANUP COMPLETE!*
━━━━━━━━━━━━━━━━━━━━━━
🗑️ Files Deleted: ${deletedCount}
📉 Space Freed: ${formatSize(freedSpace)}
📂 Status: Folder Empty
━━━━━━━━━━━━━━━━━━━━━━
🍬 _Kawa-Chan loves clean space!_`;

            return sock.sendMessage(remoteJid, { text: successText }, { quoted: msg });
        }
    }
};
