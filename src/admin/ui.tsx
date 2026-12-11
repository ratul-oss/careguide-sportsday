import { AnimatePresence, motion } from 'framer-motion'
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, X } from 'lucide-react'

export function Btn({ children, onClick, kind = 'ghost', disabled, title, className = '', type = 'button' }: {
  children: ReactNode; onClick?: () => void; kind?: 'primary' | 'ghost' | 'danger' | 'soft'; disabled?: boolean; title?: string; className?: string; type?: 'button' | 'submit'
}) {
  const styles = {
    primary: 'bg-brand text-ground hover:brightness-110 shadow-[0_8px_20px_-8px_rgba(245,140,69,.8)]',
    ghost: 'bg-white/8 text-white ring-1 ring-white/12 hover:bg-white/14',
    soft: 'text-soft hover:bg-white/8 hover:text-white',
    danger: 'bg-live/15 text-[#ff9aa4] ring-1 ring-live/40 hover:bg-live/25',
  }[kind]
  return (
    <button type={type} title={title} disabled={disabled} onClick={onClick} className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 font-head text-sm font-bold transition active:scale-[.97] disabled:pointer-events-none disabled:opacity-40 ${styles} ${className}`}>
      {children}
    </button>
  )
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[90] grid place-items-center bg-black/60 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            role="dialog"
            aria-modal
            aria-label={title}
            className={`glass-strong max-h-[88vh] w-full overflow-y-auto rounded-3xl p-5 sm:p-6 thin-scroll ${wide ? 'max-w-3xl' : 'max-w-md'}`}
            initial={{ scale: 0.92, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 10 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="font-display text-2xl uppercase">{title}</h3>
              <button onClick={onClose} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/10"><X className="h-4 w-4" /></button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

interface ConfirmReq { title: string; body: ReactNode; ok: string; danger?: boolean; resolve: (v: boolean) => void }
interface Toast { id: number; text: string; type: 'ok' | 'err' }
const Ctx = createContext<{ confirm: (title: string, body: ReactNode, ok?: string, danger?: boolean) => Promise<boolean>; toast: (text: string, type?: 'ok' | 'err') => void } | null>(null)

export function AdminUiProvider({ children }: { children: ReactNode }) {
  const [req, setReq] = useState<ConfirmReq | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const confirm = useCallback((title: string, body: ReactNode, ok = 'Confirm', danger = false) => new Promise<boolean>((resolve) => setReq({ title, body, ok, danger, resolve })), [])
  const toast = useCallback((text: string, type: 'ok' | 'err' = 'ok') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, text, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800)
  }, [])
  const close = (v: boolean) => { req?.resolve(v); setReq(null) }
  return (
    <Ctx.Provider value={{ confirm, toast }}>
      {children}
      <Modal open={!!req} onClose={() => close(false)} title={req?.title ?? ''}>
        <div className="text-sm text-soft">{req?.body}</div>
        <div className="mt-6 flex justify-end gap-2">
          <Btn onClick={() => close(false)}>Cancel</Btn>
          <Btn kind={req?.danger ? 'danger' : 'primary'} onClick={() => close(true)}>{req?.ok}</Btn>
        </div>
      </Modal>
      <div className="pointer-events-none fixed bottom-4 left-1/2 z-[95] flex -translate-x-1/2 flex-col items-center gap-2">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div key={t.id} initial={{ opacity: 0, y: 20, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10 }} className="glass-strong flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold">
              {t.type === 'ok' ? <CheckCircle2 className="h-4 w-4 text-emerald-300" /> : <AlertTriangle className="h-4 w-4 text-amber-300" />}
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  )
}

export function useAdminUi() {
  const c = useContext(Ctx)
  if (!c) throw new Error('no AdminUiProvider')
  return c
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block font-head text-[11px] font-bold uppercase tracking-wider text-soft">{label}</span>
      {children}
    </label>
  )
}

export const inputCls = 'w-full rounded-xl bg-white/8 px-3 py-2 text-sm outline-none ring-1 ring-white/12 placeholder:text-soft/60 focus:ring-brand'
