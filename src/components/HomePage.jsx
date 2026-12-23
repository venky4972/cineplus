import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  Crown,
  Star,
  MapPin,
  Sparkles,
  ArrowRight,
  Armchair,
  AlertCircle,
  Play,
  X,
  Clock,
  Film,
  Users,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { formatShowTime, formatShowDateLabel, formatMinutesLabel, formatInr } from "../lib/api.js";
import PriorityTimeline from "./PriorityTimeline.jsx";

export default function HomePage({ catalog, user, navigate, nowMs }) {
  const [selectedLang, setSelectedLang] = useState("All");
  const [selectedCity, setSelectedCity] = useState("All");
  const [onlyPriority, setOnlyPriority] = useState(false);
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const [detailMovie, setDetailMovie] = useState(null);
  const stripRef = useRef(null);

  const { movies = [], theaters = [], shows = [], primeAlerts = [] } = catalog || {};

  // Auto-scroll hero spotlight carousel every 4.5s (pauses on hover)
  useEffect(() => {
    if (carouselPaused || movies.length <= 1) return;
    const id = setInterval(() => {
      setSpotlightIndex((prev) => (prev + 1) % movies.length);
    }, 4500);
    return () => clearInterval(id);
  }, [carouselPaused, movies.length]);

  const goPrevSlide = () => {
    if (movies.length === 0) return;
    setSpotlightIndex((prev) => (prev - 1 + movies.length) % movies.length);
  };
  const goNextSlide = () => {
    if (movies.length === 0) return;
    setSpotlightIndex((prev) => (prev + 1) % movies.length);
  };

  const scrollStrip = (dir) => {
    if (!stripRef.current) return;
    stripRef.current.scrollBy({ left: dir * 320, behavior: "smooth" });
  };

  const languages = useMemo(() => ["All", ...new Set(movies.map((m) => m.language))], [movies]);
  const cities = useMemo(
    () => ["All", ...new Set(theaters.map((t) => t.city).filter(Boolean))],
    [theaters]
  );

  const activePriorityShows = useMemo(
    () =>
      shows.filter(
        (s) =>
          (s.availability?.prioritySeatCount || 0) > 0 &&
          new Date(s.startTime).getTime() > nowMs
      ),
    [shows, nowMs]
  );

  const filteredMovies = useMemo(() => {
    return movies.filter((m) => {
      if (selectedLang !== "All" && m.language !== selectedLang) return false;
      const mShows = shows.filter((s) => s.movieId === m.id);
      if (selectedCity !== "All" && !mShows.some((s) => s.theaterCity === selectedCity)) {
        return false;
      }
      if (onlyPriority && !mShows.some((s) => (s.availability?.prioritySeatCount || 0) > 0)) {
        return false;
      }
      return true;
    });
  }, [movies, shows, selectedLang, selectedCity, onlyPriority]);

  const featuredMovie = movies[spotlightIndex % Math.max(1, movies.length)] || movies[0];
  const featuredShow = shows.find((s) => s.movieId === featuredMovie?.id) || shows[0];

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  }, []);

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 pb-24 pt-6 sm:px-6 lg:px-8">
      {/* Live Last-Minute Seat Alert Bar */}
      {activePriorityShows.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-amber-500/35 bg-gradient-to-r from-amber-500/12 via-[#131926] to-rose-500/10 px-4 py-3.5 shadow-lg shadow-black/25">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              <span className="relative flex h-3 w-3 shrink-0">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-amber-400" />
              </span>
              <p className="text-xs leading-snug text-slate-200 sm:text-sm">
                <strong className="text-amber-300">Last-minute seats just opened!</strong>{" "}
                <span className="text-slate-300">
                  {primeAlerts[0]?.movieTitle || activePriorityShows[0]?.movieTitle} — Prime gets first pick (₹0 fee) until 15m before show.
                </span>
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              {activePriorityShows.slice(0, 2).map((s) => (
                <button
                  key={s.id}
                  onClick={() => navigate(`/shows/${s.id}`)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 transition hover:scale-[1.02] hover:bg-amber-300"
                >
                  <Crown className="h-3.5 w-3.5" />
                  {s.movieTitle} ({s.availability.prioritySeatCount})
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Editorial Hero Carousel */}
      {featuredMovie && (
        <section
          onMouseEnter={() => setCarouselPaused(true)}
          onMouseLeave={() => setCarouselPaused(false)}
          className="relative overflow-hidden rounded-[28px] border border-slate-800/80 bg-[#101624] shadow-2xl shadow-black/50"
        >
          <div
            className="absolute inset-0 scale-110 bg-cover bg-center opacity-30 blur-2xl transition-all duration-700"
            style={{ backgroundImage: `url(${featuredMovie.posterPath})` }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B0F19] via-[#0B0F19]/88 to-[#0B0F19]/35" />

          {/* Smooth Left / Right Arrows */}
          {movies.length > 1 && (
            <>
              <button
                type="button"
                onClick={goPrevSlide}
                aria-label="Previous movie"
                className="absolute left-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/55 text-white backdrop-blur transition hover:scale-105 hover:bg-rose-600"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={goNextSlide}
                aria-label="Next movie"
                className="absolute right-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/55 text-white backdrop-blur transition hover:scale-105 hover:bg-rose-600"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}

          <div className="relative grid gap-8 px-12 py-8 sm:px-16 sm:py-10 lg:grid-cols-12 lg:items-center">
            <div className="space-y-5 lg:col-span-8">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="text-slate-300">
                  {greeting}
                  {user ? `, ${user.name.split(" ")[0]}` : ""} — ready for a movie?
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 font-semibold text-amber-300 ring-1 ring-amber-400/30">
                  <Star className="h-3 w-3 fill-amber-300" /> {featuredMovie.imdb}
                </span>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-medium text-slate-200 backdrop-blur">
                  {featuredMovie.format}
                </span>
              </div>

              <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
                  {featuredMovie.title}
                </h1>
                <p className="mt-2 text-sm italic text-amber-200/80 sm:text-base">
                  “{featuredMovie.tagline || "Best experienced on the big screen."}”
                </p>
              </div>

              <p className="max-w-xl text-sm leading-relaxed text-slate-300">
                {featuredMovie.synopsis}
              </p>

              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                <span>{featuredMovie.genre}</span>
                <span>·</span>
                <span>{featuredMovie.language}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" /> {featuredMovie.durationMin} mins
                </span>
                <span className="rounded border border-slate-700 px-1.5 py-0.5 text-slate-200">
                  {featuredMovie.rating}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {featuredShow && (
                  <button
                    onClick={() => navigate(`/shows/${featuredShow.id}`)}
                    className="inline-flex items-center gap-2 rounded-full bg-rose-600 px-6 py-3 text-sm font-bold text-white shadow-xl shadow-rose-900/50 transition hover:-translate-y-0.5 hover:bg-rose-500"
                  >
                    Book Seats <ArrowRight className="h-4 w-4" />
                  </button>
                )}
                <button
                  onClick={() => setDetailMovie(featuredMovie)}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-white/5 px-5 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/10"
                >
                  <Play className="h-3.5 w-3.5 fill-white" /> Movie Info
                </button>
                <button
                  onClick={() => navigate("/prime")}
                  className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-5 py-3 text-sm font-semibold text-amber-300 transition hover:bg-amber-500/20"
                >
                  <Crown className="h-4 w-4" />
                  {user?.isPrime ? "Your Prime Pass" : "Prime · ₹200/mo"}
                </button>
              </div>

              {/* Movie Switcher Dots */}
              <div className="flex flex-wrap items-center gap-1.5 pt-2">
                {movies.map((m, idx) => (
                  <button
                    key={m.id}
                    onClick={() => setSpotlightIndex(idx)}
                    title={m.title}
                    className={`h-1.5 rounded-full transition-all ${
                      m.id === featuredMovie.id ? "w-7 bg-rose-500" : "w-2 bg-slate-600 hover:bg-slate-400"
                    }`}
                  />
                ))}
                <span className="ml-2 text-[11px] font-medium text-slate-400">
                  {(spotlightIndex % Math.max(1, movies.length)) + 1} / {movies.length} · Auto-scrolling
                </span>
              </div>
            </div>

            <div className="hidden lg:col-span-4 lg:flex lg:justify-end">
              <button
                onClick={() => setDetailMovie(featuredMovie)}
                className="group relative overflow-hidden rounded-3xl shadow-2xl shadow-black/70 ring-1 ring-white/15 transition duration-300 hover:-translate-y-1 hover:ring-rose-500/50"
              >
                <img
                  src={featuredMovie.posterPath}
                  alt={featuredMovie.title}
                  className="h-[360px] w-60 object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/60 to-transparent p-4 text-left">
                  <span className="text-[11px] font-semibold text-amber-300">Tap for cast &amp; details</span>
                </div>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* BookMyShow-Style Horizontal Poster Strip */}
      {movies.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold tracking-tight text-white">Trending Releases</h2>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => scrollStrip(-1)}
                aria-label="Scroll left"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-700 bg-[#131926] text-slate-200 transition hover:border-rose-500 hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollStrip(1)}
                aria-label="Scroll right"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-700 bg-[#131926] text-slate-200 transition hover:border-rose-500 hover:text-white"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div
            ref={stripRef}
            className="flex gap-4 overflow-x-auto scroll-smooth pb-3"
          >
            {movies.map((mv, idx) => (
              <button
                key={mv.id}
                type="button"
                onClick={() => {
                  setSpotlightIndex(idx);
                  setDetailMovie(mv);
                }}
                className="group w-36 shrink-0 text-left sm:w-40"
              >
                <div className="relative overflow-hidden rounded-2xl ring-1 ring-slate-800 transition duration-300 group-hover:-translate-y-1 group-hover:ring-rose-500/60">
                  <img
                    src={mv.posterPath}
                    alt={mv.title}
                    className="h-52 w-full object-cover transition duration-500 group-hover:scale-105 sm:h-56"
                  />
                  <div className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-bold text-amber-300 backdrop-blur">
                    <Star className="h-2.5 w-2.5 fill-amber-300" /> {mv.imdb}
                  </div>
                </div>
                <p className="mt-2 truncate text-xs font-bold text-white group-hover:text-rose-400">
                  {mv.title}
                </p>
                <p className="truncate text-[10px] text-slate-400">
                  {mv.language} · {mv.format}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Now Showing Movies & Interactive Filters */}
      <section className="space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-white">Now Playing Near You</h2>
            <p className="mt-1 text-xs text-slate-400">
              Choose a venue, pick your showtime, and lock your favorite seats live.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Place / City filter */}
            {cities.length > 1 && (
              <div className="flex items-center gap-1 rounded-full border border-slate-800 bg-[#111827] p-1">
                <MapPin className="ml-2 h-3.5 w-3.5 text-rose-400" />
                {cities.map((city) => (
                  <button
                    key={city}
                    onClick={() => setSelectedCity(city)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      selectedCity === city
                        ? "bg-white text-slate-950"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    {city}
                  </button>
                ))}
              </div>
            )}

            {/* Priority Toggle */}
            <button
              onClick={() => setOnlyPriority((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                onlyPriority
                  ? "border-amber-400 bg-amber-400 text-slate-950"
                  : "border-slate-800 bg-[#111827] text-amber-300 hover:border-amber-500/40"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" /> Cancelled Deals
            </button>

            {/* Language Pills */}
            <div className="flex flex-wrap gap-1.5">
              {languages.map((lang) => (
                <button
                  key={lang}
                  onClick={() => setSelectedLang(lang)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    selectedLang === lang
                      ? "bg-rose-600 text-white"
                      : "border border-slate-800 bg-[#111827] text-slate-300 hover:border-slate-600"
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {filteredMovies.map((movie) => {
            const movieShows = shows
              .filter(
                (s) =>
                  s.movieId === movie.id &&
                  (selectedCity === "All" || s.theaterCity === selectedCity) &&
                  (!onlyPriority || (s.availability?.prioritySeatCount || 0) > 0)
              )
              .sort((a, b) => new Date(a.startTime) - new Date(b.startTime));

            return (
              <article
                key={movie.id}
                className="group overflow-hidden rounded-[26px] border border-slate-800/90 bg-[#131926] transition duration-300 hover:-translate-y-0.5 hover:border-slate-700 hover:shadow-xl hover:shadow-black/40"
              >
                <div className="flex flex-col sm:flex-row">
                  {/* Clickable Poster */}
                  <button
                    type="button"
                    onClick={() => setDetailMovie(movie)}
                    className="relative h-64 w-full shrink-0 overflow-hidden text-left sm:h-auto sm:w-48"
                  >
                    <img
                      src={movie.posterPath}
                      alt={movie.title}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                    <div className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-0.5 text-[11px] font-bold text-amber-300 backdrop-blur">
                      <Star className="h-3 w-3 fill-amber-300" /> {movie.imdb}
                    </div>
                    <div className="absolute bottom-3 left-3 rounded-md bg-rose-600/95 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                      {movie.format}
                    </div>
                  </button>

                  {/* Details & Showtimes */}
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <button
                            type="button"
                            onClick={() => setDetailMovie(movie)}
                            className="text-left text-lg font-bold text-white transition hover:text-rose-400"
                          >
                            {movie.title}
                          </button>
                          <p className="text-xs text-slate-400">
                            {movie.genre} · {movie.language} · {movie.durationMin}m
                          </p>
                        </div>
                        <span className="rounded-md border border-slate-700 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                          {movie.rating}
                        </span>
                      </div>
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-300/90">
                        {movie.synopsis}
                      </p>
                    </div>

                    <div className="mt-4 space-y-2">
                      {movieShows.map((show) => {
                        const avail = show.availability;
                        const win = show.cancellationPolicy?.window;
                        const hasPriority = (avail?.prioritySeatCount || 0) > 0;
                        return (
                          <button
                            key={show.id}
                            onClick={() => navigate(`/shows/${show.id}`)}
                            className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left transition ${
                              hasPriority
                                ? "border-amber-500/45 bg-amber-500/10 hover:bg-amber-500/15"
                                : "border-slate-800 bg-[#0B0F19]/90 hover:border-rose-500/60"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-sm font-bold text-white">
                                  {formatShowDateLabel(show.startTime)} · {formatShowTime(show.startTime)}
                                </span>
                                <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                                  {formatMinutesLabel(show.startTime, nowMs)}
                                </span>
                                {win === "PRIORITY_30_60" && (
                                  <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                                    Prime 1st
                                  </span>
                                )}
                                {win === "LAST_30" && (
                                  <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                                    Prime 1st
                                  </span>
                                )}
                                {win === "LAST_15" && (
                                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                                    Open to all
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
                                <MapPin className="h-3 w-3 shrink-0 text-slate-500" />
                                <span className="truncate">
                                  {show.theaterName}
                                  {show.theaterArea || show.theaterCity
                                    ? ` · ${[show.theaterArea, show.theaterCity].filter(Boolean).join(", ")}`
                                    : ""}
                                </span>
                              </p>
                            </div>

                            <div className="shrink-0 text-right">
                              <div className="text-xs font-bold text-white">
                                From {formatInr(show.basePrice)}
                              </div>
                              <div className="mt-0.5 flex items-center justify-end gap-1 text-[10px]">
                                <Armchair className="h-3 w-3 text-emerald-400" />
                                <span className="font-semibold text-emerald-400">
                                  {avail?.availableCount ?? 0} left
                                </span>
                              </div>
                              {hasPriority && (
                                <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-amber-300">
                                  <Crown className="h-2.5 w-2.5" /> {avail.prioritySeatCount} freed
                                </div>
                              )}
                            </div>
                          </button>
                        );
                      })}
                      {movieShows.length === 0 && (
                        <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-[#0B0F19] p-3 text-xs text-slate-400">
                          <AlertCircle className="h-4 w-4" /> No matching shows for this filter.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {filteredMovies.length === 0 && (
          <div className="rounded-3xl border border-slate-800 bg-[#131926] p-10 text-center">
            <Film className="mx-auto h-8 w-8 text-slate-600" />
            <p className="mt-3 text-sm font-semibold text-slate-300">No shows match your filters right now.</p>
            <button
              onClick={() => {
                setSelectedLang("All");
                setSelectedCity("All");
                setOnlyPriority(false);
              }}
              className="mt-3 rounded-full bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
            >
              Show All Movies
            </button>
          </div>
        )}
      </section>

      {/* Interactive 30m -> 15m Priority Flow */}
      <PriorityTimeline />

      {/* Movie Detail Quick Modal */}
      {detailMovie && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setDetailMovie(null)}
        >
          <div
            className="relative w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-700/90 bg-[#131926] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setDetailMovie(null)}
              className="absolute right-4 top-4 z-10 rounded-full bg-black/50 p-1.5 text-white backdrop-blur hover:bg-black/70"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="grid sm:grid-cols-12">
              <div className="sm:col-span-5">
                <img
                  src={detailMovie.posterPath}
                  alt={detailMovie.title}
                  className="h-64 w-full object-cover sm:h-full"
                />
              </div>
              <div className="space-y-4 p-6 sm:col-span-7">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 font-bold text-amber-300">
                      <Star className="h-3 w-3 fill-amber-300" /> {detailMovie.imdb} / 10
                    </span>
                    <span className="rounded-full bg-rose-600/20 px-2 py-0.5 font-semibold text-rose-300">
                      {detailMovie.format}
                    </span>
                    <span className="rounded border border-slate-700 px-1.5 py-0.5 text-slate-300">
                      {detailMovie.rating}
                    </span>
                  </div>
                  <h3 className="mt-2 text-2xl font-extrabold text-white">{detailMovie.title}</h3>
                  <p className="text-xs text-slate-400">
                    {detailMovie.genre} · {detailMovie.language} · {detailMovie.durationMin} mins
                  </p>
                </div>

                <p className="text-xs leading-relaxed text-slate-300">{detailMovie.synopsis}</p>

                <div className="space-y-1.5 rounded-2xl border border-slate-800 bg-[#0B0F19] p-3.5 text-xs">
                  <div className="text-slate-400">
                    Director: <span className="font-semibold text-slate-200">{detailMovie.director}</span>
                  </div>
                  <div className="flex items-start gap-1.5 text-slate-400">
                    <Users className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                    <span>
                      Cast: <span className="text-slate-200">{(detailMovie.cast || []).join(", ")}</span>
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {shows
                    .filter((s) => s.movieId === detailMovie.id)
                    .sort((a, b) => new Date(a.startTime) - new Date(b.startTime))
                    .slice(0, 3)
                    .map((s) => (
                      <button
                        key={s.id}
                        onClick={() => {
                          setDetailMovie(null);
                          navigate(`/shows/${s.id}`);
                        }}
                        className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-rose-500"
                      >
                        {formatShowDateLabel(s.startTime)} · {formatShowTime(s.startTime)}
                      </button>
                    ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
