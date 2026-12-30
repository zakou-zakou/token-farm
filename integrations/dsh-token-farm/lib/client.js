/**
 * dsh-token-farm — DSH browser half.
 *
 * Adds a "摸鱼田园" entry to the left sidebar and a full-height main panel that
 * embeds the local Token Farm UI. The host route reads runtime.json so the
 * iframe follows the actual port/PID even when the preferred port is occupied.
 */
window.__ModuleLoader__.load({
	id: 'dsh-token-farm',
	factory: (require) => {
		const module = { exports: {} }
		const exports = module.exports
		Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })

		const React = require('react')
		const h = React.createElement
		const { useEffect, useState } = React

		const name = 'dsh-token-farm'
		const inject = ['slots']
		const PANEL_ID = 'token-farm'
		const RUNTIME_API = 'api/dsh-token-farm/runtime'
		const STYLE_ID = 'dsh-token-farm-style'

		const CSS = `
.dsh-tf-page{display:flex;flex-direction:column;height:100%;min-height:0;background:#0c1311;color:#e8f3ed;font-family:inherit}
.dsh-tf-header{display:flex;align-items:center;gap:10px;padding:10px 16px;flex:none;background:linear-gradient(180deg,#13251d 0%,#102019 100%);border-bottom:1px solid rgba(120,210,166,.18)}
.dsh-tf-logo{width:30px;height:30px;border-radius:9px;display:flex;align-items:center;justify-content:center;color:#d9ffe9;background:linear-gradient(135deg,#25855a 0%,#166a5e 100%);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14)}
.dsh-tf-title{font-size:13.5px;font-weight:700;letter-spacing:.01em;line-height:1.25}
.dsh-tf-sub{font-size:11px;opacity:.58;margin-top:1px}
.dsh-tf-spacer{flex:1;min-width:8px}
.dsh-tf-btn{height:29px;padding:0 11px;border-radius:8px;border:1px solid rgba(180,235,209,.2);background:rgba(255,255,255,.055);color:inherit;cursor:pointer;font-size:12px;font-family:inherit;white-space:nowrap;transition:background .15s ease,border-color .15s ease}
.dsh-tf-btn:hover{background:rgba(255,255,255,.12);border-color:rgba(180,235,209,.36)}
.dsh-tf-btn[disabled]{opacity:.4;cursor:default}
.dsh-tf-frame{flex:1;display:block;width:100%;min-height:0;border:0;background:#0c1311}
.dsh-tf-state{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:24px;text-align:center;color:#cfe9dd}
.dsh-tf-state-title{font-size:15px;font-weight:650}
.dsh-tf-state-note{font-size:12px;opacity:.62;max-width:560px;line-height:1.6;word-break:break-word}
.dsh-tf-spinner{width:28px;height:28px;border-radius:50%;border:2px solid rgba(160,235,195,.2);border-top-color:#62d69e;animation:dsh-tf-spin .9s linear infinite}
@keyframes dsh-tf-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.dsh-tf-spinner{animation-duration:2.4s}}
`

		function ensureStyles() {
			if (typeof document === 'undefined') return
			if (document.getElementById(STYLE_ID)) return
			const style = document.createElement('style')
			style.id = STYLE_ID
			style.textContent = CSS
			document.head.appendChild(style)
		}

		function LeafFishGlyph({ size = 16 }) {
			return h(
				'svg',
				{
					'data-dsh-panel-entry': PANEL_ID,
					viewBox: '0 0 24 24',
					width: size,
					height: size,
					fill: 'none',
					stroke: 'currentColor',
					strokeWidth: 1.65,
					strokeLinecap: 'round',
					strokeLinejoin: 'round',
					'aria-hidden': 'true'
				},
				h('path', { d: 'M4 15.5c2.8-1 4.4-3 5.6-6.2 1.1 2.2 3 3.4 5.4 3.8-1.6 1.1-3.6 1.6-5.4 1.6-1.9 1.3-3.8 1.6-5.6.8Z' }),
				h('path', { d: 'M15 13.1c1.9-.5 3.4-.1 4.8 1-1.3 2.1-3.2 3.1-5.5 2.8' }),
				h('circle', { cx: 8.1, cy: 11.4, r: 0.55, fill: 'currentColor', stroke: 'none' }),
				h('path', { d: 'M6.2 18.2c2.9.8 5.8.8 8.8-.1' })
			)
		}

		function TokenFarmPanelIcon({ size = 16 }) {
			return h(LeafFishGlyph, { size })
		}

		const INITIAL_RUNTIME = { status: 'loading', url: '', pid: null, port: null, reason: '' }

		function TokenFarmPage() {
			const [attempt, setAttempt] = useState(0)
			const [runtime, setRuntime] = useState(INITIAL_RUNTIME)

			useEffect(() => {
				let cancelled = false
				let timer = null
				let tries = 0
				const maxTries = 40
				setRuntime(INITIAL_RUNTIME)

				const check = async () => {
					let reason = ''
					try {
						const response = await fetch(`${RUNTIME_API}?t=${Date.now()}`, { cache: 'no-store' })
						const data = await response.json()
						if (data?.ok && typeof data.url === 'string') {
							if (!cancelled) {
								setRuntime({ status: 'ready', url: data.url, pid: data.pid ?? null, port: data.port ?? null, reason: '' })
							}
							return
						}
						reason = data?.reason || `HTTP ${response.status}`
					} catch (error) {
						reason = error?.message || String(error)
					}
					if (cancelled) return
					tries += 1
					if (tries < maxTries) {
						setRuntime((current) => ({ ...current, status: current.status === 'ready' ? 'ready' : 'loading', reason }))
						timer = window.setTimeout(check, 400)
					} else {
						setRuntime({ status: 'error', url: '', pid: null, port: null, reason })
					}
				}
				void check()
				return () => {
					cancelled = true
					if (timer) window.clearTimeout(timer)
				}
			}, [attempt])

			const reload = () => setAttempt((value) => value + 1)
			const openExternal = () => {
				if (runtime.status === 'ready' && runtime.url && typeof window !== 'undefined') {
					window.open(runtime.url, '_blank', 'noopener,noreferrer')
				}
			}
			const subtitle =
				runtime.status === 'ready'
					? `DSH 内嵌界面 · 本地端口 ${runtime.port} · PID ${runtime.pid}`
					: 'DSH 内嵌界面 · 正在检测本地 Token Farm'

			let body
			if (runtime.status === 'ready') {
				body = h('iframe', {
					key: `${runtime.url}-${attempt}`,
					className: 'dsh-tf-frame',
					src: runtime.url,
					title: '摸鱼田园 · Token Farm',
					allow: 'clipboard-read; clipboard-write; fullscreen'
				})
			} else if (runtime.status === 'error') {
				body = h(
					'div',
					{ className: 'dsh-tf-state', role: 'alert' },
					h('div', { className: 'dsh-tf-state-title' }, '暂时连不上本地 Token Farm'),
					h('div', { className: 'dsh-tf-state-note' }, runtime.reason || '本地服务尚未就绪'),
					h('button', { type: 'button', className: 'dsh-tf-btn', onClick: reload }, '重新检测')
				)
			} else {
				body = h(
					'div',
					{ className: 'dsh-tf-state', 'aria-live': 'polite' },
					h('div', { className: 'dsh-tf-spinner', 'aria-hidden': 'true' }),
					h('div', { className: 'dsh-tf-state-title' }, '正在连接摸鱼田园…'),
					h('div', { className: 'dsh-tf-state-note' }, runtime.reason || '等待 Token Farm MCP 进程写出 runtime.json')
				)
			}

			return h(
				'div',
				{ className: 'dsh-tf-page', 'data-dsh-token-farm-ui': '' },
				h(
					'div',
					{ className: 'dsh-tf-header' },
					h('div', { className: 'dsh-tf-logo' }, h(LeafFishGlyph, { size: 18 })),
					h(
						'div',
						null,
						h('div', { className: 'dsh-tf-title' }, '摸鱼田园 · Token Farm'),
						h('div', { className: 'dsh-tf-sub' }, subtitle)
					),
					h('div', { className: 'dsh-tf-spacer' }),
					h('button', { type: 'button', className: 'dsh-tf-btn', onClick: reload }, runtime.status === 'ready' ? '刷新界面' : '重新检测'),
					h('button', { type: 'button', className: 'dsh-tf-btn', onClick: openExternal, disabled: runtime.status !== 'ready' }, '新窗口打开')
				),
				body
			)
		}

		function apply(ctx) {
			ensureStyles()
			ctx.effect(() => {
				const disposers = []
				const mount = (label, register) => {
					try {
						const dispose = register()
						if (typeof dispose === 'function') disposers.push(dispose)
					} catch (error) {
						console.error(`[dsh-token-farm] failed to register ${label}:`, error)
					}
				}

				mount('sidebar.panellist', () =>
					ctx.slots.inject('sidebar.panellist', () =>
						ctx.slots.register(
							{
								name: 'sidebar.panellist',
								id: PANEL_ID,
								order: 34,
								label: '摸鱼田园'
							},
							TokenFarmPanelIcon
						)
					)
				)
				mount('main', () =>
					ctx.slots.inject('main', () =>
						ctx.slots.register(
							{
								name: 'main',
								key: PANEL_ID
							},
							TokenFarmPage
						)
					)
				)

				return () => {
					for (const dispose of disposers.splice(0)) {
						try {
							dispose()
						} catch {
							/* ignore duplicate disposal */
						}
					}
				}
			}, 'dsh-token-farm: UI mounts')
		}

		exports.apply = apply
		exports.inject = inject
		exports.name = name
		return module.exports
	}
})
