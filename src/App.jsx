import { useEffect, useMemo, useState } from "react";

const TMDB_API_KEY = import.meta.env.VITE_TMDB_API_KEY;
const TMDB_BASE = "https://api.themoviedb.org/3";
const IMG_BASE = "https://image.tmdb.org/t/p/w500";

async function api(path, params = {}) {
  const url = new URL(`${TMDB_BASE}${path}`);
  Object.entries(params).forEach(
    ([k, v]) => v != null && v !== "" && url.searchParams.set(k, v)
  );
  url.searchParams.set("api_key", TMDB_API_KEY);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`API ${res.status}: ${await res.text()}`);
  return res.json();
}

/* ---------- UI yardımcıları ---------- */
const Star = ({ className = "w-4 h-4" }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.62L12 2 9.19 8.62 2 9.24l5.46 4.73L5.82 21z" />
  </svg>
);

function scoreColor(v) {
  if (v >= 7.5) return "bg-emerald-500/90 text-emerald-50";
  if (v >= 6.5) return "bg-lime-500/90 text-lime-50";
  if (v >= 5.5) return "bg-amber-500/90 text-amber-50";
  return "bg-rose-500/90 text-rose-50";
}

function SkeletonCard() {
  return (
    <div className="rounded-2xl border border-white/5 bg-base-800/60 p-2 shadow-sm">
      <div className="aspect-[2/3] w-full animate-pulse rounded-xl bg-base-700" />
      <div className="mt-3 h-4 w-3/4 animate-pulse rounded bg-base-700" />
      <div className="mt-2 h-3 w-1/3 animate-pulse rounded bg-base-700" />
    </div>
  );
}

function MovieCard({ movie, onOpen, genreMap }) {
  const year = movie.release_date?.slice(0, 4) ?? "—";
  const score = Number(movie.vote_average || 0).toFixed(1);
  const genres = (movie.genre_ids || [])
    .map((id) => genreMap.get(id))
    .filter(Boolean)
    .slice(0, 2);

  return (
    <button
      onClick={() => onOpen(movie)}
      className="group relative overflow-hidden rounded-2xl border border-white/5 bg-base-800/60 p-2 text-left shadow-sm transition hover:shadow-card"
    >
      <div className="relative w-full overflow-hidden rounded-xl">
        {movie.poster_path ? (
          <img
            src={`${IMG_BASE}${movie.poster_path}`}
            alt={movie.title}
            className="aspect-[2/3] w-full transform rounded-xl object-cover transition duration-300 group-hover:scale-[1.04]"
            loading="lazy"
          />
        ) : (
          <div className="aspect-[2/3] w-full rounded-xl bg-base-700 grid place-items-center text-slate-400">
            Poster Yok
          </div>
        )}

        {/* üst gradient */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-base-900/80 via-base-900/0 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

        {/* puan rozeti */}
        <div
          className={`absolute left-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold shadow ${scoreColor(
            Number(score)
          )}`}
        >
          <Star className="w-3.5 h-3.5" />
          {score}
        </div>
      </div>

      {/* metin */}
      <div className="mt-3 space-y-1">
        <h3 className="line-clamp-1 text-sm font-semibold text-slate-100">
          {movie.title}
        </h3>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span>{year}</span>
          {genres.length > 0 && <span className="opacity-40">•</span>}
          <div className="flex gap-1">
            {genres.map((g) => (
              <span
                key={g}
                className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-slate-300"
              >
                {g}
              </span>
            ))}
          </div>
        </div>

        {/* hover’da kısa özet */}
        <p className="line-clamp-2 text-[13px] text-slate-300/80 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
          {movie.overview || "Özet bulunamadı."}
        </p>
      </div>
    </button>
  );
}

/* -------------- App -------------- */
export default function App() {
  const [genres, setGenres] = useState([]);
  const [genreMap, setGenreMap] = useState(new Map());
  const [movies, setMovies] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [query, setQuery] = useState("");
  const [selectedGenre, setSelectedGenre] = useState(0);
  const [sortBy, setSortBy] = useState("popularity.desc");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [videos, setVideos] = useState([]);

  useEffect(() => {
    (async () => {
      const data = await api("/genre/movie/list", { language: "tr-TR" });
      setGenres([{ id: 0, name: "Tümü" }, ...data.genres]);
      setGenreMap(new Map(data.genres.map((g) => [g.id, g.name])));
    })();
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      setError("");
      try {
        let data;
        if (query.trim()) {
          data = await api("/search/movie", {
            language: "tr-TR",
            query,
            page,
            region: "TR",
          });
        } else {
          data = await api("/discover/movie", {
            language: "tr-TR",
            sort_by: sortBy,
            with_original_language: "tr",
            region: "TR",
            with_genres: selectedGenre || undefined,
            page,
            "vote_count.gte": 2,
          });
        }
        setMovies(data.results || []);
        setTotalPages(Math.min(data.total_pages || 1, 500));
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [query, selectedGenre, sortBy, page]);

  useEffect(() => {
    if (!selected) return;
    (async () => {
      try {
        const v = await api(`/movie/${selected.id}/videos`, {
          language: "tr-TR",
        });
        setVideos(v.results || []);
      } catch {
        setVideos([]);
      }
    })();
  }, [selected]);

  const currentGenreName = useMemo(
    () => genres.find((g) => g.id === selectedGenre)?.name || "Tümü",
    [genres, selectedGenre]
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      {/* TOP BAR */}
      <header className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold tracking-tight">🎬 Türk Filmleri</h1>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
          }}
          className="flex w-full items-center gap-2 sm:w-auto"
        >
          <input
            className="w-full rounded-xl border border-white/10 bg-base-800/70 px-4 py-2 outline-none placeholder:text-slate-400 focus:border-primary sm:w-80"
            placeholder="Film ara (örn: Kış Uykusu)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setPage(1);
              }}
              className="rounded-xl border border-white/10 bg-base-700 px-3 py-2 text-slate-300 hover:bg-base-600"
            >
              Temizle
            </button>
          )}
          <button
            type="submit"
            className="rounded-xl bg-primary px-4 py-2 font-semibold text-slate-900 hover:opacity-90"
          >
            Ara
          </button>
        </form>
      </header>

      {/* FILTERS */}
      <section className="mb-4 flex flex-col-reverse items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex w-full snap-x gap-2 overflow-x-auto pb-1">
          {genres.map((g) => (
            <button
              key={g.id}
              onClick={() => {
                setSelectedGenre(g.id);
                setPage(1);
              }}
              className={`snap-start rounded-full border px-3 py-1.5 text-sm transition ${
                selectedGenre === g.id
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-white/10 bg-base-800 text-slate-300 hover:border-white/20"
              }`}
            >
              {g.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label className="text-sm text-slate-400">Sırala</label>
          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-white/10 bg-base-800/70 px-3 py-2 text-sm outline-none focus:border-primary"
          >
            <option value="popularity.desc">Popüler ↓</option>
            <option value="popularity.asc">Popüler ↑</option>
            <option value="primary_release_date.desc">Yeni ↓</option>
            <option value="primary_release_date.asc">Eski ↑</option>
            <option value="vote_average.desc">Puan ↓</option>
            <option value="vote_average.asc">Puan ↑</option>
          </select>
        </div>
      </section>

      <h2 className="mb-3 text-sm font-medium text-slate-400">
        {query ? `Arama: “${query}”` : `Kategori: ${currentGenreName}`} • Sayfa{" "}
        {page}/{totalPages}
      </h2>

      {/* GRID */}
      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-rose-200">
          Hata: {error}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {movies.map((m) => (
            <MovieCard
              key={m.id}
              movie={m}
              onOpen={setSelected}
              genreMap={genreMap}
            />
          ))}
        </div>
      )}

      {/* PAGER */}
      <div className="mt-5 flex justify-center gap-2">
        <button
          disabled={page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          className="rounded-xl border border-white/10 bg-base-800 px-4 py-2 text-slate-200 disabled:opacity-40"
        >
          ← Önceki
        </button>
        <button
          disabled={page >= totalPages}
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          className="rounded-xl border border-white/10 bg-base-800 px-4 py-2 text-slate-200 disabled:opacity-40"
        >
          Sonraki →
        </button>
      </div>

      {/* MODAL */}
      {selected && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-5xl overflow-hidden rounded-2xl border border-white/10 bg-base-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 p-4">
              <h3 className="text-lg font-semibold">{selected.title}</h3>
              <button
                onClick={() => setSelected(null)}
                className="rounded-lg bg-white/5 px-3 py-1.5 hover:bg-white/10"
              >
                Kapat
              </button>
            </div>

            <div className="grid gap-4 p-4 md:grid-cols-[280px,1fr]">
              {selected.poster_path ? (
                <img
                  className="w-full rounded-xl"
                  src={`${IMG_BASE}${selected.poster_path}`}
                  alt={selected.title}
                />
              ) : (
                <div className="aspect-[2/3] w-full rounded-xl bg-base-700 grid place-items-center text-slate-400">
                  Poster Yok
                </div>
              )}

              <div className="space-y-3">
                <p className="text-slate-300">
                  {selected.overview || "Özet yok."}
                </p>
                <div className="flex flex-wrap gap-2">
                  {(selected.genre_ids || [])
                    .map((id) => genreMap.get(id))
                    .filter(Boolean)
                    .map((name) => (
                      <span
                        key={name}
                        className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-200"
                      >
                        {name}
                      </span>
                    ))}
                </div>

                <div>
                  <h4 className="mb-2 font-semibold">Fragmanlar</h4>
                  {videos.filter((v) => v.site === "YouTube").length === 0 && (
                    <p className="text-sm text-slate-400">
                      Fragman bulunamadı.
                    </p>
                  )}
                  <div className="flex flex-col gap-2">
                    {videos
                      .filter((v) => v.site === "YouTube")
                      .slice(0, 3)
                      .map((v) => (
                        <a
                          key={v.id}
                          href={`https://www.youtube.com/watch?v=${v.key}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 hover:bg-white/10"
                        >
                          <span className="inline-block h-2 w-2 rounded-full bg-red-500" />
                          {v.name}
                        </a>
                      ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <footer className="mt-6 text-center text-xs text-slate-400">
        Veri kaynağı: TMDb
      </footer>
    </div>
  );
}
