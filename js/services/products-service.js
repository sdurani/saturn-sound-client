let productService;

class ProductService {

    latestSearch = 0;


    filter = {
        cat: undefined,
        minPrice: undefined,
        maxPrice: undefined,
        subCategory: undefined
    };

    queryString()
    {
        const params = new URLSearchParams();
        for (const [name, value] of Object.entries(this.filter))
        {
            if (value !== undefined && value !== '') params.set(name, value);
        }

        const query = params.toString();
        return query ? `?${query}` : '';
    }

    constructor()
    {
        this.photosReady = axios.get('./images/products/photos.json')
            .then(response => new Set(response.data))
            .catch(() => null);
    }

    // Record names are stored as "Artist - Title". Accessories have no artist.
    splitName(name)
    {
        const separator = name.indexOf(' - ');
        if (separator === -1) return { artist: '', title: name };

        return { artist: name.slice(0, separator), title: name.slice(separator + 3) };
    }

    async loadCover(image, fileName)
    {
        const photos = await this.photosReady;
        if (!image.isConnected) return;

        const showUnavailable = () => {
            const message = document.createElement('span');
            message.className = 'small text-muted align-self-center';
            message.textContent = 'Cover unavailable';
            image.replaceWith(message);
        };

        const validName = typeof fileName === 'string' && /^[^/\x5c]+[.](avif|gif|jpe?g|png|webp)$/i.test(fileName);
        if (!validName || fileName === 'no-image.jpg' || (photos && !photos.has(fileName)))
        {
            showUnavailable();
            return;
        }

        image.addEventListener('error', showUnavailable, { once: true });
        image.addEventListener('click', () => showImageDetailForm(image.alt, image.src));
        image.src = `./images/products/${encodeURIComponent(fileName)}`;
    }

    addCategoryFilter(cat)
    {
        if(cat == 0) this.clearCategoryFilter();
        else this.filter.cat = cat;
    }
    addMinPriceFilter(price)
    {
        if(price == 0 || price == "") this.clearMinPriceFilter();
        else this.filter.minPrice = price;
    }
    addMaxPriceFilter(price)
    {
        if (price === '') this.clearMaxPriceFilter();
        else this.filter.maxPrice = price;
    }
    addSubcategoryFilter(subCategory)
    {
        if(subCategory == "") this.clearSubcategoryFilter();
        else this.filter.subCategory = subCategory;
    }

    clearCategoryFilter()
    {
        this.filter.cat = undefined;
    }
    clearMinPriceFilter()
    {
        this.filter.minPrice = undefined;
    }
    clearMaxPriceFilter()
    {
        this.filter.maxPrice = undefined;
    }
    clearSubcategoryFilter()
    {
        this.filter.subCategory = undefined;
    }

    resetFilters()
    {
        this.clearCategoryFilter();
        this.clearMinPriceFilter();
        this.clearMaxPriceFilter();
        this.clearSubcategoryFilter();
    }

    async search(onProductsLoaded)
    {
        const results = document.getElementById('catalog-results');
        if (!results) return;

        const searchId = ++this.latestSearch;
        const shouldRender = () => results.isConnected && searchId === this.latestSearch;
        const query = this.queryString();
        const url = `${config.baseUrl}/products${query}`;
        showCatalogStatus(results, 'Loading products…');

        try
        {
            const { data: products } = await axios.get(url);
            if (!results.isConnected) return;

            onProductsLoaded?.(products);
            if (!shouldRender()) return;

            const data = {
                products: products.map(product => ({ ...product, ...this.splitName(product.name) })),
                noMatches: products.length === 0 && Boolean(query),
                catalogEmpty: products.length === 0 && !query
            };

            const rendered = await templateBuilder.build('product', data, results.id, () => {
                for (const image of results.querySelectorAll('img[data-cover]')) this.loadCover(image, image.dataset.cover);
                this.enableButtons();
            }, shouldRender);
            if (rendered) return;
        }
        catch (error)
        {
            console.log(error);
        }

        if (shouldRender())
        {
            const retry = onProductsLoaded ? loadHome : () => this.search();
            showCatalogStatus(results, 'Could not load products.', retry);
        }
    }

    enableButtons()
    {
        const buttons = [...document.querySelectorAll(".add-button")];

        if(userService.isLoggedIn())
        {
            buttons.forEach(button => {
                button.classList.remove("invisible")
            });
        }
        else
        {
            buttons.forEach(button => {
                button.classList.add("invisible")
            });
        }
    }

}





document.addEventListener('DOMContentLoaded', () => {
    productService = new ProductService();

});
