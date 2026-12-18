import { useEffect, useMemo, useRef, useState } from 'react'

import { fetchPublicCatalogPage } from './features/movies/movies.api'
import {
  canonicalMovieId,
  clearSession,
  createDefaultSession,
  DEFAULT_COLLABORATIVE_ALGORITHM,
  loadSession,
  mergeMovieSnapshot,
  ratingsFingerprint,
  saveSession,
  validateOrMigrateSession,
} from './features/profile/session'
import RateMoviesStep from './features/movies/components/RateMoviesStep'
import RateMoviesControls from './features/movies/components/RateMoviesControls'
import RatedMoviesStep from './features/movies/components/RatedMoviesStep'
import RatedMoviesControls from './features/movies/components/RatedMoviesControls'
import RecommendationsStep from './features/recommendations/components/RecommendationsStep'
import RecommendationControls from './features/recommendations/components/RecommendationControls'
import {
  createRecommendationRequestId,
  RecommendationRequestError,
  requestRecommendations,
} from './features/recommendations/recommendations.api'
import {
  getRecommendationRatingGuidance,
  hasMinimumRecommendationRatings,
} from './features/recommendations/strategies'
import AppLayout from './shared/components/AppLayout'
import ProfileResetDialog from './shared/components/ProfileResetDialog'
import StepNavigation from './shared/components/StepNavigation'
import StepShell from './shared/components/StepShell'

const STEPS = [
  {
    id: 1,
    title: 'Valora películas',
    shortTitle: 'Valorar',
    narrowTitle: 'Valorar',
    description: 'Crea tu perfil de gustos',
  },
  {
    id: 2,
    title: 'Revisa tu perfil',
    shortTitle: 'Perfil',
    narrowTitle: 'Perfil',
    description: 'Comprueba tus valoraciones',
  },
  {
    id: 3,
    title: 'Recomendar',
    shortTitle: 'Recomendar',
    narrowTitle: 'Recom.',
    description: 'Obtén tus recomendaciones',
  },
]

const CATALOG_PAGE_SIZE = 40

function App() {
  const [restoredSession] = useState(loadSession)
  const [activeStep, setActiveStep] = useState(1)
  const [movies, setMovies] = useState([])
  const [movieIndex, setMovieIndex] = useState({})
  const [catalogPage, setCatalogPage] = useState(1)
  const [catalogPageSize] = useState(CATALOG_PAGE_SIZE)
  const [catalogTotalPages, setCatalogTotalPages] = useState(0)
  const [catalogSearch, setCatalogSearch] = useState('')
  const [debouncedCatalogSearch, setDebouncedCatalogSearch] = useState('')
  const [ratings, setRatings] = useState(restoredSession.ratings)
  const [ratedMovieSnapshots, setRatedMovieSnapshots] = useState(restoredSession.ratedMovieSnapshots)
  const [selectedStrategy, setSelectedStrategy] = useState(restoredSession.selectedStrategy)
  const [selectedCollaborativeAlgorithm, setSelectedCollaborativeAlgorithm] = useState(restoredSession.selectedCollaborativeAlgorithm)
  const [recommendationsByAlgorithm, setRecommendationsByAlgorithm] = useState(restoredSession.recommendationsByAlgorithm)
  const [isCatalogLoading, setIsCatalogLoading] = useState(true)
  const [isCatalogLoadingMore, setIsCatalogLoadingMore] = useState(false)
  const [isLoadingRecommendations, setIsLoadingRecommendations] = useState(false)
  const [catalogError, setCatalogError] = useState('')
  const [recommendationError, setRecommendationError] = useState(null)
  const [recommendationNotice, setRecommendationNotice] = useState('')
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false)
  const [recommendationSuccessToken, setRecommendationSuccessToken] = useState(0)
  const [recommendationSuccessAlgorithm, setRecommendationSuccessAlgorithm] = useState(null)
  const catalogRequestIdRef = useRef(0)
  const skipNextPersistRef = useRef(false)
  const selectedAlgorithm = selectedStrategy === 'content'
    ? 'tfidf'
    : DEFAULT_COLLABORATIVE_ALGORITHM
  const currentRatingsFingerprint = useMemo(() => ratingsFingerprint(ratings), [ratings])

  useEffect(() => {
    if (skipNextPersistRef.current) {
      skipNextPersistRef.current = false
      return
    }
    saveSession({
      version: 1,
      ratings,
      ratedMovieSnapshots,
      selectedStrategy,
      selectedCollaborativeAlgorithm,
      recommendationsByAlgorithm,
    })
  }, [ratings, ratedMovieSnapshots, selectedStrategy, selectedCollaborativeAlgorithm, recommendationsByAlgorithm])

  useEffect(() => {
    function syncSession(event) {
      if (event.key !== 'sinbad2.moviesRecommender.session.v1') return
      let session = createDefaultSession()
      try {
        session = event.newValue ? validateOrMigrateSession(JSON.parse(event.newValue)) : session
      } catch {
        // A malformed external update must not disrupt the active tab.
      }
      skipNextPersistRef.current = true
      setRatings(session.ratings)
      setRatedMovieSnapshots(session.ratedMovieSnapshots)
      setSelectedStrategy(session.selectedStrategy)
      setSelectedCollaborativeAlgorithm(session.selectedCollaborativeAlgorithm)
      setRecommendationsByAlgorithm(session.recommendationsByAlgorithm)
      setRecommendationError(null)
      setRecommendationNotice('')
      setRecommendationSuccessToken(0)
      setRecommendationSuccessAlgorithm(null)
    }
    window.addEventListener('storage', syncSession)
    return () => window.removeEventListener('storage', syncSession)
  }, [])

  async function loadCatalogPage({ page, append, search }) {
    const requestId = catalogRequestIdRef.current + 1
    catalogRequestIdRef.current = requestId

    if (append) {
      setIsCatalogLoadingMore(true)
      setCatalogError('')
    } else {
      setIsCatalogLoading(true)
      setCatalogError('')
      setMovies([])
    }

    try {
      const response = await fetchPublicCatalogPage({
        page,
        pageSize: catalogPageSize,
        search,
        genre: '',
      })

      if (requestId !== catalogRequestIdRef.current) {
        return
      }

      setMovies((currentMovies) => {
        if (!append) {
          return response.items
        }

        const nextMovies = [...currentMovies]
        const seenMovieIds = new Set(currentMovies.map((movie) => movie.id))

        response.items.forEach((movie) => {
          if (!seenMovieIds.has(movie.id)) {
            seenMovieIds.add(movie.id)
            nextMovies.push(movie)
          }
        })

        return nextMovies
      })

      setMovieIndex((currentIndex) => {
        const nextIndex = { ...currentIndex }

        response.items.forEach((movie) => {
          nextIndex[movie.id] = movie
        })

        return nextIndex
      })
      setRatedMovieSnapshots((currentSnapshots) => {
        let changed = false
        const nextSnapshots = { ...currentSnapshots }
        response.items.forEach((movie) => {
          const movieId = canonicalMovieId(movie)
          if (movieId && ratings[movieId]) {
            nextSnapshots[movieId] = mergeMovieSnapshot(nextSnapshots[movieId], movie)
            changed = true
          }
        })
        return changed ? nextSnapshots : currentSnapshots
      })

      setCatalogPage(response.page)
      setCatalogTotalPages(response.totalPages)
      setCatalogError('')
    } catch {
      if (requestId !== catalogRequestIdRef.current) {
        return
      }

      if (!append) {
        setMovies([])
      }

      setCatalogError('Catálogo no disponible')
    } finally {
      if (requestId !== catalogRequestIdRef.current) {
        // eslint-disable-next-line no-unsafe-finally
        return
      }

      setIsCatalogLoading(false)
      setIsCatalogLoadingMore(false)
    }
  }

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setDebouncedCatalogSearch(catalogSearch.trim())
    }, 300)

    return () => window.clearTimeout(timeoutId)
  }, [catalogSearch])

  useEffect(() => {
    if (!recommendationSuccessToken) return undefined

    const timeoutId = window.setTimeout(() => {
      setRecommendationSuccessToken(0)
      setRecommendationSuccessAlgorithm(null)
    }, 1600)

    return () => window.clearTimeout(timeoutId)
  }, [recommendationSuccessToken])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadCatalogPage({
      page: 1,
      append: false,
      search: debouncedCatalogSearch,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedCatalogSearch])

  function handleRetryLoadMovies() {
    loadCatalogPage({
      page: 1,
      append: false,
      search: debouncedCatalogSearch,
    })
  }

  function handleLoadMoreMovies() {
    if (
      isCatalogLoading ||
      isCatalogLoadingMore ||
      catalogPage >= catalogTotalPages
    ) {
      return
    }

    loadCatalogPage({
      page: catalogPage + 1,
      append: true,
      search: debouncedCatalogSearch,
    })
  }

  function handleRate(movie, rating) {
    const movieId = canonicalMovieId(movie)
    if (!movieId) return
    setRecommendationNotice('')
    setRatings((currentRatings) => {
      const nextRatings = { ...currentRatings }

      if (rating === null) {
        delete nextRatings[movieId]
      } else {
        nextRatings[movieId] = rating
      }

      return nextRatings
    })
    setRatedMovieSnapshots((currentSnapshots) => {
      const nextSnapshots = { ...currentSnapshots }
      if (rating === null) delete nextSnapshots[movieId]
      else nextSnapshots[movieId] = mergeMovieSnapshot(nextSnapshots[movieId], movie)
      return nextSnapshots
    })
  }

  function handleSelectStrategy(strategy) {
    setSelectedStrategy(strategy)
    setRecommendationError(null)
    setRecommendationNotice('')
    setRecommendationSuccessToken(0)
    setRecommendationSuccessAlgorithm(null)
  }

  function handleNextStep() {
    setActiveStep((currentStep) => Math.min(currentStep + 1, STEPS.length))
  }

  function handlePreviousStep() {
    setActiveStep((currentStep) => Math.max(currentStep - 1, 1))
  }

  function handleNavigateToRating() {
    setActiveStep(1)
  }

  async function handleGenerateRecommendations() {
    if (!hasMinimumRecommendationRatings(ratedMoviesCount)) {
      setRecommendationError(null)
      setRecommendationNotice(getRecommendationRatingGuidance(ratedMoviesCount))
      return
    }

    try {
      setIsLoadingRecommendations(true)
      setRecommendationError(null)
      setRecommendationNotice('')

      const response = await requestRecommendations({
        requestId: createRecommendationRequestId(),
        strategy: selectedStrategy,
        algorithm: selectedAlgorithm,
        ratings: Object.entries(ratings).map(([movieId, rating]) => ({
          movieId: Number(movieId),
          rating,
        })),
        limit: 5,
      })

      setRecommendationsByAlgorithm((current) => ({
        ...current,
        [selectedAlgorithm]: {
          response,
          ratingsFingerprint: currentRatingsFingerprint,
          generatedAt: new Date().toISOString(),
        },
      }))
      setRecommendationSuccessToken((currentToken) => currentToken + 1)
      setRecommendationSuccessAlgorithm(selectedAlgorithm)
    } catch (error) {
      if (
        error instanceof RecommendationRequestError &&
        error.code === 'insufficient_ratings'
      ) {
        setRecommendationError(null)
        setRecommendationNotice(getRecommendationRatingGuidance(ratedMoviesCount))
        return
      }

      setRecommendationError(
        error instanceof Error
          ? error
          : new Error('No se han podido generar las recomendaciones.'),
      )
    } finally {
      setIsLoadingRecommendations(false)
    }
  }

  const ratedMovies = useMemo(
    () =>
      Object.entries(ratings)
        .map(([movieId, rating]) => {
          const movie = movieIndex[Number(movieId)] || ratedMovieSnapshots[Number(movieId)]
          return movie ? { ...movie, rating } : null
        })
        .filter(Boolean),
    [movieIndex, ratedMovieSnapshots, ratings],
  )

  const cachedRecommendation = recommendationsByAlgorithm[selectedAlgorithm]
  const visibleRecommendations = useMemo(() => {
    if (!cachedRecommendation?.response) return null

    const filteredRecommendations = cachedRecommendation.response.recommendations.filter(
      (item) => !ratings[canonicalMovieId(item.movie)],
    )
    const sortedRecommendations = [...filteredRecommendations].sort((left, right) => {
      const leftScore = Number(left.score)
      const rightScore = Number(right.score)
      const leftHasValidScore = Number.isFinite(leftScore)
      const rightHasValidScore = Number.isFinite(rightScore)

      if (leftHasValidScore && rightHasValidScore) {
        return rightScore - leftScore
      }

      if (leftHasValidScore) return -1
      if (rightHasValidScore) return 1
      return 0
    })

    return {
      ...cachedRecommendation.response,
      recommendations: sortedRecommendations,
    }
  }, [cachedRecommendation, ratings])
  const recommendationsAreStale = Boolean(
    cachedRecommendation && cachedRecommendation.ratingsFingerprint !== currentRatingsFingerprint,
  )

  function handleClearProfile() {
    setIsResetDialogOpen(true)
  }

  function handleConfirmClearProfile() {
    const session = createDefaultSession()
    skipNextPersistRef.current = true
    clearSession()
    setRatings(session.ratings)
    setRatedMovieSnapshots(session.ratedMovieSnapshots)
    setSelectedStrategy(session.selectedStrategy)
    setSelectedCollaborativeAlgorithm(session.selectedCollaborativeAlgorithm)
    setRecommendationsByAlgorithm(session.recommendationsByAlgorithm)
    setRecommendationError(null)
    setRecommendationNotice('')
    setRecommendationSuccessToken(0)
    setRecommendationSuccessAlgorithm(null)
    setIsResetDialogOpen(false)
    setActiveStep(1)
  }

  const ratedMoviesCount = ratedMovies.length
  const recommendationGuidance = hasMinimumRecommendationRatings(ratedMoviesCount)
    ? recommendationNotice
    : getRecommendationRatingGuidance(ratedMoviesCount)
  const hasMoreCatalogPages = catalogPage < catalogTotalPages
  const canGoBack = activeStep > 1
  const canGoNext = activeStep < STEPS.length
  const nextButtonLabel = activeStep === 2 ? 'Recomendar' : 'Continuar'
  const stepErrorMessage = activeStep === 1 && movies.length === 0
    ? catalogError
    : activeStep === 3
      ? recommendationError?.message || ''
      : ''

  const sectionControls = activeStep === 1 ? (
    <RateMoviesControls
      catalogSearch={catalogSearch}
      ratedMoviesCount={ratedMoviesCount}
      onSearchChange={setCatalogSearch}
    />
  ) : activeStep === 2 ? (
    <RatedMoviesControls
      ratedMoviesCount={ratedMoviesCount}
      onClearProfile={handleClearProfile}
      canClearProfile={Boolean(ratedMovies.length || Object.keys(recommendationsByAlgorithm).length)}
    />
  ) : (
    <RecommendationControls
      selectedStrategy={selectedStrategy}
      onSelectStrategy={handleSelectStrategy}
      onGenerateRecommendations={handleGenerateRecommendations}
      isLoadingRecommendations={isLoadingRecommendations}
      ratedMoviesCount={ratedMoviesCount}
      hasCachedRecommendations={Boolean(cachedRecommendation?.response)}
      successFeedbackToken={recommendationSuccessAlgorithm === selectedAlgorithm
        ? recommendationSuccessToken
        : 0}
    />
  )

  return (
    <>
      <AppLayout
        activeStep={activeStep}
        steps={STEPS}
        onStepSelect={setActiveStep}
        sectionControls={sectionControls}
      >
        <StepShell errorMessage={stepErrorMessage}>
          {activeStep === 1 ? (
            <RateMoviesStep
              movies={movies}
              ratings={ratings}
              isCatalogLoading={isCatalogLoading}
              isCatalogLoadingMore={isCatalogLoadingMore}
              catalogHasLoaded={catalogPage > 0 || movies.length > 0}
              hasMoreCatalogPages={hasMoreCatalogPages}
              catalogError={catalogError}
              onRate={handleRate}
              onLoadMore={handleLoadMoreMovies}
              onRetryLoadMovies={handleRetryLoadMovies}
            />
          ) : null}

          {activeStep === 2 ? (
            <RatedMoviesStep
              ratedMovies={ratedMovies}
              ratings={ratings}
              onRate={handleRate}
              onNavigateToRating={handleNavigateToRating}
            />
          ) : null}

          {activeStep === 3 ? (
            <RecommendationsStep
              selectedStrategy={selectedStrategy}
              onGenerateRecommendations={handleGenerateRecommendations}
              recommendations={visibleRecommendations}
              isLoadingRecommendations={isLoadingRecommendations}
              ratedMoviesCount={ratedMoviesCount}
              ratings={ratings}
              onRate={handleRate}
              isStale={recommendationsAreStale}
              guidanceMessage={recommendationGuidance}
              onNavigateToRating={handleNavigateToRating}
            />
          ) : null}
        </StepShell>

        <StepNavigation
          canGoBack={canGoBack}
          canGoNext={canGoNext}
          nextButtonLabel={nextButtonLabel}
          onBack={handlePreviousStep}
          onNext={handleNextStep}
        />
      </AppLayout>

      <ProfileResetDialog
        open={isResetDialogOpen}
        onCancel={() => setIsResetDialogOpen(false)}
        onConfirm={handleConfirmClearProfile}
      />
    </>
  )
}

export default App
