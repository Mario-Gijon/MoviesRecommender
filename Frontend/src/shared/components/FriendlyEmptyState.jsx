function FriendlyEmptyState({ icon, title, description, actionLabel, onAction }) {
  return (
    <div className="friendly-empty-state">
      <span className="friendly-empty-state-icon" aria-hidden="true">{icon}</span>
      <strong>{title}</strong>
      <span>{description}</span>

      {actionLabel && onAction ? (
        <button
          type="button"
          className="game-nav-button primary friendly-empty-state-action"
          onClick={onAction}
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  )
}

export default FriendlyEmptyState
