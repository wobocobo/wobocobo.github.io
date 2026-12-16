"""Pone en data/ratings.json y data/lists.json las carátulas de TMDB.

FilmAffinity no deja enseñar sus imágenes en otras webs; TMDB sí, con su
logo y su aviso en la página (están al final de cine.html). Aquí solo se
averigua la dirección de cada carátula: las imágenes las sirve TMDB.

    python scripts/cine-posters/posters.py           las que aún no la tienen
    python scripts/cine-posters/posters.py --renovar todas otra vez (TMDB no
                                                     deja guardar sus datos
                                                     más de 6 meses)

tmdb.json recuerda qué ficha de TMDB es cada película («movie/238», o
«tv/66732/5» para una temporada suelta), así que renovar no vuelve a buscar.
Si una carátula sale mal, se corrige ahí a mano y se lanza con --renovar.

La clave gratuita de TMDB va en la variable de entorno TMDB_API_KEY, nunca
en el repositorio. Solo librería estándar.
"""

import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from difflib import SequenceMatcher
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RATINGS = ROOT / 'data/ratings.json'
LISTS = ROOT / 'data/lists.json'
KNOWN = Path(__file__).with_name('tmdb.json')
API = 'https://api.themoviedb.org/3'
IMAGES = 'https://image.tmdb.org/t/p/w342'
TV = 'Serie de TV'


def read_key():
    key = os.environ.get('TMDB_API_KEY', '')
    if not key and sys.platform == 'win32':
        # guardada en el usuario de Windows después de abrir esta terminal
        import winreg
        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, 'Environment') as env:
                key = winreg.QueryValueEx(env, 'TMDB_API_KEY')[0]
        except FileNotFoundError:
            pass
    if not key.strip():
        sys.exit('falta la variable de entorno TMDB_API_KEY')
    return key.strip()


KEY = read_key()


def api(path, **params):
    """Respuesta de TMDB, o {} si no existe. Los errores no enseñan la URL: lleva la clave."""
    query = urllib.parse.urlencode({**params, 'language': 'es-ES', 'api_key': KEY})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(f'{API}/{path}?{query}', timeout=30) as res:
                return json.loads(res.read())
        except urllib.error.HTTPError as err:
            if err.code == 404:
                return {}
            if err.code != 429 and err.code < 500:
                sys.exit(f'TMDB responde {err.code} en {path}')
        except OSError:
            pass
        time.sleep(1.5 * (attempt + 1))
    sys.exit(f'TMDB no responde en {path}')


def plain(s):
    s = ''.join(c for c in unicodedata.normalize('NFD', s or '') if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9]+', ' ', s.lower()).strip()


def alike(a, b):
    a, b = plain(a), plain(b)
    return SequenceMatcher(None, a, b).ratio() if a and b else 0


def shared(mine, theirs):
    return sum(any(alike(a, b) > 0.82 for b in theirs) for a in set(mine))


def season_of(title):
    """«Stranger Things 5» y «The Last of Us T2» son temporadas sueltas en FilmAffinity."""
    m = re.match(r'(.+?)\s+T?(\d{1,2})$', title)
    return (m[1], int(m[2])) if m else (title, None)


def original_title(poster):
    """El nombre del archivo de FilmAffinity lleva el título original."""
    m = re.search(r'filmaffinity\.com/(.+?)-\d+-', poster)
    return m[1].replace('_', ' ') if m else ''


def find(film):
    """(ficha, None) si encajan año y equipo; si no, (None, la más parecida)."""
    is_tv = TV in film['genres']
    title, season = season_of(film['title']) if is_tv else (film['title'], None)
    original = original_title(film['poster'])
    queries = [q for q in (title, season_of(original)[0] if is_tv else original) if q]
    close = []
    for kind in ('tv', 'movie') if is_tv else ('movie', 'tv'):
        results = {}
        for q in queries:
            for year in ({'year' if kind == 'movie' else 'first_air_date_year': film['year']}, {}):
                for r in api(f'search/{kind}', query=q, **year).get('results', [])[:8]:
                    results.setdefault(r['id'], r)
        ranked = []
        for r in results.values():
            names = [r.get(k) for k in ('title', 'original_title', 'name', 'original_name')]
            year = int((r.get('release_date') or r.get('first_air_date') or '0')[:4] or 0)
            gap = min(abs(year - film['year']), 9)
            score = max(alike(q, n) for q in queries for n in names if n)
            if not season:  # el año de una temporada no es el de la serie
                score -= 0.08 * gap
            # a igualdad, la más votada: hay fichas repetidas casi vacías
            ranked.append((score, r.get('vote_count', 0), gap, r['id']))
        for score, _, gap, tmdb in sorted(ranked, reverse=True)[:5]:
            full = api(f'{kind}/{tmdb}', append_to_response='credits')
            credits = full.get('credits', {})
            crew = [c['name'] for c in credits.get('crew', []) if kind == 'tv' or c.get('job') in ('Director', 'Co-Director')]
            crew += [c['name'] for c in full.get('created_by', [])]
            cast = [c['name'] for c in credits.get('cast', [])[:25]]
            ref = f'{kind}/{tmdb}' + (f'/{season}' if season and kind == 'tv' else '')
            if (shared(film['directors'], crew) or shared(film['cast'], cast) >= 2) and (gap <= 1 or kind == 'tv'):
                return ref, None
            name = full.get('title') or full.get('name')
            year = (full.get('release_date') or full.get('first_air_date') or '')[:4]
            close.append((score, f'{ref} {name} ({year})'))
    return None, max(close)[1] if close else 'nada parecido'


def poster(ref):
    """Carátula de una ficha, en español si la hay; '' si TMDB no tiene."""
    kind, tmdb, *season = ref.split('/')
    path = api(f'{kind}/{tmdb}/season/{season[0]}').get('poster_path') if season else None
    path = path or api(f'{kind}/{tmdb}').get('poster_path')
    return IMAGES + path if path else ''


def dump_lines(rows):
    """Una película por línea, como la exportación: el diff son solo las que cambian."""
    lines = (json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in rows)
    return '[\n  ' + ',\n  '.join(lines) + '\n]\n'


def save(path, text):
    path.write_text(text, encoding='utf-8', newline='\n')


def main():
    renew = '--renovar' in sys.argv[1:]
    films = json.loads(RATINGS.read_text(encoding='utf-8'))
    lists = json.loads(LISTS.read_text(encoding='utf-8'))
    known = json.loads(KNOWN.read_text(encoding='utf-8'))
    doubts = []

    with ThreadPoolExecutor(6) as pool:
        unknown = [f for f in films if f['id'] not in known['peliculas']]
        for film, (ref, close) in zip(unknown, pool.map(find, unknown)):
            if ref:
                known['peliculas'][film['id']] = ref
            else:
                doubts.append(f"{film['id']} {film['title']} ({film['year']}): {close}")

        pending = [f for f in films if f['id'] in known['peliculas'] and (renew or not f['poster'].startswith(IMAGES))]
        missing = []
        for film, url in zip(pending, pool.map(lambda f: poster(known['peliculas'][f['id']]), pending)):
            if url:
                film['poster'] = url
            else:
                missing.append(f"{film['title']} ({film['year']})")

        for item in lists:
            refs = known['listas'].get(item['id'], [])
            if refs and (renew or not all(p.startswith(IMAGES) for p in item['posters'])):
                item['posters'] = [url for url in pool.map(poster, refs) if url]

    order = {f['id']: i for i, f in enumerate(films)}
    known['peliculas'] = dict(sorted(known['peliculas'].items(), key=lambda kv: order.get(kv[0], len(order))))
    save(RATINGS, dump_lines(films))
    save(LISTS, json.dumps(lists, ensure_ascii=False, indent=2) + '\n')
    save(KNOWN, json.dumps(known, ensure_ascii=False, indent=1) + '\n')

    print(f'{len(pending) - len(missing)} carátulas puestas de {len(films)} películas')
    for title, rows in (('Sin carátula en TMDB', missing), ('Por revisar: si es la buena, añádela a tmdb.json', doubts)):
        if rows:
            print(f'{title}:', *rows, sep='\n  ')


if __name__ == '__main__':
    main()
