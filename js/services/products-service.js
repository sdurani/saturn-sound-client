let productService;

// Shown on the home page in this order. Names must match the database.
const featuredNames = [
    'SZA - Ctrl Vinyl',
    'The Smashing Pumpkins - Siamese Dream Vinyl',
    'Clairo - Charm Vinyl'
];

class ProductService {

    latestSearch = 0;
    products = null;
    searchText = '';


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

    setSearchText(text)
    {
        this.searchText = text.trim();
        // While a request is loading, its results will use the new text.
        if (this.products) this.showResults();
    }

    // Ignore capital letters and accents, so "motorhead" finds "Motörhead".
    normalizeText(text)
    {
        return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
    }

    findMatches()
    {
        const words = this.normalizeText(this.searchText).split(/\s+/);
        return this.products.filter(product => {
            const name = this.normalizeText(product.name);
            return words.every(word => name.includes(word));
        });
    }

    async getAllProducts()
    {
        const { data: products } = await axios.get(`${config.baseUrl}/products`);
        return products;
    }

    async search(isFirstLoad = false)
    {
        const results = document.getElementById('catalog-results');
        if (!results) return;

        const searchId = ++this.latestSearch;
        this.products = null;
        // The first load fills the page. Later ones keep the filters in place.
        showLoading(results, isFirstLoad);

        try
        {
            const { data: products } = await axios.get(`${config.baseUrl}/products${this.queryString()}`);
            if (!results.isConnected || searchId !== this.latestSearch) return;

            this.products = products;
            await this.showResults();
        }
        catch (error)
        {
            console.log(error);
            if (results.isConnected && searchId === this.latestSearch)
            {
                const retry = isFirstLoad
                    ? () => loadShop(shopView, { keepSearch: true })
                    : () => this.search();
                showCatalogStatus(results, 'Could not load products.', retry);
            }
        }
    }

    async showResults()
    {
        const results = document.getElementById('catalog-results');
        if (!results) return;

        const searchId = ++this.latestSearch;
        const shouldRender = () => results.isConnected && searchId === this.latestSearch;
        const matches = this.findMatches();
        const isFiltered = Boolean(this.queryString() || this.searchText);
        const rendered = await this.renderCards(results, matches, isFiltered, shouldRender);
        if (!rendered && shouldRender()) showCatalogStatus(results, 'Could not load products.', () => this.search());
    }

    // Records already say what they are by their sleeve, so the card drops "Vinyl" from the title.
    cardData(product)
    {
        const { artist, title } = this.splitName(product.name);
        const isVinyl = product.categoryId === 1;
        return { ...product, artist, title: isVinyl ? title.replace(/ Vinyl(?=$| \()/, '') : title, kind: isVinyl ? 'is-vinyl' : '' };
    }

    renderCards(target, products, isFiltered, shouldRender)
    {
        const data = {
            products: products.map(product => this.cardData(product)),
            noMatches: products.length === 0 && isFiltered,
            catalogEmpty: products.length === 0 && !isFiltered
        };

        return templateBuilder.build('product', data, target.id, () => {
            for (const image of target.querySelectorAll('img[data-cover]')) this.loadCover(image, image.dataset.cover);
        }, shouldRender);
    }

    async loadFeatured()
    {
        const target = document.getElementById('featured-records');
        if (!target) return;

        showLoading(target);
        let rendered = false;

        try
        {
            const products = await this.getAllProducts();
            const featured = featuredNames
                .map(name => products.find(product => product.name === name))
                .filter(Boolean);
            rendered = await this.renderCards(target, featured, false, () => target.isConnected);
        }
        catch (error)
        {
            console.log(error);
        }

        if (!rendered && target.isConnected)
        {
            showCatalogStatus(target, 'Could not load featured records.', () => this.loadFeatured());
        }
    }

    async loadProduct(productId)
    {
        const main = document.getElementById('main');
        const loading = showLoading(main, true);
        const isCurrent = () => loading.isConnected;
        let rendered = false;

        try
        {
            const { data: product } = await axios.get(`${config.baseUrl}/products/${productId}`);
            const data = { ...product, ...this.splitName(product.name) };
            rendered = await templateBuilder.build('product-detail', data, 'main', () => {
                this.loadCover(main.querySelector('img[data-cover]'), product.imageUrl);
                this.enableButtons();
            }, isCurrent);
        }
        catch (error)
        {
            if (isCurrent() && error.response?.status === 404)
            {
                showCatalogStatus(main, 'This product is no longer available.');
                return;
            }
            console.log(error);
        }

        if (!rendered && isCurrent())
        {
            showCatalogStatus(main, 'Could not load this product.', () => this.loadProduct(productId));
        }
    }

    enableButtons()
    {
        const loggedIn = userService.isLoggedIn();
        document.querySelector('.add-button')?.classList.toggle('hidden', !loggedIn);
        document.querySelector('.sign-in-button')?.classList.toggle('hidden', loggedIn);
    }

}





document.addEventListener('DOMContentLoaded', () => {
    productService = new ProductService();

});
