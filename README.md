# Tecxodus website

Static showcase site for Tecxodus logistics and warehousing services in Aïn Sebaâ, Casablanca.

## Contents

- index.html: homepage and service showcase
- blog/: 216 articles with contextual links and metadata
- entreposage-casablanca/: service page for Tecxodus warehousing in Casablanca
- sitemap.xml, robots.txt: search crawler files
- llms.txt, llms-full.txt: AI crawler and language-model discovery files
- wordpress/tecxodus-wordpress-import-120-articles.xml: WordPress WXR import with 120 posts set to draft
- editorial/: source drafts and SEO/GEO internal-linking plan

## Recent site improvements

- The homepage strengthens Tecxodus's positioning for 3PL logistics, outsourced warehousing, stock management, order preparation, and delivery in Casablanca.
- The FAQ addresses common 3PL and partial-outsourcing questions for visitors and search engines.
- A dedicated Casablanca warehousing page is linked from the homepage, blog index, and articles.
- The site includes client references and video content; client logos are published with Tecxodus's authorization.
- The warehouse simulator uses a 100-pallet example as an indicative layout estimate. Its space and volume figures must be validated against the actual goods, handling equipment, and site plan before use as an operating specification or quotation.

## Publishing

The HTML site is deployed on Vercel from the `main` branch. The blog index and the articles listed in `scripts/blog-www-slugs.json` are served on `https://www.tecxodus.com/blog/`; the other articles stay on `https://blog.tecxodus.com/`. `vercel.json` redirects each URL to its single public address.

`scripts/move-blog-to-www.mjs` applies this split (links, canonicals, sitemaps, routes) and sets the office-by-profession pages to `noindex`. Run it after any other generator and after merging another branch, then run `scripts/check-blog-move.mjs`. If generated pages conflict in a merge, keep the other branch's version and run both scripts again.

`scripts/generate-price-articles.mjs` builds the 3PL price and AMMPS cost articles from `editorial/prix-3pl/` and the logistics news articles from `editorial/actu-2027/`. It also updates every public article counter (blog, home page, `llms.txt`). All amounts come from `editorial/prix-3pl/tarifs.json`: change a rate there, run the generator, then the two scripts above. Run it again after `generate-ammps-articles.mjs`, which rewrites the AMMPS hub.

The root sitemap is an index: `sitemap-main.xml` lists the company pages, `sitemap-blog.xml` the articles on www, and the blog host serves its own `sitemap.xml` and `robots.txt`. The production blog subdomain is connected to Vercel; the domain DNS is managed at Porkbun. Do not change production DNS records without checking the current Vercel domain configuration and Porkbun zone first.

The WordPress WXR file imports the articles as drafts; review them in WordPress before publishing. It remains separate from this static site and does not control the blog subdomain.

The static blog lists its article count on `/blog/` (updated by the generator). It includes 90 guides added in October 2026: 50 operational guides and 40 articles about the Tecxodus offer. The separate WordPress WXR file remains the original 120 draft posts and does not include these static articles.

The blog sitemap lists only the indexable articles that remain on `blog.tecxodus.com`. The root sitemap index references both the main-site sitemap and the blog sitemap; both are submitted and accepted in Google Search Console.

## Content and imagery notes

The 20 new technical/contract articles include illustrative stock images loaded from Pexels. They do not depict Tecxodus's actual warehouse. Productivity examples are teaching assumptions, not measured Tecxodus results. Any prices shown in the national comparison guide are third-party property-rental listing references, not 3PL service prices or Tecxodus tariffs. Confirm commercial rates, capacity and service limits with operations before quoting them.
