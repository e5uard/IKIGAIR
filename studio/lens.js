// Project the selected image through a circular lens. Keep the source untouched.
function portrait(p) {
  const sphere = typeOf(p) === 'Undertaking'
  const src = p.avatar || (sphere && all(p).find((m) => m.type === 'image')?.src)
  const picture = src ? esc(source({ src })) : ''
  return (
    '<span class="portrait ' +
    (sphere ? 'lens' : typeOf(p)) +
    '">' +
    (picture
      ? sphere
        ? '<canvas width="256" height="256" data-lens="' + picture + '"></canvas>'
        : '<img alt="" src="' + picture + '">'
      : typeOf(p) === 'Person'
        ? ''
        : sphere
          ? ''
          : mark) +
    '</span>'
  )
}
function projectLenses(root) {
  for (const canvas of root.querySelectorAll('canvas[data-lens]')) {
    const image = new Image()
    image.onload = () => {
      if (!canvas.isConnected) return
      const ctx = canvas.getContext('2d'),
        n = canvas.width,
        half = n / 2
      const side = Math.min(image.width, image.height)
      ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, n, n)
      const input = ctx.getImageData(0, 0, n, n).data,
        output = ctx.createImageData(n, n)
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const dx = x - half,
            dy = y - half,
            r = Math.hypot(dx, dy) / half
          if (r >= 1) continue
          const scale = r ? (Math.asin(r) * 2) / (Math.PI * r) : 2 / Math.PI
          const src = (Math.floor(half + dy * scale) * n + Math.floor(half + dx * scale)) * 4
          output.data.set(input.subarray(src, src + 4), (y * n + x) * 4)
        }
      ctx.putImageData(output, 0, 0)
    }
    image.src = canvas.dataset.lens
  }
}
function pictureField(p, type) {
  const title =
    type === 'Undertaking' ? 'Fisheye cover' : type === 'Person' ? 'Avatar' : 'Logo or image'
  return (
    '<div class="pictureField"><div id="previewFace">' +
    portrait({ ...p, kind: type, sections: p.sections || [] }) +
    '</div><div><label for="picture">' +
    title +
    '</label><input id="picture" type="file" accept="image/jpeg,image/png,image/webp,image/avif">' +
    (p.avatar ? '<label><input type="checkbox" id="removePicture"> Use default</label>' : '') +
    '</div></div>'
  )
}
function previewPicture(p, type) {
  const file = $('picture').files[0]
  if ($('removePicture')) $('removePicture').checked = false
  const face = $('previewFace')
  const src = file ? URL.createObjectURL(file) : null
  if (src) assets[src] = src
  face.innerHTML = portrait({ ...p, sections: p.sections || [], kind: type, avatar: src || p.avatar })
  projectLenses(face)
  if (src) {
    delete assets[src]
    setTimeout(() => URL.revokeObjectURL(src), 10000)
  }
}
