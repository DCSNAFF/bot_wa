const fs = require('fs');
const path = require('path');

// Folder utama database
const baseDir = path.join(__dirname, '../database');
const groupDir = path.join(baseDir, 'groups');
const userDbPath = path.join(baseDir, 'users.json');

// Pastikan semua folder tersedia
if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir);
if (!fs.existsSync(groupDir)) fs.mkdirSync(groupDir);
if (!fs.existsSync(userDbPath)) fs.writeFileSync(userDbPath, JSON.stringify([], null, 2));

module.exports = {
    saveData: async (sock, remoteJid, pushName, isGroup, msg) => {
        // --- LOGIKA USER PRIBADI ---
        if (!isGroup) {
            let userData = [];
            if (fs.existsSync(userDbPath)) {
                userData = JSON.parse(fs.readFileSync(userDbPath));
            }
            
            let uIndex = userData.findIndex(u => u.id === remoteJid);
            if (uIndex === -1) {
                userData.push({ id: remoteJid, name: pushName, hit: 1, date: new Date().toLocaleString() });
            } else {
                userData[uIndex].hit += 1;
                userData[uIndex].name = pushName;
            }
            fs.writeFileSync(userDbPath, JSON.stringify(userData, null, 2));
        } 

        // --- LOGIKA SATU FILE PER GRUP ---
        if (isGroup) {
            // Gaya penamaan asli: ambil ID sebelum @
            const groupId = remoteJid.split('@')[0];
            const groupFile = path.join(groupDir, `${groupId}.json`);
            
            let existingData = {};

            // Baca data lama jika ada untuk mempertahankan settings
            if (fs.existsSync(groupFile)) {
                try {
                    existingData = JSON.parse(fs.readFileSync(groupFile));
                } catch (e) {
                    console.error(`Error membaca file ${groupFile}:`, e);
                }
            }

            // Ambil metadata terbaru dari WhatsApp
            try {
                const metadata = await sock.groupMetadata(remoteJid);
                const participants = metadata.participants;
                
                const admins = participants
                    .filter(p => p.admin !== null)
                    .map(p => p.id);

                // Gabungkan data lama (khusus settings) dengan data baru
                const groupData = {
                    id: remoteJid,
                    subject: metadata.subject,
                    owner: metadata.owner || "Tidak terdeteksi",
                    total_members: participants.length,
                    admin_list: admins,
                    member_list: participants.map(p => ({ id: p.id, admin: p.admin })),
                    last_activity: new Date().toLocaleString(),
                    // Pertahankan settings jika sudah ada, jika belum buat default
                    settings: existingData.settings || {
                        welcome: true,
                        goodbye: true
                    }
                };

                // Simpan ke file spesifik grup tersebut
                fs.writeFileSync(groupFile, JSON.stringify(groupData, null, 2));
            } catch (err) {
                console.error("Gagal mengambil metadata grup:", err);
            }
        }
    },

    // --- FUNGSI BARU: AMBIL SETTINGS GRUP ---
    getGroupSettings: async (remoteJid) => {
        const groupId = remoteJid.split('@')[0];
        const groupFile = path.join(groupDir, `${groupId}.json`);

        if (!fs.existsSync(groupFile)) {
            // Jika file belum ada, kembalikan default ON
            return { welcome: true, goodbye: true };
        }

        try {
            const data = JSON.parse(fs.readFileSync(groupFile));
            // Pastikan field settings ada
            if (!data.settings) {
                data.settings = { welcome: true, goodbye: true };
                // Simpan kembali untuk inisialisasi
                const updatedData = { ...data, settings: data.settings };
                fs.writeFileSync(groupFile, JSON.stringify(updatedData, null, 2));
            }
            return data.settings;
        } catch (e) {
            console.error(`Error membaca settings grup ${remoteJid}:`, e);
            return { welcome: true, goodbye: true };
        }
    },

    // --- FUNGSI BARU: UPDATE SETTINGS GRUP ---
    updateGroupSetting: async (remoteJid, type, value) => {
        const groupId = remoteJid.split('@')[0];
        const groupFile = path.join(groupDir, `${groupId}.json`);

        if (!fs.existsSync(groupFile)) {
            // Jika file belum ada, buat baru dengan setting ini
            // Namun idealnya file sudah ada karena saveData dipanggil duluan
            const newData = {
                id: remoteJid,
                settings: { welcome: true, goodbye: true }
            };
            newData.settings[type] = value;
            fs.writeFileSync(groupFile, JSON.stringify(newData, null, 2));
            return true;
        }

        try {
            const data = JSON.parse(fs.readFileSync(groupFile));
            
            if (!data.settings) {
                data.settings = { welcome: true, goodbye: true };
            }

            // Update nilai (type bisa 'welcome' atau 'goodbye')
            data.settings[type] = value;

            // Simpan kembali ke file
            fs.writeFileSync(groupFile, JSON.stringify(data, null, 2));
            return true;
        } catch (e) {
            console.error(`Error update settings grup ${remoteJid}:`, e);
            throw e;
        }
    }
};
