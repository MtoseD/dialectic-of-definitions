#!/bin/sh
# Rebuilds the EB Garamond web fonts in site/assets/fonts from the upstream
# variable fonts in the Google Fonts repository, keeping every OpenType
# feature (real small caps, German locl, old-style figures).
#
# The finished woff2 files are committed, so this only needs to run when the
# font itself is updated. It needs Python 3 with fonttools and brotli:
#   python3 -m venv .venv && .venv/bin/pip install fonttools brotli
#   PYFTSUBSET=.venv/bin/pyftsubset sh scripts/subset-fonts.sh
set -eu

# Last commit touching ofl/ebgaramond in google/fonts (version 1.003).
COMMIT=f8c1d3d6cc75e30d77130bdcbfbff27e3b6233fe
BASE="https://raw.githubusercontent.com/google/fonts/$COMMIT/ofl/ebgaramond"
PYFTSUBSET=${PYFTSUBSET:-pyftsubset}
OUT=site/assets/fonts
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

curl -fsSL -o "$TMP/roman.ttf" "$BASE/EBGaramond%5Bwght%5D.ttf"
curl -fsSL -o "$TMP/italic.ttf" "$BASE/EBGaramond-Italic%5Bwght%5D.ttf"
curl -fsSL -o "$OUT/OFL.txt" "$BASE/OFL.txt"

# The same ranges Google Fonts uses, so each file is only downloaded by
# browsers when a page contains characters from it.
LATIN="U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD"
LATIN_EXT="U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF"
GREEK="U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF"
GREEK_EXT="U+1F00-1FFF"

# Features the site uses: kerning and marks, ligatures, the German locl
# forms, real small caps (smcp, c2sc) and figure styles. Swashes, historical
# forms and stylistic sets are left out, which roughly halves the size.
FEATURES="kern,mark,mkmk,ccmp,locl,liga,clig,calt,rlig,smcp,c2sc,onum,lnum,pnum,tnum,frac,numr,dnom,sups,subs,case,init,fina"

subset() { # subset name, unicode ranges
  for style in roman italic; do
    suffix=""
    [ "$style" = italic ] && suffix="-italic"
    "$PYFTSUBSET" "$TMP/$style.ttf" \
      --unicodes="$2" \
      --layout-features="$FEATURES" \
      --layout-scripts='*' \
      --name-IDs='*' \
      --name-languages='*' \
      --notdef-outline \
      --no-hinting \
      --flavor=woff2 \
      --output-file="$OUT/eb-garamond-$1$suffix.woff2"
  done
}

subset latin "$LATIN"
subset latin-ext "$LATIN_EXT"
subset greek "$GREEK"
subset greek-ext "$GREEK_EXT"

ls -l "$OUT"
