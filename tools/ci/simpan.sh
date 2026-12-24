#!/usr/bin/env bash
# Menyimpan hasil sebuah alur GitHub Actions: folder data yang disebut, ditambah dist/ yang dibangun dari situ.
#
#   bash tools/ci/simpan.sh "<pesan commit>" <folder data>...        mis. bash tools/ci/simpan.sh "Perbarui catatan agen riset" data/agent
#
# Bila cabangnya maju selagi alur berjalan (misalnya sebuah PR digabung), dist/ TIDAK di-rebase: isinya hasil build, jadi hampir selalu bentrok.
# Folder datanya disisihkan, cabang dipindah ke ujung terbaru, datanya disalin kembali, dist/ dibangun ulang, lalu didorong; paling banyak 3 kali.
#
# Bawaannya berkas dari alur ini menimpa berkas bernama sama di cabang. Bila perlu memilih per berkas, isi GABUNG dengan perintah yang dipanggil sebagai
#   $GABUNG <folder sisihan> <folder tujuan>       untuk tiap folder, sesudah cabangnya dipindah.
# PERIKSA (boleh kosong) = perintah yang dijalankan sesudah dist/ dibangun ulang karena cabangnya maju; kode 3 = jangan didorong.
# Menulis changed=true atau changed=false ke GITHUB_OUTPUT.
set -euo pipefail

# Dibungkus fungsi supaya bash membaca seluruh skrip dulu: `git reset` di bawah bisa mengganti berkas ini selagi ia berjalan.
main() {
    local pesan="$1" cabang="${GITHUB_REF_NAME:?}" sisihan asal d coba; shift
    sisihan="$(mktemp -d)"; trap "rm -rf '$sisihan'" EXIT
    for d in "$@"; do if [ -d "$d" ]; then mkdir -p "$sisihan/$d"; cp -a "$d/." "$sisihan/$d/"; fi; done
    git config user.name "github-actions[bot]"
    git config user.email "41898282+github-actions[bot]@users.noreply.github.com"

    tambah "$@"
    if git diff --cached --quiet; then selesai false; return; fi
    for coba in 1 2 3; do
        if ! git fetch -q origin "$cabang"; then sleep 5; continue; fi
        asal="$(git rev-parse HEAD)"
        if [ "$(git rev-parse FETCH_HEAD)" != "$asal" ]; then
            echo "Cabang $cabang sudah maju: data disalin ke ujungnya dan dist/ dibangun ulang (percobaan $coba)."
            git reset -q --hard FETCH_HEAD
            for d in "$@"; do
                [ -d "$sisihan/$d" ] || continue
                mkdir -p "$d"
                if [ -n "${GABUNG:-}" ]; then $GABUNG "$sisihan/$d" "$d"; else cp -a "$sisihan/$d/." "$d/"; fi
            done
            if ! git diff --quiet "$asal" HEAD -- package-lock.json; then npm ci; fi
            npm run build
            # Laporan QC menerangkan isi repo SEKARANG, dan sekarang isinya gabungan dua alur: diperiksa lagi, bukan dipakai laporan yang tadi.
            if [ -n "${PERIKSA:-}" ]; then
                local kode=0; $PERIKSA || kode=$?
                if [ "$kode" = 3 ]; then echo "::error title=Hasil ditahan::Sesudah digabung dengan cabang, pemeriksaan menahan hasilnya."; return 1; fi
            fi
            tambah "$@"
            if git diff --cached --quiet; then selesai false; return; fi
        fi
        git commit -q -m "$pesan"
        if git push -q origin "HEAD:$cabang"; then selesai true; return; fi
    done
    echo "::error title=Hasil tidak tersimpan::Cabang $cabang tidak bisa didorong sesudah 3 percobaan."
    return 1
}
# Folder yang belum ada dilewati: `git add` atasnya menggagalkan seluruh alur (data/agent baru ada sesudah catatan pertama).
tambah() { local d; git add dist; for d in "$@"; do if [ -d "$d" ]; then git add "$d"; fi; done; }
selesai() { echo "changed=$1" >> "${GITHUB_OUTPUT:-/dev/stdout}"; }

main "$@"; exit
