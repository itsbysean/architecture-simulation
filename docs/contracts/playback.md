# Playback lifecycle

M9-Task05 extends the existing [particle renderer](particle-renderer.md). It does not add an event system, second controller/clock/RAF, or a new wire contract. [visualization-v1](visualization-v1.md), DES scheduling, canonical results, calculation-model hashes and approvals are unchanged.

## Ownership

| Owner | Responsibility |
| --- | --- |
| Engine / WorkerController | Compute and deliver the canonical result independently; validate the bounded package, preserve run/sequence guards, release Worker and Blob URL |
| FlowTimeline | Unchanged deterministic virtual-time/ordinal → presentation mapping, waves, sampling/geometry/cap coverage and frame lookup |
| SvgParticleRenderer | One presentation clock, speed, lifecycle, one RAF, particle pool, generation guard and exact final/rewind operations |
| GraphView / ReplayView | Project the same renderer cursor into exact retained aggregate frames and separately labelled sampled/staged observations |
| Viewer | Bind native controls, pending play/pause intent during calculation/handoff, visibility/media listeners, calculation progress and separate playback progress |

Final Metrics/export become available at calculation completion. Replay may still be preparing or playing. No calculation is repeated to replay the same data.

## States and controls

`ParticleStatus.state` is empty, ready, playing, paused, stopped, completed or disposed. Viewer additionally labels calculation-waiting and package-preparing states. `pauseReason` distinguishes user and visibility; `completionReason` distinguishes timeline, show-results, reduced-motion and motion-off. No high-frequency live region announces frame changes.

| Action | Behavior |
| --- | --- |
| Run | Existing new calculation; discard prior replay and request autoplay. Disabled during active calculation or pending edits. |
| Play / Replay | Enabled for a prepared ready/stopped/completed package. Play continues the prepared initial cursor; Replay rewinds a completed/stopped one. Repeated API Play while playing is a no-op. No Worker RUN message. |
| Pause | Freeze renderer clock, particle transforms and projected state; pause a running calculation too. A pause during handoff prevents later autoplay. |
| Resume | Explicit continuation of a paused calculation/replay; never auto-resume on foreground. Disabled while hidden. |
| Reset playback | `rewind()`: invalidate callbacks, clear particle pool and observed component/edge markers, set presentation/virtual cursor to zero and ready, retain the same timeline/data/result. No DES run. Before the first saved frame, counts are labelled unavailable. |
| Reset Simulation | Existing full reset: discard package/results, reset Worker/run identity, unlock draft fields; a later Run recalculates the same draft/seed. |
| Show results | Enabled only with canonical result and validated replay data. Cancel RAF, remove particles, select the package's exact final frame and mark playback completed. Open the Results panel. It never cancels or changes DES. Final Metrics already remain readable during data handoff. |
| Stop | Cancel live calculation/handoff if any; stop/rewind prepared playback and hide its particles. Keep any canonical terminal/partial result. A completed calculation is not relabelled cancelled. |
| Dispose / replace / new Run | Invalidate old callbacks, discard owned data/pool/presentation state; final disposal also removes policy listeners and disables controls. |

Settings are view-only. Speed and the user's motion choice survive playback and simulation resets/model replacement within the Viewer. They do not enter model JSON, approval, canonical result, visualization package or timeline digest.

## Clock and speed

Supported speeds are **0.5×, 1×, 2×, 4× and 8×**. The Viewer and standalone Renderer start at **1×** so users can follow individual transitions. Task06 measured the previous 4× default. The one Renderer clock accumulates `max(0, now-lastWallTimestamp) * speed`. It uses RAF timestamps and the same performance time origin for control actions. At a speed change, first settle to the control timestamp with the old speed, then apply the new speed. Pause settles the last visible interval, cancels the callback and freezes the cursor. Resume establishes a new wall origin, excluding the paused interval.

FlowTimeline is unchanged. Its 120ms logical presentation wave takes 120/speed wall milliseconds; virtual time remains held throughout that wave. Real virtual gaps are sped up by the same factor. No authoritative event is deleted to shorten replay. Some sampled transitions can pass between display frames at high speed: look up the current frame directly, retain the package/order and exact aggregate projection, and do not queue a catch-up animation history.

Task04's approved models have 1,185 / 1,498 / 1,391 waves. Their staging time is 142,200 / 179,760 / 166,920ms, plus 985 / 2,478 / 2,258ms of virtual gaps. This explains 143,185 / 182,238 / 169,178ms at 1×. Logical presentation duration is unchanged at every speed; expected active wall time is that duration divided by speed. It is not request latency or throughput.

The UI labels current virtual time and actual computed range (including work processed during drain), configured arrival/drain allowances, presentation position/duration, speed and playback progress. Simulation progress is separate. Sparse aggregate values retain their exact saved time+ordinal and are held without interpolation. Periodic frame-driven text/state notifications are limited to one per 100ms **wall** interval; direct control/lifecycle changes notify immediately.

## Motion and visibility

OS `prefers-reduced-motion` OR the user's Motion=Off disables spatial playback. Load/Play/a dynamic preference change selects the exact final frame, clears particles/RAF and completes playback. Static Inspector tables, text/symbols, exact counts and Metrics remain. Reset playback still provides a static initial ready cursor; Play/Show results can immediately return to final state. Switching motion back on never auto-starts; explicit Replay is required. The OS preference cannot be overridden by System mode.

Viewer owns one document `visibilitychange` listener and one media-query change listener, removes both on dispose, and reuses them across graph replacement. Owned Viewer/Inspector/Canvas DOM handlers use abort signals; disposed Canvas nodes leave the tab order and ignore input. Initial Play and every RAF check current visibility/motion as well. Hidden while playing freezes the **last visible frame** and records pauseReason=visibility without adding a delayed hidden interval. Visible remains paused. User Pause stays reason=user across visibility changes. Explicit Resume rebases the wall origin; there is no hidden-time catch-up burst or event resampling. A live engine may continue under its existing budgets.

Native buttons/selects, persistent labels/descriptions and existing focus indicators are retained. Play/Replay changes its accessible label without `aria-pressed`. Only meaningful playback state transitions update the polite status region; clock/counter text is not live. No flashing effects or animation-end dependency are introduced.

## APIs and verification limits

Renderer retains `load/play/pause/stop/reset/dispose`, and adds `rewind`, `showResults`, `setSpeed`, `setMotionOff`, `policyChanged` and `visibilityChanged`. `reset` discards data; `rewind` retains it. Status adds speed, motion/hidden flags, pause/completion reasons and an instantaneous pendingFrame flag. The existing injected `ParticleEnvironment` supplies request/cancel/create/motionAllowed plus now/hidden. Fake clocks verify exact arithmetic; native SVG tests verify DOM/control behavior.

These are Task06 integration points for RAF work/input response, actual Main/Worker heap, repeated-reset retention and long-run coverage profiling. Task05 duration tests measure active wall playback, Show-results handler plus two-frame observation delay, and static reduced-motion behavior. They do not claim final frame/heap budgets. Headless native-tab visibility is probed; where the browser stays visible, tests explicitly inject visibility state/events and disclose that OS-level minimization/background scheduling remains a manual validation limit.
