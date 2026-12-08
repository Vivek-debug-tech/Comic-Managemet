// Real-time sockets removed. Use HTTP polling or explicit fetch calls instead.
export const socket = null

export function subscribe() {
	console.warn('socket functionality removed; use polling or explicit fetch instead')
}

export default null
