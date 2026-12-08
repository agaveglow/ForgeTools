# MakeDo responsive-device QA

Status: responsive implementation updated; physical-device verification outstanding.

MakeDo must remain usable in portrait and landscape. It must not request or force a specific orientation.

## Rotation checks

1. Open the game on a phone in portrait.
2. Start the game and check that the movement stick, action buttons, toolbar and status panels do not overlap one another.
3. Rotate to landscape while playing. The game should keep running; the camera should fill the new viewport without stretching, black bars or a stale aspect ratio.
4. Check that the tool bar moves into a horizontal strip, the inspect panel stays to one side, and the action controls remain reachable.
5. Rotate back to portrait. The layout should return without refreshing or losing the current world state.
6. Repeat while the bag, notebook, inspect panel and pause menu are open.

## Device-size coverage

Test at least:
- A narrow/compact phone in portrait.
- A larger phone in portrait and landscape.
- A tablet in both orientations.
- A desktop browser resized to a narrow and short viewport.

Check cut-outs, rounded corners, browser address-bar changes, and safe-area spacing. No important button should be hidden behind the system UI.

## Performance checks

On lower-spec hardware:
- Start on Low or Medium graphics quality.
- Check for stable input response and acceptable frame pacing.
- Rotate while moving and while a panel is open.
- Confirm the game remains interactive after repeated rotations.
- Watch for excessive heat, battery drain or memory pressure during a longer session.

## Acceptance criteria

- No forced orientation or reload on rotation.
- Camera and canvas match the visible viewport after rotation and browser chrome changes.
- No overlapping or unreachable essential controls.
- Text and tap targets remain usable.
- The same save/world and simulation state survives orientation changes.
- Reduced-motion preference is respected.

Record device model, browser, orientation, approximate screen dimensions, graphics setting and any failure. CI is not a substitute for this physical-device check.
