import assert from 'node:assert/strict'
import test from 'node:test'
import { actorOfOwner, sameActor, scheduleActorOf, trimRunError } from './schedule-actor.ts'

test('a bound owner becomes a job actor; display fields are bounded', () => {
  assert.deepEqual(actorOfOwner({ platform: 'qq', user: '664BAF', name: 'ch-03' }), {
    platform: 'qq',
    user: '664BAF',
    name: 'ch-03'
  })
  assert.deepEqual(actorOfOwner({ platform: ' qq ', user: ' u1 ', name: '  ' }), { platform: 'qq', user: 'u1' })
})

test('a WebUI subject is never stored as a job actor', () => {
  assert.equal(actorOfOwner({ platform: 'webui', user: 'web-1' }), undefined)
  assert.equal(actorOfOwner({ platform: 'web', user: 'web-1' }), undefined)
})

test('malformed or oversized owner entries are rejected', () => {
  assert.equal(actorOfOwner(undefined), undefined)
  assert.equal(actorOfOwner(null), undefined)
  assert.equal(actorOfOwner('qq:1'), undefined)
  assert.equal(actorOfOwner(['qq', '1']), undefined)
  assert.equal(actorOfOwner({ platform: 'qq' }), undefined)
  assert.equal(actorOfOwner({ platform: '', user: '1' }), undefined)
  assert.equal(actorOfOwner({ platform: 'qq', user: 42 }), undefined)
  assert.equal(actorOfOwner({ platform: 'q'.repeat(65), user: '1' }), undefined)
  assert.equal(actorOfOwner({ platform: 'qq', user: 'u'.repeat(129) }), undefined)
})

test('the first usable bound owner wins', () => {
  const ctx = {
    get: (name: string) =>
      name === 'chatluna_setup'
        ? { snapshot: () => ({ owners: [{ platform: 'webui', user: 'web-1' }, { platform: 'qq', user: 'owner', name: '主人' }] }) }
        : undefined
  }
  assert.deepEqual(scheduleActorOf(ctx), { platform: 'qq', user: 'owner', name: '主人' })
  assert.equal(scheduleActorOf({ get: () => undefined }), undefined)
  assert.equal(scheduleActorOf(undefined), undefined)
})

test('the same identity compares equal regardless of its display name', () => {
  assert.equal(sameActor({ platform: 'qq', user: 'u1', name: 'a' }, { platform: 'qq', user: 'u1', name: 'b' }), true)
  assert.equal(sameActor({ platform: 'qq', user: 'u1' }, { platform: 'qq', user: 'u2' }), false)
  assert.equal(sameActor(undefined, undefined), true)
  assert.equal(sameActor(undefined, { platform: 'qq', user: 'u1' }), false)
  assert.equal(sameActor({ platform: 'webui', user: 'w' }, { platform: 'qq', user: 'w' }), false)
})

test('run errors become one bounded, safe line', () => {
  assert.equal(trimRunError(new Error('boom')), 'boom')
  assert.equal(trimRunError('a\nb\tc\u0000d'), 'a b c d')
  assert.equal(trimRunError('   '), undefined)
  assert.equal(trimRunError(undefined), undefined)
  assert.equal(trimRunError({ message: 'objected' }), 'objected')
  const long = trimRunError('x'.repeat(1000))
  assert.ok(long !== undefined && long.length <= 320 && long.endsWith('…'))
})
