import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, it } from "node:test"

// The Paper / Live Test toggle is site-side wiring in the static
// public files (no engine module behind it), so these checks read the
// shipped HTML/JS/CSS directly and pin the pieces Matt asked for:
// the segmented control, the live banner copy, the collapsible Live
// test section after the Scorecard, the localStorage persistence, and
// the not-armed line for /livebook.
describe("paper / live test mode toggle", () => {
  const html = readFileSync(path.resolve("public/index.html"), "utf8")
  const app = readFileSync(path.resolve("public/app.js"), "utf8")
  const css = readFileSync(path.resolve("public/styles.css"), "utf8")

  it("puts a Paper / Live Test segmented control in the header actions", () => {
    assert.ok(html.includes('id="mode-paper"'))
    assert.ok(html.includes('id="mode-live"'))
    assert.ok(html.includes(">Paper</button>"))
    assert.ok(html.includes(">Live Test</button>"))
    assert.ok(html.indexOf('id="mode-paper"') < html.indexOf('id="refresh-all"'))
  })

  it("carries the live banner with the $2 test size, hidden by default", () => {
    assert.ok(html.includes('id="live-banner"'))
    assert.ok(html.includes("LIVE TEST MODE — real SOL trades at $2 test size. Paper book keeps running as the control."))
  })

  it("places a collapsible Live test section after the Scorecard and before Equity", () => {
    assert.ok(html.includes('id="live-test-card"'))
    assert.ok(html.includes('data-collapse="livetest"'))
    assert.ok(html.includes('id="collapse-livetest"'))
    assert.ok(html.includes('id="live-body"'))
    const scorecard = html.indexOf("<h2>Scorecard</h2>")
    const live = html.indexOf('id="live-test-card"')
    const equity = html.indexOf("<h2>Equity</h2>")
    assert.ok(scorecard !== -1 && live > scorecard && equity > live)
  })

  it("persists the mode per-browser and still sends the settings intent", () => {
    assert.ok(app.includes('localStorage.getItem("daydip-mode")'))
    assert.ok(app.includes('localStorage.setItem("daydip-mode", mode)'))
    assert.ok(app.includes('sendIntent({ type: "settings", patch: { mode: next } })'))
  })

  it("reads /livebook and falls back to the exact not-armed line", () => {
    assert.ok(app.includes("`${RUNNER}/livebook`"))
    assert.ok(app.includes("Live test not armed yet — wallet key not connected."))
  })

  it("styles the segmented control and the amber live banner", () => {
    assert.ok(css.includes(".mode-toggle"))
    assert.ok(css.includes(".mode-option.active"))
    assert.ok(css.includes(".live-banner"))
  })
})
