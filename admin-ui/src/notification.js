// Legacy shim: re-export NotificationHelper to avoid casing/import conflicts on Windows
import { notify, subscribe } from './NotificationHelper'

export { notify, subscribe }
export default { notify, subscribe }
