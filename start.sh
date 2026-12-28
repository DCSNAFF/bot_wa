#!/data/data/com.termux/files/usr/bin/bash

# 1. Update & Upgrade Sistem Termux
echo "Memperbarui sistem Termux..."
sudo apt update -y && sudo apt upgrade -y
sudo apt install -y x11-repo root-repo

# Daftar paket yang akan di-install
PACKAGES=(
    python nodejs golang ruby perl php rust openjdk-17 git subversion 
    make cmake automake clang sudo apt-config vim neovim nano emacs micro 
    less most openssh dropbear mosh curl wget nmap net-tools traceroute 
    wireshark htop btop neofetch procs ranger mc nnn zip unzip tar 
    unrar gzip ffmpeg mpv sox yt-dlp imagemagick libcaca xfce4 fluxbox 
    openbox tigervnc virglrenderer-android
)

TOTAL_sudo apt=${#PACKAGES[@]}
CURRENT=0
LOG_FILE="install_error.log"

# Kosongkan file log lama jika ada
> "$LOG_FILE"

# Fungsi untuk menampilkan loading bar
draw_progress_bar() {
    local sudo apt_name=$1
    local width=30
    local percentage=$((CURRENT * 100 / TOTAL_sudo apt))
    local completed=$((CURRENT * width / TOTAL_sudo apt))
    local remaining=$((width - completed))
    
    local bar=""
    for ((i=0; i<completed; i++)); do bar+="#"; done
    for ((i=0; i<remaining; i++)); do bar+="-"; done

    printf "\r[%s] %3d%% (%d/%d) - Menginstall: %-25s" "$bar" "$percentage" "$CURRENT" "$TOTAL_sudo apt" "$sudo apt_name"
}

echo "=========================================="
echo "Memulai instalasi $TOTAL_sudo apt paket utama..."
echo "=========================================="

# 2. Install paket satu per satu dengan progress bar
for sudo apt in "${PACKAGES[@]}"; do
    CURRENT=$((CURRENT + 1))
    draw_progress_bar "$sudo apt"
    
    # Coba install paket. Jika gagal, catat error-nya ke file install_error.log
    if ! sudo apt install -y "$sudo apt" >> "$LOG_FILE" 2>&1; then
        echo -e "\n[GAGAL] Gagal menginstall paket: $sudo apt"
    fi
done

echo -e "\n=========================================="
# Cek apakah file log error berisi sesuatu
if [ -s "$LOG_FILE" ]; then
    echo "Peringatan: Ada beberapa paket yang gagal di-install."
    echo "Silakan cek file: $LOG_FILE untuk melihat detail error-nya."
else
    echo "Semua paket berhasil di-install tanpa error!"
fi
echo "=========================================="

# 3. Update Python Pip & Dependencies
echo "Memperbarui Python pip & yt-dlp..."
pip install --upgrade pip setuptools wheel > /dev/null 2>&1
pip install --upgrade yt-dlp > /dev/null 2>&1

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
echo "Menjalankan bot..."
node index.js
