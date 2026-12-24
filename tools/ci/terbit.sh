#!/usr/bin/env bash
# Memicu penerbitan halaman, lalu MEMASTIKAN yang tayang di situs sama dengan dist/ di ujung main.
#
#   GH_TOKEN=… bash tools/ci/terbit.sh
#
# Dorongan dari Actions tidak memicu alur lain, jadi pages.yml dipanggil langsung. `gh workflow run` hanya mengantrekan: kalau penerbitannya kelak
# gagal, alur yang memanggilnya tetap hijau dan tidak ada yang tahu. Karena itu yang diperiksa hasilnya, bukan prosesnya: berkas di situs diunduh
# dan sidik jarinya dibandingkan. Ujung main dibaca ulang tiap putaran, sebab PR yang digabung sementara menunggu juga menerbitkan halamannya sendiri.
#
# SITUS, PUTARAN, dan JEDA boleh diganti (dipakai uji).
set -euo pipefail
situs="${SITUS:-https://${GITHUB_REPOSITORY%%/*}.github.io/${GITHUB_REPOSITORY#*/}}"
putaran="${PUTARAN:-40}"; jeda="${JEDA:-15}"

gh workflow run pages.yml --ref main
beda=""
for ((i = 1; i <= putaran; i++)); do
    sleep "$jeda"
    git fetch -q --depth=1 origin main
    beda=""
    for f in $(git ls-tree --name-only FETCH_HEAD dist/ | grep '\.html$'); do
        mau="$(git show "FETCH_HEAD:$f" | sha256sum)"
        # Tanda tanya di belakang alamat: supaya simpanan sementara (CDN) tidak menjawab dengan berkas lama.
        ada="$(curl -fsSL --max-time 60 "$situs/$(basename "$f")?cek=$i-$(date +%s)" 2>/dev/null | sha256sum || true)"
        if [ "$mau" != "$ada" ]; then beda="$beda $(basename "$f")"; fi
    done
    if [ -z "$beda" ]; then echo "Situs sudah sama dengan main sesudah $((i * jeda)) detik."; exit 0; fi
done
echo "::error title=Halaman belum terbit::Sesudah $((putaran * jeda)) detik situs masih berbeda dari main:$beda. Lihat alur Pages."
exit 1
