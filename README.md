# CatalogCraft

Praveen Kumar’s interactive ecommerce portfolio. The sample catalog demonstrates product listing, catalog management, theme customization, and product-page building.

## Run locally

Open `dist/index.html` or serve `dist` with any static web server. For example, run `python -m http.server 8000 --directory dist` and open http://localhost:8000. No dependencies, build step, or API keys are required.

## GitHub Pages

Upload the repository contents to GitHub. To publish from a branch without a workflow, copy the contents of `dist` into a `docs` directory, commit it, and choose the branch and `/docs` in the repository’s Pages settings.

## Demo workflow

1. Add or edit a listing using its name, category, SKU, price, inventory, description, and product image.
2. Set it to Active to include it in the storefront. Draft products remain in the admin catalog.
3. Apply a theme preset or customize store branding, colors, typography, and layout.
4. In Page builder, select a product and add, edit, reorder, or remove content sections. Save the page and open it from the storefront.
5. Try the demo cart. It respects the stock saved in the catalog.

Products, saved pages, theme settings, and the cart use browser local storage. Clearing site data restores the samples. Visitors on other browsers start with the sample catalog. The demo has no Shopify account integration, shared database, or real checkout.

## Storefront and checkout

The searchable storefront supports category and price sorting, product galleries, variant choices, saved items, delivery estimates, and a quantity-aware cart. To add gallery images, paste up to eight HTTPS image URLs into a listing. The original image remains the primary image.

Use **Add to cart** for a multi-product checkout or **Buy now** for a single product. The demo checkout uses prefilled sample delivery details. It records the selected products against demo inventory in this browser and displays a confirmation for the current session. It does not save delivery details, process payments, or create shipments.
