export const RATE = 22050
const HOP = 512
const SIZE = 1024
const FPS = RATE / HOP
const ALIKE = .75

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const sum = a => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s }
const mean = a => a.length ? sum(a) / a.length : 0
const std = a => { const m = mean(a); let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - m) ** 2; return Math.sqrt(s / (a.length || 1)) }
const argmax = a => { let best = 0; for (let i = 1; i < a.length; i++) if (a[i] > a[best]) best = i; return best }
const argmin = a => { let best = 0; for (let i = 1; i < a.length; i++) if (a[i] < a[best]) best = i; return best }
const slice = (a, from, to) => a.slice(Math.max(0, from), Math.max(0, to))

function percentile(values, p) {
  const sorted = Float64Array.from(values).sort()
  if (!sorted.length) return 0
  const at = (sorted.length - 1) * p / 100, low = Math.floor(at), high = Math.ceil(at)
  return sorted[low] + (sorted[high] - sorted[low]) * (at - low)
}

function smooth(values, width) {
  width = Math.max(1, Math.floor(width))
  const n = values.length, out = new Float64Array(n)
  if (n < width) return out.fill(mean(values))
  const prefix = new Float64Array(n + 1)
  for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i] + values[i]
  const left = Math.floor(width / 2)
  for (let i = 0; i < n; i++) out[i] = (prefix[Math.min(n, i - left + width)] - prefix[Math.max(0, i - left)]) / width
  return out
}

function fft(re, im) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      let t = re[i]; re[i] = re[j]; re[j] = t
      t = im[i]; im[i] = im[j]; im[j] = t
    }
  }
  for (let length = 2; length <= n; length <<= 1) {
    const angle = -2 * Math.PI / length, wr = Math.cos(angle), wi = Math.sin(angle)
    for (let i = 0; i < n; i += length) {
      let cr = 1, ci = 0
      for (let k = 0; k < length / 2; k++) {
        const a = i + k, b = a + length / 2
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr
        re[b] = re[a] - tr; im[b] = im[a] - ti
        re[a] += tr; im[a] += ti
        const next = cr * wr - ci * wi
        ci = cr * wi + ci * wr
        cr = next
      }
    }
  }
}

function eachFrame(signal, size, hop, use) {
  const window = new Float64Array(size), re = new Float64Array(size), im = new Float64Array(size)
  for (let i = 0; i < size; i++) window[i] = .5 - .5 * Math.cos(2 * Math.PI * i / (size - 1))
  const half = size / 2, total = Math.floor(signal.length / hop) + 1
  for (let f = 0; f < total; f++) {
    const start = f * hop - half
    for (let i = 0; i < size; i++) {
      const at = start + i
      re[i] = at >= 0 && at < signal.length ? signal[at] * window[i] : 0
      im[i] = 0
    }
    fft(re, im)
    const mag = new Float64Array(half + 1)
    for (let i = 0; i <= half; i++) mag[i] = Math.hypot(re[i], im[i])
    use(mag)
  }
}

function onsets(signal) {
  const bin = RATE / SIZE
  const bands = [[30, 11000], [30, 160], [1800, 8000]].map(([low, high]) => {
    const from = Math.floor(low / bin)
    return { from, to: Math.min(SIZE / 2 + 1, Math.max(from + 1, Math.floor(high / bin))), last: null, rise: [] }
  })
  eachFrame(signal, SIZE, HOP, mag => {
    for (const band of bands) {
      const now = new Float64Array(band.to - band.from)
      let rise = 0
      for (let i = 0; i < now.length; i++) {
        now[i] = Math.log1p(10 * mag[band.from + i])
        if (band.last) rise += Math.max(0, now[i] - band.last[i])
      }
      band.last = now
      band.rise.push(rise)
    }
  })
  return bands.map(({ rise }) => {
    const floor = smooth(rise, FPS * .5)
    return Float64Array.from(rise, (v, i) => Math.max(0, v - floor[i]))
  })
}

function unit(values) {
  const top = values.length ? percentile(values, 99) : 0
  return Float64Array.from(values, v => top > 1e-9 ? clamp(v / top, 0, 1) : 0)
}

function peaks(onset, gap, floor) {
  const found = [], reach = Math.max(1, Math.floor(gap * FPS))
  for (let i = 1; i < onset.length - 1; i++) {
    if (onset[i] < floor || onset[i] < onset[i - 1] || onset[i] <= onset[i + 1]) continue
    const last = found[found.length - 1]
    if (last && i - last[0] < reach) {
      if (onset[i] > last[1]) found[found.length - 1] = [i, onset[i]]
      continue
    }
    found.push([i, onset[i]])
  }
  return found.map(([i, v]) => [Math.round(i / FPS * 1000) / 1000, Math.round(v * 100) / 100])
}

function tempo(onset) {
  const m = mean(onset), centred = Float64Array.from(onset, v => v - m)
  const size = 1 << Math.ceil(Math.log2(centred.length * 2))
  const re = new Float64Array(size), im = new Float64Array(size)
  re.set(centred)
  fft(re, im)
  for (let i = 0; i < size; i++) { re[i] = re[i] ** 2 + im[i] ** 2; im[i] = 0 }
  fft(re, im)
  const auto = Float64Array.from(centred, (_, i) => re[i] / size)
  if (auto.length < 3 || auto[0] <= 1e-9) return [0, 0]
  const zero = auto[0]
  for (let i = 0; i < auto.length; i++) auto[i] /= zero
  let best = 0, top = -Infinity
  for (let lag = Math.floor(FPS * 60 / 200); lag < Math.min(auto.length - 2, Math.floor(FPS * 60 / 55)); lag++) {
    const support = auto[lag] + .5 * (lag * 2 < auto.length ? auto[lag * 2] : 0)
    const score = support * Math.exp(-.5 * (Math.log2(60 * FPS / lag / 112) / .9) ** 2)
    if (score > top) { top = score; best = lag }
  }
  if (!best) return [0, 0]
  let lag = best
  const a = auto[best - 1], b = auto[best], c = auto[best + 1]
  if (Math.abs(a - 2 * b + c) > 1e-12) lag += clamp(.5 * (a - c) / (a - 2 * b + c), -.5, .5)
  let bpm = 60 * FPS / lag
  while (bpm < 72) bpm *= 2
  while (bpm >= 180) bpm /= 2
  return [bpm, Math.max(0, auto[best])]
}

function trackBeats(onset, bpm) {
  if (!bpm) return []
  const period = 60 * FPS / bpm
  const local = smooth(onset, 3), spread = std(local) + 1e-9
  for (let i = 0; i < local.length; i++) local[i] /= spread
  const score = Float64Array.from(local), back = new Int32Array(local.length).fill(-1)
  const near = Math.max(1, Math.round(period / 2)), far = Math.round(period * 2)
  const penalty = []
  for (let step = near; step <= far; step++) penalty[step] = -100 * Math.log(step / period) ** 2
  for (let t = near; t < local.length; t++) {
    let top = -Infinity, pick = 0
    for (let step = near; step <= far && step <= t; step++) {
      const option = score[t - step] + penalty[step]
      if (option > top) { top = option; pick = step }
    }
    if (top > 0) { score[t] = local[t] + top; back[t] = t - pick }
  }
  const tail = Math.max(0, score.length - far)
  let t = tail + argmax(score.subarray(tail))
  const path = []
  while (t >= 0) { path.push(t); t = back[t] }
  return path.reverse()
}

function section(curve, seconds, start, end, strongest, beats, duration) {
  const width = Math.floor(seconds * 20)
  if (curve.length <= width) return 0
  const means = new Float64Array(curve.length - width + 1)
  let running = sum(curve.subarray(0, width))
  for (let i = 0; i < means.length; i++) {
    means[i] = running / width
    running += (curve[i + width] || 0) - curve[i]
  }
  const low = Math.min(Math.floor(start * 20), means.length - 1)
  const high = Math.max(low + 1, Math.min(Math.floor(end * 20), means.length))
  let at = (low + (strongest ? argmax : argmin)(means.subarray(low, high))) / 20
  if (beats.length) at = beats.reduce((a, b) => Math.abs(b - at) < Math.abs(a - at) ? b : a)
  return Math.round(Math.min(at, Math.max(0, duration - 1)) * 1000) / 1000
}

function matched(a, b) {
  let total = 0
  const queue = [[0, a.length, 0, b.length]]
  while (queue.length) {
    const [alo, ahi, blo, bhi] = queue.pop()
    let bi = 0, bj = 0, size = 0, lengths = new Map()
    for (let i = alo; i < ahi; i++) {
      const next = new Map()
      for (let j = blo; j < bhi; j++) {
        if (a[i] !== b[j]) continue
        const k = (lengths.get(j - 1) || 0) + 1
        next.set(j, k)
        if (k > size) { bi = i - k + 1; bj = j - k + 1; size = k }
      }
      lengths = next
    }
    if (!size) continue
    total += size
    if (alo < bi && blo < bj) queue.push([alo, bi, blo, bj])
    if (bi + size < ahi && bj + size < bhi) queue.push([bi + size, ahi, bj + size, bhi])
  }
  return total
}

function alike(one, two) {
  if (one === two) return true
  const shorter = Math.min(one.length, two.length)
  if (shorter <= 8 || 2 * shorter / (one.length + two.length) < ALIKE) return false
  return 2 * matched(one, two) / (one.length + two.length) >= ALIKE
}

export function choruses(lines) {
  const keys = lines.map(l => l.text.toLowerCase().replace(/[^\p{L}\p{N}_]+/gu, ' ').trim())
  const blocks = []
  keys.forEach((key, i) => {
    if (key.length <= 5 || keys.filter(other => alike(key, other)).length < 2) return
    const block = blocks[blocks.length - 1], prev = block?.[block.length - 1]
    if (block && i - prev <= 1 && lines[i].start - lines[prev].end < 6) block.push(i)
    else blocks.push([i])
  })
  return blocks.filter(b => b.length >= 2).map(b => lines[b[0]].start)
}

export function lyricHook(lines, curve, beats, duration) {
  let starts = choruses(lines).filter(at => at < duration - 8)
  const late = starts.filter(at => at >= 6)
  if (late.length) starts = late
  if (!starts.length) return null
  const loud = starts.map(at => mean(slice(curve, Math.floor(at * 20), Math.floor((at + 10) * 20))))
  const lead = starts[argmax(loud)] - .15
  const near = beats.filter(b => b >= lead - .35 && b <= lead)
  return Math.round(Math.max(0, near.length ? near[near.length - 1] : lead) * 1000) / 1000
}

function colours(signal) {
  const size = 4096, hop = 2048
  const pitch = [], edges = Array.from({ length: 13 }, (_, i) => 60 * (9000 / 60) ** (i / 12))
  const bins = edges.slice(0, 12).map(() => [])
  for (let i = 0; i <= size / 2; i++) {
    const hz = i * RATE / size
    if (hz > 100 && hz < 2500) pitch.push([i, ((Math.round(12 * Math.log2(hz / 440)) % 12) + 12) % 12])
    for (let b = 0; b < 12; b++) if (hz >= edges[b] && hz < edges[b + 1]) bins[b].push(i)
  }
  const chroma = [], bands = []
  eachFrame(signal, size, hop, mag => {
    const c = new Float64Array(12)
    for (const [i, p] of pitch) c[p] += mag[i]
    chroma.push(c)
    bands.push(Float64Array.from(bins, list => Math.log1p(list.reduce((s, i) => s + mag[i], 0) / (list.length || 1))))
  })
  return { chroma, bands, step: hop / RATE }
}

function likeness(rows) {
  const medians = Array.from({ length: 12 }, (_, c) => percentile(rows.map(r => r[c]), 50))
  const normal = rows.map(r => {
    const v = r.map((x, c) => x - medians[c])
    const length = Math.hypot(...v) + 1e-9
    return v.map(x => x / length)
  })
  return normal.map(a => Float64Array.from(normal, b => { let s = 0; for (let c = 0; c < 12; c++) s += a[c] * b[c]; return s }))
}

const zscore = values => { const m = mean(values), s = std(values) + 1e-9; return values.map(v => (v - m) / s) }

function repeatHook(signal, curve, beats, duration, span = 32) {
  const count = beats.length
  if (count < span * 3) return null
  const { chroma, bands, step } = colours(signal)
  const edges = [...beats, duration]
  const perBeat = rows => beats.map((a, i) => {
    const from = Math.min(rows.length - 1, Math.floor(a / step))
    const to = Math.max(from + 1, Math.floor(edges[i + 1] / step))
    const part = rows.slice(from, to)
    return Float64Array.from({ length: 12 }, (_, c) => part.reduce((s, r) => s + r[c], 0) / part.length)
  })
  const harmony = likeness(perBeat(chroma)), tone = likeness(perBeat(bands))
  const total = count - span + 1
  const windows = Array.from({ length: total }, () => new Float64Array(total))
  for (let offset = 1 - total; offset < total; offset++) {
    const diagonal = []
    for (let r = Math.max(0, -offset); r < count && r + offset < count; r++) diagonal.push(.6 * harmony[r][r + offset] + .4 * tone[r][r + offset])
    if (diagonal.length < span) continue
    let running = 0
    for (let i = 0; i < diagonal.length; i++) {
      running += diagonal[i] - (i >= span ? diagonal[i - span] : 0)
      if (i < span - 1) continue
      const row = i - span + 1 + Math.max(0, -offset), column = row + offset
      if (row < total && column >= 0 && column < total) windows[row][column] = running / span
    }
  }
  const repeats = new Float64Array(total)
  for (let i = 0; i < total; i++) {
    const row = Float64Array.from(windows[i])
    const blank = j => row.fill(-9, Math.max(0, j - span), Math.min(total, j + span))
    blank(i)
    for (let k = 0; k < 2; k++) {
      const j = argmax(row)
      repeats[i] += row[j] / 2
      blank(j)
    }
  }
  const loud = (a, b) => mean(slice(curve, Math.floor(a * 20), Math.max(Math.floor(a * 20) + 1, Math.floor(b * 20))))
  const at = i => beats[clamp(i, 0, count - 1)]
  const starts = beats.slice(0, total)
  const energy = starts.map((b, i) => loud(b, at(i + span)))
  const rise = starts.map((b, i) => loud(b, at(i + 4)) - loud(at(i - 4), b))
  const zr = zscore(Array.from(repeats)), ze = zscore(energy), zu = zscore(rise)
  const score = starts.map((b, i) => b < Math.max(6, duration * .08) || b > duration * .8 ? -Infinity : zr[i] + .5 * ze[i] + .8 * zu[i])
  const best = argmax(score)
  return Number.isFinite(score[best]) ? starts[best] : null
}

export function analyse(signal, lines = []) {
  const duration = signal.length / RATE
  const unusable = reason => ({ usable: false, reason, duration })
  if (duration < .5) return unusable('unreadable')
  const rms = new Float64Array(Math.floor(duration * 20))
  for (let i = 0; i < rms.length; i++) {
    const from = Math.floor(i * RATE / 20), to = Math.floor((i + 1) * RATE / 20)
    let square = 0
    for (let k = from; k < to; k++) square += signal[k] ** 2
    rms[i] = Math.sqrt(square / (to - from))
  }
  const loud = percentile(rms, 95)
  if (loud < 3e-3) return unusable('silent')
  const gated = rms.filter(v => v > loud * .25)
  const loudness = Math.sqrt(mean(gated.map(v => v * v)))
  const absolute = new Float64Array(Math.ceil(signal.length / 8))
  for (let i = 0; i < absolute.length; i++) absolute[i] = Math.abs(signal[i * 8])
  const gain = clamp(Math.min(.14 / loudness, .92 / Math.max(percentile(absolute, 99.9), 1e-6)), .2, 4)
  const lead = Math.max(0, rms.findIndex(v => v > loud * .12)) / 20

  const [raw, low, high] = onsets(signal)
  const attack = clamp((percentile(raw, 99) - 30) / 90, 0, 1)
  const onset = unit(raw)
  const [bpm, strength] = tempo(onset)
  const frames = trackBeats(onset, bpm).filter(f => {
    const at = Math.floor(f / FPS * 20)
    return f / FPS >= lead - .1 && Math.max(0, ...slice(rms, at - 2, at + 3)) > loud * .12
  })
  const beats = frames.map(f => Math.round(f / FPS * 1000) / 1000)
  let confidence = 0
  if (frames.length > 8) {
    const around = frames.map(f => Math.max(...slice(onset, f - 2, f + 3)))
    const anywhere = []
    for (let i = 0; i < onset.length - 5; i += 5) anywhere.push(Math.max(...slice(onset, i, i + 5)))
    const lift = mean(around) / (mean(anywhere) + 1e-9)
    let steady = 0
    for (let i = 1; i < frames.length; i++) steady += Math.abs((frames[i] - frames[i - 1]) / (60 * FPS / bpm) - 1) < .12
    steady /= frames.length - 1
    confidence = (clamp((lift - 1) / .8, 0, 1) * .5 + clamp(strength / .3, 0, 1) * .3 + clamp((steady - .6) / .4, 0, 1) * .2) * attack
  }

  const curve = smooth(rms.map(v => clamp(v / loud, 0, 1)), 3)
  const busy = smooth(Float64Array.from(curve, (_, i) => {
    const at = i / 20 * FPS, from = Math.min(onset.length - 1, Math.floor(at)), to = Math.min(onset.length - 1, from + 1)
    return onset[from] + (onset[to] - onset[from]) * (at - Math.floor(at))
  }), 20)
  let drop = section(curve.map((v, i) => v + .25 * busy[i]), 16, Math.max(lead, duration * .12), duration * .75, true, beats, duration)
  let hook = 'energy'
  const sung = lines.length ? lyricHook(lines, curve, beats, duration) : null
  if (sung !== null) { drop = sung; hook = 'lyrics' }
  else if (confidence >= .5) {
    const repeated = repeatHook(signal, curve, beats, duration)
    if (repeated !== null) { drop = repeated; hook = 'repeat' }
  }
  return {
    usable: true, duration, bpm, confidence, gain, lead, drop, hook, beats,
    kicks: peaks(unit(low), .22, .3), snares: peaks(unit(high), .24, .4),
    curve: Uint8Array.from(curve, v => Math.floor(clamp(v * 255, 0, 255)))
  }
}
