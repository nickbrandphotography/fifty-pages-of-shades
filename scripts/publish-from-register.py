"""Publishes Artwork Register changes to the Fifty Pages of Shades site.

Run by .github/workflows/publish-register.yml when "Publish to website" is pressed
in the admin (fiftypagesofshades.com/admin). The admin sends a snapshot of the
register's public columns; this script then:

  * replaces a work's photo when a new one was uploaded (the first photo in its
    Image URLs that is in the register's photo store; the "/artworks/..." entry
    the register was started with is the photo already on the site). The photo
    is used as-is, only resized: 1800 px for the page, 1000 px for the thumbnail;
  * updates a work's title, story, medium and default size when those columns change;
  * adds works that are in the register but not yet on the site. They need a
    title and an uploaded photo; Status "Work in Progress" or "Archived" keeps a
    work off the site. Portrait photos are skipped (the site's size ladder is for
    square and landscape works);
  * renders three room mock-ups for new works (and re-renders a work's mock-ups when
    its photo or size changed), leaving every other work's rooms alone.

Only what changed since the last publish is touched: data/register-published.json
records, per Artwork ID, a fingerprint of those columns and the photo last published.
Status and editions sold are not handled here; the site reads those live from the
register (lib/live.ts), and prices come from lib/pricing.ts.

Usage:
  python scripts/publish-from-register.py snapshot.json             publish
  python scripts/publish-from-register.py snapshot.json --baseline  record the current
      register as already published, changing nothing else
"""
from __future__ import annotations

import hashlib
import io
import json
import os
import re
import subprocess
import sys
import urllib.request

from PIL import Image, ImageOps

try:  # iPhone/Mac HEIC originals (uploaded when the browser couldn't shrink them)
    from pillow_heif import register_heif_opener
    register_heif_opener()
except ImportError:
    pass

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

CATALOG = 'data/catalog.json'
STATE = 'data/register-published.json'
IMAGE_HOST = re.compile(r'^https://[a-z0-9]+\.public\.blob\.vercel-storage\.com/')
MAIN_EDGE, THUMB_EDGE = 1800, 1000
COLLECTION = 'fifty-pages-of-shades'

# Register columns that change a work's page when edited (must match lib/publish-state.ts).
TEXT_FIELDS = ['Title', 'Description / Story', 'Medium', 'Standard Size WxH (cm)']
KEEP_OFF = {'work in progress', 'archived'}
DEFAULT_ALT = 'Abstract black-and-white study of light, shadow and form.'


def val(rec, key):
    v = rec.get(key)
    s = '' if v is None else str(v).strip()
    return s or None


def first_image(rec):
    """First uploaded photo (register photo store), ignoring the site's own /artworks/ path."""
    for u in (val(rec, 'Image URLs') or '').splitlines():
        if IMAGE_HOST.match(u.strip()):
            return u.strip()
    return None


def text_sig(rec):
    return hashlib.sha1(json.dumps([val(rec, k) for k in TEXT_FIELDS]).encode()).hexdigest()[:16]


def slug_of(rec):
    s = val(rec, 'Website Slug / URL') or ''
    s = re.sub(r'^https?://[^/]+', '', s)
    return re.sub(r'^/?artworks/', '', s).strip('/') or None


def slugify(text):
    s = re.sub(r"[’']", '', text.lower())
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')[:80] or 'artwork'


def size_label(text):
    """'120x120', '120 x 120 cm', '120 × 120' -> '120 x 120 cm'; None if unreadable."""
    nums = re.findall(r'\d+(?:\.\d+)?', text or '')
    if len(nums) < 2:
        return None
    w, h = (int(round(float(n))) for n in nums[:2])
    return f'{max(w, h)} x {min(w, h)} cm' if w and h else None


def medium_of(rec):
    m = val(rec, 'Medium')
    return 'B&W photograph on canvas' if not m or m == 'Photograph on canvas' else m


def status_of(rec):
    st = (val(rec, 'Status') or '').lower()
    size = int(float(val(rec, 'Edition Size') or 50))
    sold = int(float(val(rec, 'Editions Sold') or 0))
    if st == 'sold out' or sold >= size:
        return 'sold'
    return 'reserved' if st == 'reserved' else 'available'


def save_photo(url, slug):
    if not IMAGE_HOST.match(url):
        raise ValueError(f'photo is not from the register store: {url}')
    with urllib.request.urlopen(url, timeout=60) as r:
        im = Image.open(io.BytesIO(r.read()))
    im = ImageOps.exif_transpose(im).convert('RGB')
    if im.width / im.height < 0.95:
        raise ValueError('portrait')
    big = im.copy()
    big.thumbnail((MAIN_EDGE, MAIN_EDGE), Image.LANCZOS)
    big.save(f'public/artworks/{slug}.jpg', quality=90, optimize=True, progressive=True)
    small = im.copy()
    small.thumbnail((THUMB_EDGE, THUMB_EDGE), Image.LANCZOS)
    small.save(f'public/artworks/{slug}-thumb.jpg', quality=86, optimize=True, progressive=True)
    return {'w': big.width, 'h': big.height}


def default_size(pixels):
    return '120 x 120 cm' if pixels['w'] / pixels['h'] < 1.05 else '200 x 100 cm'


def write_json(path, data):
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(data, f, indent=2 if path == CATALOG else 1, ensure_ascii=False)
        f.write('\n')


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    baseline = '--baseline' in sys.argv
    records = [r for r in json.load(open(args[0], encoding='utf-8'))
               if val(r, 'Artwork ID') and val(r, 'Title')]
    state = json.load(open(STATE, encoding='utf-8')) if os.path.exists(STATE) else {}
    catalog = json.load(open(CATALOG, encoding='utf-8'))
    art = catalog['artworks']
    by_slug = {a['slug']: a for a in art}

    if baseline:
        for r in records:
            if slug_of(r) in by_slug:
                state[val(r, 'Artwork ID')] = {'text': text_sig(r), 'image': first_image(r)}
        write_json(STATE, dict(sorted(state.items())))
        print(f'baseline recorded for {len(state)} works')
        return

    changes, touched = [], set()
    for r in records:
        rid = val(r, 'Artwork ID')
        title = ' '.join(val(r, 'Title').split())
        img = first_image(r)
        prev = state.get(rid, {})
        # New works have no Website Slug in the register; the state file remembers theirs.
        a = by_slug.get(slug_of(r) or prev.get('slug') or '')

        if a is None:
            if (val(r, 'Status') or '').lower() in KEEP_OFF:
                continue
            if not img:
                print(f'   skip new {rid} {title}: needs a photo')
                continue
            slug, k = slugify(title), 2
            base = slug
            while slug in by_slug:
                slug, k = f'{base}-{k}', k + 1
            try:
                pixels = save_photo(img, slug)
            except ValueError as e:
                print(f'   skip new {rid} {title}: {e}')
                changes.append(f'{title} not added (portrait photo)' if str(e) == 'portrait'
                               else f'{title} not added ({e})')
                continue
            a = {
                'slug': slug, 'title': title, 'image': f'/artworks/{slug}.jpg',
                'thumb': f'/artworks/{slug}-thumb.jpg', 'collection': COLLECTION,
                'editionSize': int(float(val(r, 'Edition Size') or 50)),
                'editionsSold': int(float(val(r, 'Editions Sold') or 0)),
                'status': status_of(r),
                'size': size_label(val(r, 'Standard Size WxH (cm)')) or default_size(pixels),
                'orientation': 'square' if pixels['w'] / pixels['h'] < 1.05 else 'landscape',
                'price': 0, 'medium': medium_of(r),
                'description': val(r, 'Description / Story') or '',
                'featured': False, 'pixels': pixels, 'alt': DEFAULT_ALT,
            }
            art.append(a)
            by_slug[slug] = a
            touched.add(slug)
            changes.append(f'added {title}')
            state[rid] = {'text': text_sig(r), 'image': img, 'slug': slug}
            continue

        did = []
        if img and img != prev.get('image'):
            try:
                a['pixels'] = save_photo(img, a['slug'])
                a['orientation'] = 'square' if a['pixels']['w'] / a['pixels']['h'] < 1.05 else 'landscape'
                did.append('photo')
            except ValueError as e:
                changes.append(f"{a['title']}: photo not used ({e})")
                img = prev.get('image')
        if text_sig(r) != prev.get('text'):
            a['title'] = title
            a['description'] = val(r, 'Description / Story') or a['description']
            a['medium'] = medium_of(r)
            new_size = size_label(val(r, 'Standard Size WxH (cm)'))
            if new_size and new_size != a['size']:
                a['size'] = new_size
            did.append('text')
        if did:
            touched.add(a['slug'])
            changes.append(f"{a['title']}: {' and '.join(did)}")
        state[rid] = {'text': text_sig(r), 'image': img, **({'slug': prev['slug']} if prev.get('slug') else {})}

    for c in catalog['collections']:
        c['count'] = sum(1 for a in art if a['collection'] == c['slug'])
    write_json(CATALOG, catalog)
    write_json(STATE, dict(sorted(state.items())))

    if changes:
        # Titles feed the mock-ups' alt text, so refresh the records of every touched work;
        # build-mockups only re-renders a picture when its photo or size changed.
        if touched:
            subprocess.run([sys.executable, 'scripts/build-mockups.py', '--only', ','.join(sorted(touched))], check=True)
    summary = '; '.join(changes) or 'no changes'
    print('PUBLISHED:', summary)
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as f:
            f.write(f'summary={summary[:900]}\n')


if __name__ == '__main__':
    main()
