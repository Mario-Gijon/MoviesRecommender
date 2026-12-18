import MoviesGrid from './MoviesGrid'
import FriendlyEmptyState from '../../../shared/components/FriendlyEmptyState'

function RatedMoviesStep({
  ratedMovies,
  ratings,
  onRate,
  onNavigateToRating,
}) {
  return (
    <div className="review-game-step compact-step">
      <section className="game-catalog-panel review-panel">
        {ratedMovies.length ? (
          <MoviesGrid
            movies={ratedMovies}
            ratings={ratings}
            onRate={onRate}
          />
        ) : (
          <div className="game-state">
            <FriendlyEmptyState
              icon="🎬"
              title="Todavía no conozco tus gustos"
              description="Valora algunas películas y empezaré a conocerte mejor 😊"
              actionLabel="Valorar películas"
              onAction={onNavigateToRating}
            />
          </div>
        )}
      </section>
    </div>
  )
}

export default RatedMoviesStep
