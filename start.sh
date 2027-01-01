#!/bin/bash

# 1. Update & Upgrade Sistem Ubuntu
echo "Memperbarui sistem Ubuntu..."
apt update -y && apt upgrade -y

# Daftar paket esensial khusus untuk Bot WA (ringan & tanpa GUI)
PACKAGES=(
    nodejs npm python3 python3-pip git curl wget
    ffmpeg imagemagick zip unzip tar gzip
    build-essential make pkg-config nano
)

TOTAL_PKGS=${#PACKAGES[@]}
CURRENT=0
LOG_FILE="install_error.log"

# Kosongkan file log lama jika ada
> "$LOG_FILE"

# Fungsi untuk menampilkan loading bar
draw_progress_bar() {
    local pkg_name=$1
    local width=30
    local percentage=$((CURRENT * 100 / TOTAL_PKGS))
    local completed=$((CURRENT * width / TOTAL_PKGS))
    local remaining=$((width - completed))

    local bar=""
    for ((i=0; i<completed; i++)); do bar+="#"; done
    for ((i=0; i<remaining; i++)); do bar+="-"; done

    printf "\r[%s] %3d%% (%d/%d) - Menginstall: %-20s" "$bar" "$percentage" "$CURRENT" "$TOTAL_PKGS" "$pkg_name"
}

echo "=========================================="
echo "Memulai instalasi $TOTAL_PKGS paket utama..."
echo "=========================================="

# 2. Install paket satu per satu dengan progress bar
for pkg in "${PACKAGES[@]}"; do
    CURRENT=$((CURRENT + 1))
    draw_progress_bar "$pkg"

    if ! DEBIAN_FRONTEND=noninteractive apt install -y "$pkg" >> "$LOG_FILE" 2>&1; then
        echo -e "\n[GAGAL] Gagal menginstall paket: $pkg"
    fi
done

echo -e "\n=========================================="
if [ -s "$LOG_FILE" ]; then
    echo "Catatan: Cek file $LOG_FILE jika ada peringatan/error."
else
    echo "Semua paket berhasil di-install tanpa error!"
fi
echo "=========================================="

# 3. Update Python Pip & yt-dlp (tambahkan --break-system-packages untuk Ubuntu modern)
echo "Memperbarui Python yt-dlp..."
pip3 install --upgrade --break-system-packages yt-dlp > /dev/null 2>&1 || true

# 4. Cek Folder node_modules
if [ ! -d "node_modules" ]; then
    echo "=========================================="
    echo "Modul npm belum ada, sedang menginstall..."
    echo "=========================================="
    npm install @whiskeysockets/baileys @google/generative-ai axios cheerio dotenv pino qrcode-terminal express wa-sticker-formatter
else
    echo "=========================================="
    echo "Modul npm sudah lengkap, melewati install..."
    echo "=========================================="
fi

# 5. Jalankan Bot
echo "Menjalankan bot WA..."
node index.js
