/**
 * Track Bridge client plugin — browser half.
 *
 * Visible surfaces:
 * 1. A sidebar entry row ("Track") injected below New Session — the
 *    primary entry point (sidebar slots are single-occupant; DOM injection
 *    is the task-board precedent).
 * 2. A center-column panel (capture wall + pending decisions + issues)
 *    toggled by the entry, fed by the host HTTP API (/api/track/*).
 * 3. A composer-dock strip showing pending counts.
 * @module @fakechris/dsh-track/client
 */

import type { ClientContext } from './platform.ts'
// Type-only: pulls ui-conversation's SlotMap merge (composer.dock list slot).
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
// Type-only: 0.1.5-rc.2 moved the `ctx.slots` Context merge here (the renderer
// now owns the UI composition registry; ui-slots is types-only and declares no
// Context merge of its own).
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
// Type-only: pulls the locale plugin's Context merge (ctx.locale).
import type {} from '@deepseek-ai/dsh-client-locale/client'
// Type-only: 0.4.0-rc.2 session selection moved out of ISessions into the
// Workspace navigation service (`ctx.uiWorkspace.openSession`), and the current
// session id is exposed by the Session scope adapter
// (`ctx.uiSession.adapter.current`).
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import type { TrackStripProps } from './strip-contract.ts'
import { TrackStrip } from './strip.tsx'
import { en, NS, zh, type TrackKey } from './locales.ts'
import { mountRightPanel, openTrackPanel, jumpToConversation } from './right-panel.ts'
import { installDeepLink } from './deep-link.ts'
import { GraphView } from './graph-view.tsx'
import type { CalJump } from './calendar-yarn.tsx'

export type { TrackStripProps } from './strip-contract.ts'
export type { TrackKey } from './locales.ts'

/** Required services: slot registration, locale dictionaries, the sessions
 *  face (binding lookup for the jump-back links), and the 0.4.0-rc.2 selection /
 *  navigation services (`uiWorkspace.openSession`, `uiSession.adapter.current`,
 *  `uiConversation.binding`). */
export const inject = ['slots', 'locale', 'sessions', 'uiWorkspace', 'uiSession', 'uiConversation']

/**
 * Client plugin body: sidebar entry + center panel + composer strip.
 * @param ctx - client root context.
 */
export function apply(ctx: ClientContext): void {
  console.log('[dsh-track] client apply called')
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-track: dictionaries')

  // ---- right-side panel (lazyfish/side-panel pattern) ----
  // The panel needs the client root context for the "jump back to this
  // conversation" links (ctx.uiWorkspace.openSession + ctx.sessions.binding) — pass it through.
  const panelDisposer = mountRightPanel(ctx)
  ctx.effect(() => panelDisposer, 'dsh-track: right panel')

  // ---- deep links from outside the app ----
  // /s/<sessionId>[/<messageId>] (bookmarkable) and
  // ?open=<sessionId>[&message=<messageId>] (one-shot) both jump into the
  // named conversation, reusing jumpToConversation's open + scroll logic.
  const deepLinkDisposer = installDeepLink(ctx)
  ctx.effect(() => deepLinkDisposer, 'dsh-track: deep link')

  // ---- composer-dock strip (open capture count + panel entry) ----
  // The count is fetched live by TrackStrip itself; the injected props only
  // carry the initial value and the click action (opens the right panel).
  const injectActions = (): TrackStripProps => ({
    captures: 0,
    onClick: openTrackPanel,
  })
  ctx.slots.inject('conversation.composer.dock', () =>
    ctx.slots.register({
      name: 'conversation.composer.dock',
      id: 'track',
      order: 20,
      locale: NS,
      inject: injectActions,
    }, TrackStrip))

  // ---- 会话结构图 tab: register a native conversation.view entry so the
  // host renders the tab, tracks the active underline, and mounts only the
  // active view (ui-trajectory pattern — no DOM tab injection).
  const t = ctx.locale.bind(NS)
  ctx.slots.inject('conversation.view', () => ctx.slots.register({
    name: 'conversation.view',
    id: 'track-graph',
    order: 20,
    locale: NS,
    label: () => t('view.graph'),
    inject: (sessionId: string): { sessionId: string; onJump: (j: CalJump) => void } => ({
      sessionId,
      onJump: (j) => { void jumpToConversation({ sessionId: j.sessionId, messageId: j.messageId }) },
    }),
  }, GraphView))
}
