import {
  AGE_ASSURANCE_SWITCH,
  disableAgeAssurance,
  installAgeAssuranceBypass,
} from './ageAssuranceBypass'

describe('disableAgeAssurance', () => {
  it.each([
    {
      name: 'switch enabled by X',
      state: {
        featureSwitch: { customOverrides: { [AGE_ASSURANCE_SWITCH]: true } },
      },
    },
    {
      name: 'other overrides kept alongside',
      state: { featureSwitch: { customOverrides: { other_flag: true } } },
    },
    { name: 'no customOverrides yet', state: { featureSwitch: {} } },
  ])('turns the age check off: $name', ({ state }) => {
    disableAgeAssurance(state)
    expect(
      (
        state.featureSwitch as unknown as {
          customOverrides: Record<string, boolean>
        }
      ).customOverrides[AGE_ASSURANCE_SWITCH]
    ).toBe(false)
  })

  it('keeps unrelated overrides', () => {
    const state = { featureSwitch: { customOverrides: { other_flag: true } } }
    disableAgeAssurance(state)
    expect(state.featureSwitch.customOverrides.other_flag).toBe(true)
  })

  it.each([
    { name: 'undefined', state: undefined },
    { name: 'null', state: null },
    { name: 'a string', state: 'nope' },
    { name: 'no featureSwitch', state: { entities: {} } },
  ])('ignores unexpected state: $name', ({ state }) => {
    expect(() => disableAgeAssurance(state)).not.toThrow()
  })
})

describe('installAgeAssuranceBypass', () => {
  const makeState = () => ({
    featureSwitch: { customOverrides: { [AGE_ASSURANCE_SWITCH]: true } },
  })

  it('patches the state X assigns after the hook is installed', () => {
    const target = {} as { __INITIAL_STATE__?: ReturnType<typeof makeState> }
    installAgeAssuranceBypass(target)

    target.__INITIAL_STATE__ = makeState()

    expect(
      target.__INITIAL_STATE__?.featureSwitch.customOverrides[
        AGE_ASSURANCE_SWITCH
      ]
    ).toBe(false)
  })

  it('patches a state that was already assigned', () => {
    const target = { __INITIAL_STATE__: makeState() }
    installAgeAssuranceBypass(target)

    expect(
      target.__INITIAL_STATE__.featureSwitch.customOverrides[
        AGE_ASSURANCE_SWITCH
      ]
    ).toBe(false)
  })

  it('still lets X read and reassign the state', () => {
    const target = {} as { __INITIAL_STATE__?: unknown }
    installAgeAssuranceBypass(target)
    const first = makeState()
    const second = makeState()

    target.__INITIAL_STATE__ = first
    target.__INITIAL_STATE__ = second

    expect(target.__INITIAL_STATE__).toBe(second)
    expect(second.featureSwitch.customOverrides[AGE_ASSURANCE_SWITCH]).toBe(
      false
    )
  })
})
