import { describe, it, expect } from 'vitest'
import { CAMPAIGN_SHAPE_COUNT, getCampaignShapeSvg } from '../shapeUtils.js'

describe('shapeUtils', () => {
  it('exposes 8 distinct campaign shapes', () => {
    expect(CAMPAIGN_SHAPE_COUNT).toBe(8)

    const svgs = Array.from({ length: CAMPAIGN_SHAPE_COUNT }, (_, i) =>
      getCampaignShapeSvg(i, '#7c6fd6', 12),
    )

    expect(new Set(svgs).size).toBe(8)

    for (const svg of svgs) {
      expect(svg).toMatch(/^<svg width="24" height="24" viewBox="0 0 24 24"/)
      expect(svg).toContain('style="color: #7c6fd6; overflow: visible;"')
      expect(svg).toMatch(/<\/svg>$/)
    }
  })

  it('wraps around cleanly modulo 8 and handles negative indices', () => {
    for (let i = 0; i < CAMPAIGN_SHAPE_COUNT; i++) {
      expect(getCampaignShapeSvg(i + CAMPAIGN_SHAPE_COUNT, '#ff0000', 10)).toBe(
        getCampaignShapeSvg(i, '#ff0000', 10),
      )
    }

    expect(getCampaignShapeSvg(-1, '#ff0000', 10)).toBe(getCampaignShapeSvg(7, '#ff0000', 10))
  })

  it('uses thinner stroke width for small legend icons and standard width for map markers', () => {
    const legendSvg = getCampaignShapeSvg(6, '#7c6fd6', 6)
    const markerSvg = getCampaignShapeSvg(6, '#7c6fd6', 12)

    expect(legendSvg).toContain('stroke-width="1.5"')
    expect(markerSvg).toContain('stroke-width="2"')
  })
})
