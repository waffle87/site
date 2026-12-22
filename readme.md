Source files for [pngu.org](https://pngu.org)

## Photos

`photos.html` displays whatever is in `photos/`. The page reads `photos.json`.

To add photos:

1. Upload images into `photos/` on the server.
1. Regenerate the index from the site root: `python3 generate_photos.py`

For local hosting, content must be served over HTTP (`python -m http.server 8000`).
