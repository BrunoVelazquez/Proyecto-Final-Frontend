export const CAMPAIGN_SHAPE_COUNT = 8

function regularPolygonPoints(cx, cy, r, sides, startAngleDeg = -90) {
  const pts = []
  for (let i = 0; i < sides; i++) {
    const angle = ((startAngleDeg + (i * 360) / sides) * Math.PI) / 180
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`)
  }
  return pts.join(' ')
}

function starPoints(cx, cy, outerR, innerR, points = 5, startAngleDeg = -90) {
  const pts = []
  const total = points * 2
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outerR : innerR
    const angle = ((startAngleDeg + (i * 360) / total) * Math.PI) / 180
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`)
  }
  return pts.join(' ')
}

function crossPoints(cx, cy, r, armRatio = 0.36) {
  const a = r * armRatio
  const coords = [
    [cx - a, cy - r],
    [cx + a, cy - r],
    [cx + a, cy - a],
    [cx + r, cy - a],
    [cx + r, cy + a],
    [cx + a, cy + a],
    [cx + a, cy + r],
    [cx - a, cy + r],
    [cx - a, cy + a],
    [cx - r, cy + a],
    [cx - r, cy - a],
    [cx - a, cy - a],
  ]
  return coords.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ')
}

export function getCampaignShapeSvg(campaignIndex, color, radius) {
  const size = radius * 2
  const strokeW = radius <= 7 ? 1.5 : 2
  const fOpacity = 0.25
  const sOpacity = 0.8
  const pad = strokeW / 2
  const innerRadius = radius - pad
  const shapeIndex =
    ((campaignIndex % CAMPAIGN_SHAPE_COUNT) + CAMPAIGN_SHAPE_COUNT) % CAMPAIGN_SHAPE_COUNT

  const commonAttrs = `fill="currentColor" fill-opacity="${fOpacity}" stroke="currentColor" stroke-width="${strokeW}" stroke-opacity="${sOpacity}"`
  let svgContent;

  if (shapeIndex === 0) {
    // Círculo
    svgContent = `<circle cx="${radius}" cy="${radius}" r="${innerRadius}" ${commonAttrs}/>`
  } else if (shapeIndex === 1) {
    // Cuadrado
    const s = size - strokeW
    svgContent = `<rect x="${pad}" y="${pad}" width="${s}" height="${s}" rx="1" ${commonAttrs}/>`
  } else if (shapeIndex === 2) {
    // Triángulo (vértice arriba)
    const d = size - pad
    svgContent = `<polygon points="${radius},${pad} ${d},${d} ${pad},${d}" ${commonAttrs} stroke-linejoin="round"/>`
  } else if (shapeIndex === 3) {
    // Rombo / Diamante
    const d = size - pad
    svgContent = `<polygon points="${radius},${pad} ${d},${radius} ${radius},${d} ${pad},${radius}" ${commonAttrs} stroke-linejoin="round"/>`
  } else if (shapeIndex === 4) {
    // Triángulo invertido (vértice abajo)
    const d = size - pad
    svgContent = `<polygon points="${pad},${pad} ${d},${pad} ${radius},${d}" ${commonAttrs} stroke-linejoin="round"/>`
  } else if (shapeIndex === 5) {
    // Pentágono
    const pts = regularPolygonPoints(radius, radius, innerRadius, 5, -90)
    svgContent = `<polygon points="${pts}" ${commonAttrs} stroke-linejoin="round"/>`
  } else if (shapeIndex === 6) {
    // Estrella (5 puntas)
    const pts = starPoints(radius, radius, innerRadius, innerRadius * 0.45, 5, -90)
    svgContent = `<polygon points="${pts}" ${commonAttrs} stroke-linejoin="round"/>`
  } else {
    // Cruz (+)
    const pts = crossPoints(radius, radius, innerRadius, 0.36)
    svgContent = `<polygon points="${pts}" ${commonAttrs} stroke-linejoin="round"/>`
  }

  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="color: ${color}; overflow: visible;">${svgContent}</svg>`
}
