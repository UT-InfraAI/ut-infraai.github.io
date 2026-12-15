# InfraAI Research Blog

Source for the research blog of the [InfraAI Center](https://infraai.center) at The University of Texas at Austin.

The blog features work by InfraAI students and researchers, including:

- Ideas, experimental lessons, and interesting tangents that do not fit a standard research paper.
- Accessible explanations of research papers, with additional context and technical detail.

The site uses Jekyll with custom layouts and CSS. GitHub Pages builds and deploys
the site when changes are pushed to `main`.

## Local preview

With Ruby and Bundler installed:

```sh
bundle install
bundle exec jekyll serve --host 127.0.0.1 --port 4000
```

Open <http://localhost:4000>. Jekyll rebuilds the site when its source files change.

## Review a draft with local comments

The review server lets a reader select text on a rendered research post and
leave numbered notes for an editor or coding agent. Jekyll still builds the
site. The review server reads that build and adds the commenting interface
only to its own local responses.

Keep Jekyll running as described above. For future-dated or unpublished posts,
add `--future --unpublished` to the Jekyll command. For files in `_drafts/`,
also add `--drafts`. In a second terminal, from this repository, run

```sh
python3 _review/serve.py
```

Open <http://localhost:4001/> and choose the post. Port 4000 remains the
ordinary preview. Refresh after Jekyll rebuilds. The server requires Python
3.9 or newer and uses the standard library.

To review the sibling drafts repository, run Jekyll in that checkout instead.
From this public blog repository, point the review server at the drafts build

```sh
python3 _review/serve.py --site ../infraai-blog-drafts/_site
```

- Select text, choose **+ Comment**, and save with **Ctrl+Enter** or **Save comment**.
- Hover over a highlight to reveal its note in the open sidebar. Click a tile
  to jump to the passage. On smaller screens, open **Comments** to see the drawer.
- If the wording changes, a tile can still jump to the closest saved heading.
  If the heading disappeared too, the quote and note remain readable.
- The trash icon deletes immediately. **Undo** restores recent deletions in
  reverse order, up to 50, before reloading the page or restarting the server.

### For agents reviewing comments

Read `_review/comments.json` in this checkout, even when serving a sibling build.
Find the exact URL path under `posts`, including the trailing slash. Each note
has an ID, the selected quote, surrounding text, the reader's comment, and
for new notes the section anchors. Compare the quote with the current Markdown
before editing. A changed quote does not mean the concern has been resolved.
If the permalink changes, move the corresponding notes to the new path,
preserving IDs and any existing notes there.

Keep this file local and out of Git. Saving comments does not edit Markdown
or post to GitHub. Apply edits or publish feedback only as requested by the
reviewer. Use a separate copy of the data for destructive tests. Jekyll
excludes the `_review/` directory from the public site.

## Publishing a post

Copy `templates/post.md` to `_posts/YYYY-MM-DD-short-title.md`, fill in its
metadata, and write the post in Markdown. Posts appear on the landing page
automatically, newest first; no manual homepage tile is needed.
For work in progress, use `_drafts/short-title.md`
and preview with `bundle exec jekyll serve --drafts`.

The title, author, publication date, description, and tags are shown by the post
layout. Cover images and an original-source attribution are optional. Code
blocks, tables, figures, and footnotes use the shared article styles.

`_data/external_posts.yml` lists articles hosted elsewhere. Remove an external
entry when its edited version is published here to avoid a duplicate.

## Editing the design

- `index.html`: landing page.
- `_layouts/`: shared page and article layouts.
- `_includes/post-card.html`: an article in the landing-page list.
- `assets/css/site.css`: responsive styles and article typography.
- `assets/images/`: site-wide images only (e.g. the favicon).
- `assets/posts/<post-slug>/`: everything one post uses (cover, figures, data),
  e.g. `assets/posts/compcert-gcc-o2/cover.png`.
- Do not add images that contain the UTexas logo.

Review changes on localhost before pushing. Push only after Rohit's explicit OK.
