import { environment } from '../envirionment';

const buildUrl = (params: Record<string, string>) => {
	const qs = Object.entries(params)
		.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
		.join('&');
	return `${environment.omdbBaseUrl}/?apikey=${environment.omdbApiKey}&${qs}`;
};

export const OmdbService = {
	async searchByTitle(title: string, page?: number) {
		const params: Record<string, string> = { s: title, type: 'movie' };
		if (page && page > 1) params['page'] = String(page);
		const url = buildUrl(params);
		const res = await fetch(url);
		const data = await res.json();
		if (data.Response === 'False') throw new Error(data.Error || 'Nessun risultato');
		return data;
	},

	async getById(imdbId: string) {
		const url = buildUrl({ i: imdbId, plot: 'short' });
		const res = await fetch(url);
		const data = await res.json();
		if (data.Response === 'False') throw new Error(data.Error || 'Non trovato');
		return data;
	},

	async getPopular() {
		// Amplia le query e scorre più pagine per popolare la home con molti film
		const queries = [
			'action',
			'drama',
			'comedy',
			'thriller',
			'romance',
			'sci-fi',
			'adventure',
			'crime',
			'family',
			'animation'
		];

		const allMovies: any[] = [];
		const seen = new Set<string>();
		const maxPerQuery = 50; // limitiamo per query per non saturare le richieste
		const maxOverall = 220; // aumentato di ~100 rispetto al valore precedente

		for (const q of queries) {
			if (allMovies.length >= maxOverall) break;
			try {
				const ids: string[] = [];
				// proviamo fino a 3 pagine di risultati per query
				for (let page = 1; page <= 5; page++) {
					try {
						const data = await this.searchByTitle(q, page);
						const results = data.Search || [];
						for (const r of results) {
							if (!r || !r.imdbID) continue;
							if (!seen.has(r.imdbID) && ids.length < maxPerQuery) {
								ids.push(r.imdbID);
								seen.add(r.imdbID);
							}
						}
						if (ids.length >= maxPerQuery) break;
						// se non ci sono più risultati break
						if (!data.totalResults || Number(data.totalResults) <= page * 10) break;
					} catch (inner) {
						// ignore page errors
						break;
					}
				}

				// fetch dei dettagli (in batch per non esagerare)
				const batch = await Promise.all(ids.map(id => this.getById(id).catch(() => null)));
				batch.filter(Boolean).forEach((m: any) => {
					if (m && allMovies.length < maxOverall) {
						allMovies.push(m);
					}
				});
			} catch (e) {
				console.error('Error fetching popular movies:', e);
			}
		}

		return allMovies;
	},

	async searchByGenre(genre: string) {
		const queries = [genre, `${genre} movie`, `best ${genre}`, `${genre} films`];
		const allMovies: any[] = [];
		const seen = new Set<string>();
		const maxPerQuery = 50;

		for (const q of queries) {
			// proviamo più pagine per aumentare i risultati
			for (let page = 1; page <= 5; page++) {
				try {
					const data = await this.searchByTitle(q, page);
					const results = data.Search || [];
					const ids = results.map((s: any) => s.imdbID).filter(Boolean).slice(0, 10);
					const details = await Promise.all(ids.map((id: any) => this.getById(id).catch(() => null)));
					details.filter(Boolean).forEach((m: any) => {
						if (!m || !m.imdbID) return;
						if (seen.has(m.imdbID)) return;
						const hasGenre = m.Genre && m.Genre.split(',').map((g: string) => g.trim().toLowerCase()).includes(genre.toLowerCase());
						if (hasGenre) {
							allMovies.push(m);
							seen.add(m.imdbID);
						}
					});
					if (seen.size >= maxPerQuery) break;
					if (!data.totalResults || Number(data.totalResults) <= page * 10) break;
				} catch (e) {
					break;
				}
			}
			if (seen.size >= maxPerQuery) break;
		}

		return allMovies;
	}
};
