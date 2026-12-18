import { useEffect, useRef } from 'react'

function ProfileResetDialog({ open, onCancel, onConfirm }) {
  const cancelButtonRef = useRef(null)
  const confirmButtonRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined

    cancelButtonRef.current?.focus()

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCancel()
      }

      if (event.key !== 'Tab') return

      const focusableButtons = [cancelButtonRef.current, confirmButtonRef.current]
      const currentIndex = focusableButtons.indexOf(document.activeElement)

      if (currentIndex === -1) {
        event.preventDefault()
        cancelButtonRef.current?.focus()
        return
      }

      if (event.shiftKey && currentIndex <= 0) {
        event.preventDefault()
        confirmButtonRef.current?.focus()
      } else if (!event.shiftKey && currentIndex === focusableButtons.length - 1) {
        event.preventDefault()
        cancelButtonRef.current?.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onCancel, open])

  if (!open) return null

  return (
    <div
      className="profile-reset-dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel()
      }}
    >
      <section
        className="profile-reset-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-reset-dialog-title"
        aria-describedby="profile-reset-dialog-description"
      >
        <span className="profile-reset-dialog-icon" aria-hidden="true">↺</span>
        <h2 id="profile-reset-dialog-title">¿Empezamos de cero? 🤔</h2>
        <p id="profile-reset-dialog-description">
          Se borrarán tus valoraciones y recomendaciones guardadas en este navegador.
        </p>

        <div className="profile-reset-dialog-actions">
          <button
            ref={cancelButtonRef}
            type="button"
            className="game-nav-button secondary"
            onClick={onCancel}
          >
            Cancelar
          </button>
          <button
            ref={confirmButtonRef}
            type="button"
            className="game-nav-button primary profile-reset-dialog-confirm"
            onClick={onConfirm}
          >
            Sí, reiniciar perfil
          </button>
        </div>
      </section>
    </div>
  )
}

export default ProfileResetDialog
