import { CSS, FONTS, MARKUP, createStory } from './story.generated.js'

let fontsAdded = false

function addFonts() {
  if (fontsAdded) return
  fontsAdded = true
  for (const [family, encoded] of Object.entries(FONTS)) {
    const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0))
    document.fonts.add(new FontFace(family, bytes, { weight: '100 900' }))
  }
}

async function monoHalfRate(buffer) {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i))
  const signal = new Float32Array(Math.floor(buffer.length / 2))
  for (let i = 0; i < signal.length; i++) {
    if (i % 262144 === 0) await new Promise(next => setTimeout(next))
    let sum = 0
    for (const channel of channels) sum += channel[i * 2] + channel[i * 2 + 1]
    signal[i] = sum / (channels.length * 2)
  }
  return signal
}

const moduleWorker = () => new Worker(new URL('./analyze.worker.js', import.meta.url), { type: 'module' })

function analyser(createWorker = moduleWorker) {
  const worker = createWorker()
  const waiting = new Map()
  let asked = 0
  worker.onmessage = ({ data }) => {
    const job = waiting.get(data.id)
    waiting.delete(data.id)
    if (data.error) job?.reject(new Error(data.error))
    else job?.resolve(data.meta)
  }
  return {
    analyse: async (buffer, lines) => {
      const signal = await monoHalfRate(buffer)
      return new Promise((resolve, reject) => {
        const id = ++asked
        waiting.set(id, { resolve, reject })
        worker.postMessage({ id, signal, lines }, [signal.buffer])
      })
    },
    stop: () => worker.terminate()
  }
}

export function mountWrapped(host, { report, lang, framed, loadTrack, onClose, onShare, createWorker, saved, onProgress }) {
  addFonts()
  const shadow = host.shadowRoot ?? host.attachShadow({ mode: 'open' })
  shadow.innerHTML = `<style>${CSS}</style><div class="root">${MARKUP}</div>`
  const worker = analyser(createWorker)
  const destroy = createStory({
    root: shadow.querySelector('.root'),
    query: new URLSearchParams(),
    report,
    lang,
    framed,
    close: onClose,
    saved,
    progress: onProgress,
    share: onShare,
    loadTrack: async id => {
      const { bytes, lines = [] } = await loadTrack(id)
      return { bytes, analyse: buffer => worker.analyse(buffer, lines) }
    }
  })
  return () => {
    destroy()
    worker.stop()
    shadow.innerHTML = ''
  }
}
