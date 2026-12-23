// Makes the PNG icons from public/icon.svg. Run after changing it: node scripts/icons.cjs (needs Playwright).
const { chromium } = require('playwright'), fs = require('fs')
;(async () => {
  const svg = fs.readFileSync('public/icon.svg', 'utf8'), b = await chromium.launch()
  for (const [name, size, pad] of [['icon-180', 180, 0], ['icon-192', 192, 0], ['icon-512', 512, 0], ['icon-maskable-512', 512, 60]]) {
    const p = await b.newPage({ viewport: { width: size, height: size } })
    const square = pad || size === 180 ? svg.replace('rx="15"', 'rx="0"') : svg
    await p.setContent(`<body style="margin:0;background:${pad ? '#050E45' : 'transparent'};padding:${pad}px;box-sizing:border-box;height:${size}px">${square}</body>`)
    await p.screenshot({ path: `public/${name}.png`, omitBackground: true })
  }
  await b.close()
})()
