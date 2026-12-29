import { expect, it } from 'vitest'
import { carConfig } from '../../config/car'

it('allows a slow car to slide along the wall more readily than at speed', () => {
	const { slow, fast } = carConfig.outline.wall.friction
	expect(slow).toBeGreaterThanOrEqual(0)
	expect(slow).toBeLessThan(fast)
})