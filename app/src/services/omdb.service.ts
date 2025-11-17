import { environment } from '../envirionment';

const buildUrl = (params: Record<string, string>) => {
	const qs = Object.entries(params)
		.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
		.join('&');
	return `${environment.omdbBaseUrl}/?apikey=${environment.omdbApiKey}&${qs}`;
};

export const OmdbService = {
	async searchByTitle(title: string) {
		const url = buildUrl({ s: title, type: 'movie' });
		const res = await fetch(url);
		const data = await res.json();
		if (data.Response === 'False') throw new Error(data.Error || 'Nessun risultato');
		return data; // { Search: [...], totalResults, Response }
	},

	async getById(imdbId: string) {
		const url = buildUrl({ i: imdbId, plot: 'short' });
		const res = await fetch(url);
		const data = await res.json();
		if (data.Response === 'False') throw new Error(data.Error || 'Non trovato');
		return data;
	},

	async getPopular() {
		// Carica film da ricerche comuni
		const queries = ['movie', 'action', 'drama', 'science'];
		const allMovies: any[] = [];
		const seen = new Set<string>();

		for (const q of queries) {
			try {
				const data = await this.searchByTitle(q);
				const details = await Promise.all(
					(data.Search || []).slice(0, 3).map((s: any) => this.getById(s.imdbID).catch(() => null))
				);
				details.filter(Boolean).forEach((m: any) => {
					if (m && !seen.has(m.imdbID)) {
						allMovies.push(m);
						seen.add(m.imdbID);
					}
				});
			} catch (e) {
				console.error('Error fetching popular movies:', e);
			}
		}
		return allMovies;
	}
};
