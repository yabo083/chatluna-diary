/**
 * Who a scheduled diary run acts as, and how its last failure reads in the UI.
 *
 * ChatLuna's permission layer refuses tool calls from an agent with no actor:
 * `authorizeProtected` sees `bind = !actor` and, with no route to ask in,
 * denies with "No approver can be reached". A diary job therefore has to carry
 * the instance owner's identity as `owner.actor`; the permission service then
 * resolves that identity's level again at fire time (a removed rule stops the
 * run instead of silently widening access).
 *
 * The identity comes from the setup wizard's bound owners — the same list the
 * WebUI treats as owner and the save-level rule `authority:5` matches. It is
 * deliberately not a synthetic `webui` subject: those are granted every level
 * to every plugin that fabricates one.
 */

export interface ScheduleActor {
  platform: string
  user: string
  name?: string
}

const MAX_PLATFORM = 64
const MAX_FIELD = 128
const MAX_ERROR = 320

function text(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed === '' ? undefined : trimmed
}

/** One bound owner entry, or undefined when it cannot serve as a job actor. */
export function actorOfOwner(value: unknown): ScheduleActor | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined
  const platform = text(Reflect.get(value, 'platform'))
  const user = text(Reflect.get(value, 'user'))
  if (platform === undefined || user === undefined) return undefined
  // A WebUI subject is the browser's authentication, not a chat identity; the
  // server hands out every authority level to `webui`, so never store one.
  if (platform === 'web' || platform === 'webui') return undefined
  if (platform.length > MAX_PLATFORM || user.length > MAX_FIELD) return undefined
  const name = text(Reflect.get(value, 'name'))
  return { platform, user, ...(name === undefined ? {} : { name: name.slice(0, 64) }) }
}

/** The first usable bound owner, as the actor scheduled jobs run under. */
export function scheduleActorOf(ctx: { get?: (name: string) => any } | undefined): ScheduleActor | undefined {
  const setup = ctx?.get?.('chatluna_setup') as { snapshot?: () => { owners?: unknown } } | undefined
  const owners = setup?.snapshot?.()?.owners
  if (!Array.isArray(owners)) return undefined
  for (const owner of owners) {
    const actor = actorOfOwner(owner)
    if (actor !== undefined) return actor
  }
  return undefined
}

/** Do two job actors point at the same identity? (`name` is display only.) */
export function sameActor(left: unknown, right: unknown): boolean {
  const a = actorOfOwner(left)
  const b = actorOfOwner(right)
  if (a === undefined || b === undefined) return a === b
  return a.platform === b.platform && a.user === b.user
}

/** One bounded line from a scheduler/agent error, safe to render in the popover. */
export function trimRunError(error: unknown): string | undefined {
  let raw: string
  if (typeof error === 'string') raw = error
  else if (error instanceof Error) raw = error.message
  else if (error !== null && typeof error === 'object' && typeof Reflect.get(error, 'message') === 'string') raw = Reflect.get(error, 'message')
  else return undefined
  // Control characters would break the line; collapse whitespace instead.
  const clean = raw.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (clean === '') return undefined
  return clean.length > MAX_ERROR ? `${clean.slice(0, MAX_ERROR - 1)}…` : clean
}
