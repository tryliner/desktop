import { analyse } from './analyze.js'

self.onmessage = ({ data: { id, signal, lines } }) => {
  try {
    self.postMessage({ id, meta: analyse(signal, lines) })
  } catch (error) {
    self.postMessage({ id, error: String(error) })
  }
}
