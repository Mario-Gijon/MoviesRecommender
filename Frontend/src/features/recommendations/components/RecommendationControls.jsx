import {
  hasMinimumRecommendationRatings,
  isStrategyEnabled,
} from '../strategies'
import StrategySelector from './StrategySelector'

function RecommendationControls({
  selectedStrategy,
  onSelectStrategy,
  onGenerateRecommendations,
  isLoadingRecommendations,
  ratedMoviesCount,
  hasCachedRecommendations,
  successFeedbackToken,
}) {
  const canGenerate =
    hasMinimumRecommendationRatings(ratedMoviesCount) &&
    isStrategyEnabled(selectedStrategy) &&
    !isLoadingRecommendations

  return (
    <div className="recommend-toolbar compact-recommend-toolbar">
      <StrategySelector value={selectedStrategy} onChange={onSelectStrategy} />

      {hasCachedRecommendations ? (
        <div
          className={[
            'recommendation-success-feedback',
            successFeedbackToken ? 'is-celebrating' : '',
          ].filter(Boolean).join(' ')}
          role="status"
          aria-live="polite"
        >
          <span>¡Ya tienes tus recomendaciones! 🎉</span>
          {successFeedbackToken ? (
            <span className="recommendation-success-confetti" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
              <i />
            </span>
          ) : null}
        </div>
      ) : (
        <button
          type="button"
          className="game-nav-button primary generate-button"
          onClick={onGenerateRecommendations}
          disabled={!canGenerate}
        >
          {isLoadingRecommendations ? 'Generando...' : 'Recomendar'}
        </button>
      )}
    </div>
  )
}

export default RecommendationControls
