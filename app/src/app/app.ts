import { Component, signal, effect, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { OmdbService } from '../services/omdb.service';

interface Movie {
  imdbID: string;
  Title: string;
  Genre: string;
  Poster: string;
  Year: string;
  Plot: string;
}

@Component({
  selector: 'app-root',
  imports: [CommonModule, FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected movies = signal<Movie[]>([]);
  protected searchQuery = signal('');
  protected selectedGenres = signal<string[]>([]);
  protected isLoading = signal(false);
  protected error = signal('');
  protected currentSearchType = signal<'popular' | 'title' | 'genre'>('popular');

  protected allGenres = computed(() => {
    const genreSet = new Set<string>();
    this.movies().forEach(movie => {
      movie.Genre.split(', ').forEach(g => genreSet.add(g.trim()));
    });
    return Array.from(genreSet).sort();
  });

  protected filteredMovies = computed(() => {
    const selected = this.selectedGenres();
    if (selected.length === 0) return this.movies();
    
    return this.movies().filter(movie =>
      selected.some(genre =>
        movie.Genre.split(', ').map(g => g.trim()).includes(genre)
      )
    );
  });

  constructor() {
    this.loadPopularMovies();
  }

  protected async loadPopularMovies() {
    this.isLoading.set(true);
    this.error.set('');
    try {
      const movies = await OmdbService.getPopular();
      this.movies.set(movies);
    } catch (err) {
      this.error.set('Errore nel caricamento dei film');
      console.error(err);
    } finally {
      this.isLoading.set(false);
    }
  }

  protected async searchMovies() {
    if (!this.searchQuery().trim()) return;
    
    this.isLoading.set(true);
    this.error.set('');
    try {
      const data = await OmdbService.searchByTitle(this.searchQuery());
      const movieIds = (data.Search || []).slice(0, 10).map((m: any) => m.imdbID);
      const details = await Promise.all(
        movieIds.map((id: string) => OmdbService.getById(id).catch(() => null))
      );
      this.movies.set(details.filter(Boolean) as Movie[]);
      this.selectedGenres.set([]);
    } catch (err) {
      this.error.set('Nessun film trovato');
      console.error(err);
    } finally {
      this.isLoading.set(false);
    }
  }

  protected toggleGenre(genre: string) {
    const current = this.selectedGenres();
    if (current.includes(genre)) {
      // Se deseleziono il genere
      this.selectedGenres.set(current.filter(g => g !== genre));
    } else {
      // Se seleziono un genere, carico i film di quel genere
      this.selectedGenres.set([genre]);
      this.loadMoviesByGenre(genre);
    }
  }

  protected async loadMoviesByGenre(genre: string) {
    this.isLoading.set(true);
    this.error.set('');
    try {
      const movies = await OmdbService.searchByGenre(genre);
      if (movies.length === 0) {
        this.error.set(`Nessun film trovato per il genere "${genre}"`);
      }
      this.movies.set(movies);
      this.currentSearchType.set('genre');
    } catch (err) {
      this.error.set(`Errore nel caricamento dei film del genere "${genre}"`);
      console.error(err);
    } finally {
      this.isLoading.set(false);
    }
  }

  protected clearFilters() {
    this.selectedGenres.set([]);
    this.loadPopularMovies();
  }
}
