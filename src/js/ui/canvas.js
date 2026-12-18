// Menyiapkan kanvas untuk layar tajam: ukuran piksel mengikuti rasio piksel perangkat, koordinat gambar tetap dalam piksel CSS.
export function prepCanvas(cv, H) {
    const W = cv.clientWidth || 600, dpr = Math.min(2, window.devicePixelRatio || 1), ctx = cv.getContext('2d');
    if (!ctx) return null;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    return { ctx, W, H };
}
