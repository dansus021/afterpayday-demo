// Only generated synthetic PDFs. No secret or statement data in the report.
import { chromium } from 'playwright'
import { spawnSync } from 'node:child_process'
import { randomBytes, createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { sampleFile } from './sampleFile.mjs'

const base = 'https://dansus021.github.io/afterpayday-demo/'
// Windows checkouts may have converted text to CRLF.
const digest = (bytes) =>
  createHash('sha256').update(bytes.toString('utf8').replaceAll('\r\n', '\n')).digest('hex')
const hash = {}
for (const name of ['index.html', 'en-index.html']) {
  hash[name] = digest(await readFile(new URL('../' + name, import.meta.url)))
}
const token = () => randomBytes(16).toString('hex')
const secret = token()
const cases = []
const encrypt = `
import sys, io, json, base64
from pypdf import PdfReader, PdfWriter
x=json.load(sys.stdin)
doc=PdfReader(io.BytesIO(base64.b64decode(x['pdf'])))
out=PdfWriter()
out.append_pages_from_reader(doc)
out.encrypt(x['password'],algorithm=x['algorithm'])
b=io.BytesIO()
out.write(b)
check=PdfReader(io.BytesIO(b.getvalue()))
assert check.is_encrypted and not check.decrypt('') and check.decrypt(x['password'])
assert len(check.pages)==1
sys.stdout.write(base64.b64encode(b.getvalue()).decode())
`
async function fixture(bank, algorithm) {
  const pdf = Buffer.from(await sampleFile(bank).arrayBuffer()).toString('base64')
  const r = spawnSync(process.env.TEST_PYTHON || 'python', ['-c', encrypt], {
    input: JSON.stringify({ pdf, algorithm, password: secret }),
    encoding: 'utf8',
    windowsHide: true,
  })
  assert.equal(r.status, 0, 'PDF encryption requires pypdf and cryptography')
  return {
    name: 'SYNTHETIC-' + bank + '.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(r.stdout, 'base64'),
  }
}
const files = {}
for (const bank of ['BCA', 'Jago'])
  for (const bits of [128, 256]) files[bank + bits] = await fixture(bank, 'AES-' + bits)

async function check(browser, channel, ids, en, offline) {
  const url = base + (en ? 'en-index.html' : '')
  const ctx = await browser.newContext({ viewport: { width: en ? 390 : 1440, height: 890 } })
  const p = await ctx.newPage()
  p.setDefaultTimeout(12000)
  let phase = 'load'
  const info = {
    channel,
    version: browser.version(),
    url,
    ids,
    offlineAfterLoad: offline,
    requests: [],
    workers: [],
    errors: [],
  }
  cases.push(info)
  ctx.on('request', (q) => {
    if (/^https?:/.test(q.url()))
      info.requests.push([
        phase,
        q.method(),
        q.url() === url ? 'dashboard' : 'unexpected',
        q.postDataBuffer()?.length || 0,
      ])
  })
  p.on('websocket', () => info.errors.push('WebSocket'))
  p.on('pageerror', () => info.errors.push('page error'))
  p.on('worker', (w) => info.workers.push(new URL(w.url()).protocol))
  try {
    const response = await p.goto(url, { timeout: 30000 })
    assert.equal(response.status(), 200)
    info.sha256 = digest(await response.body())
    assert.equal(info.sha256, hash[en ? 'en-index.html' : 'index.html'])
    const policy = await p.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
    assert(policy.includes("connect-src 'none'") && policy.includes("form-action 'none'"))
    await p.locator('.hero-actions .primary').waitFor()
    if (offline) await ctx.setOffline(true)
    phase = 'select'
    await p.click('.hero-actions .primary')
    const [picker] = await Promise.all([p.waitForEvent('filechooser'), p.click('dialog .drop')])
    await picker.setFiles(ids.map((id) => files[id]))
    const submit = p.locator('dialog button[type=submit]')
    const password = p.locator('dialog input[type=password]')
    for (const step of ['empty', 'wrong', 'correct']) {
      phase = step
      if (step !== 'empty') await password.fill(step === 'wrong' ? token() : secret)
      const before = info.workers.length
      await submit.click()
      if (step === 'correct') break
      await password.waitFor()
      await p.locator('dialog [role=alert]').waitFor()
      assert.match(await p.innerText('dialog [role=alert]'), /kata sandi PDF|correct PDF password/)
      assert.equal(await p.locator('.report').count(), 0)
      assert(info.workers.length > before)
      info[step] = 'password required'
    }
    await p.locator('.report').waitFor()
    info.correct = await p.innerText('.report span')
    assert(info.correct.includes(en ? 'Balances match' : 'Saldo cocok'))
    assert.equal(await password.count(), 0)
    const net = ids.length === 2 ? 2775000 : ids[0].startsWith('BCA') ? 2375000 : 400000
    assert((await p.innerText('body')).includes('Rp' + net.toLocaleString(en ? 'en-US' : 'id-ID')))
    phase = 'export'
    const [download] = await Promise.all([p.waitForEvent('download'), p.click('button.export')])
    const csv = await readFile(await download.path(), 'utf8')
    assert(!csv.includes(secret))
    const amounts = csv
      .trim()
      .split(/\r?\n/)
      .slice(1)
      .map((row) => Number(row.slice(1, -1).split('","')[4]))
    info.rows = amounts.length
    info.net = amounts.reduce((a, b) => a + b, 0)
    assert.equal(info.rows, 4 * ids.length)
    assert.equal(info.net, net)
    info.storage = await p.evaluate(async () => [
      localStorage.length,
      sessionStorage.length,
      (await indexedDB.databases()).length,
      (await caches.keys()).length,
    ])
    assert.deepEqual(info.storage, [0, 0, 0, 0])
    phase = 'clear'
    await p.locator('.report button').last().click()
    await p.click('dialog .black')
    await p.locator('.badge').waitFor()
    await p.waitForTimeout(500)
    await ctx.close()
    assert.deepEqual(info.errors, [])
    assert.deepEqual(info.requests, [['load', 'GET', 'dashboard', 0]])
    assert(info.workers.every((w) => w === 'blob:'))
    info.status = 'PASS'
    console.log(channel, ids, offline, info.status, info.net)
  } finally {
    await ctx.close()
  }
}
try {
  await Promise.all(
    ['chrome', 'msedge'].map(async (channel) => {
      const b = await chromium.launch({ channel })
      try {
        await check(b, channel, ['BCA128'], false, false)
        await check(b, channel, ['Jago256'], true, false)
        await check(b, channel, ['BCA256', 'Jago128'], false, false)
        await check(b, channel, ['BCA128', 'Jago256'], true, true)
      } finally {
        await b.close()
      }
    }),
  )
} finally {
  await writeFile(
    new URL('./live-password.json', import.meta.url),
    JSON.stringify({ checkedAt: new Date(), cases }, null, 2),
  )
}
