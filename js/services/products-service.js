let productService;

class ProductService {

    latestSearch = 0;
    products = null;
    searchText = '';
    sortOrder = 'newest';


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
        // The cover art is also printed on the record's label.
        image.addEventListener('load', () => {
            image.closest('.tile, .detail-cover')?.style.setProperty('--label-art', `url("${image.src}")`);
        });
        image.addEventListener('click', () => showImageDetailForm(image.alt, image.src));
        image.loading = 'lazy';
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

    setSortOrder(order)
    {
        this.sortOrder = order;
        if (this.products) this.showResults();
    }

    // The API returns every match, so the page can sort them itself.
    sortProducts(products)
    {
        if (this.sortOrder === 'price-low') return [...products].sort((a, b) => a.price - b.price);
        if (this.sortOrder === 'price-high') return [...products].sort((a, b) => b.price - a.price);
        if (this.sortOrder === 'artist' || this.sortOrder === 'artist-reverse')
        {
            // Accessories have no artist, so they sort by their name.
            const key = product => {
                const { artist, title } = this.splitName(product.name);
                return artist ? `${artist} ${title}` : title;
            };
            const direction = this.sortOrder === 'artist' ? 1 : -1;
            return [...products].sort((a, b) => direction * key(a).localeCompare(key(b)));
        }
        return this.newestFirst(products);
    }

    showCount(products)
    {
        const count = document.getElementById('result-count');
        if (!count) return;

        const allRecords = products.every(product => product.categoryId !== 3);
        const word = allRecords ? 'record' : 'item';
        count.textContent = products.length === 1 ? `1 ${word}` : `${products.length} ${word}s`;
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
        document.getElementById('result-count').textContent = '';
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
        const matches = this.sortProducts(this.findMatches());
        this.showCount(matches);
        const isFiltered = Boolean(this.queryString() || this.searchText);
        const rendered = await this.renderCards(results, matches, isFiltered, shouldRender);
        if (!rendered && shouldRender()) showCatalogStatus(results, 'Could not load products.', () => this.search());
    }

    // Records already say what they are by their sleeve, so the card drops "Vinyl" from the title.
    cardData(product)
    {
        const { artist, title } = this.splitName(product.name);
        const isVinyl = product.categoryId === 1;
        return { ...product, note: product.note ?? '', artist, title: isVinyl ? title.replace(/ Vinyl(?=$| \()/, '') : title, kind: isVinyl ? 'is-vinyl' : '' };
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

    // Product ids count up, so the highest ones were added last.
    newestFirst(products)
    {
        return [...products].sort((a, b) => b.productId - a.productId);
    }

    async loadNewest()
    {
        const target = document.getElementById('newest-records');
        if (!target) return;

        showLoading(target);
        let rendered = false;

        try
        {
            const products = await this.getAllProducts();
            const records = products.filter(product => product.categoryId === 1);
            const newest = this.newestFirst(records).slice(0, 4);
            rendered = await this.renderCards(target, newest, false, () => target.isConnected);
        }
        catch (error)
        {
            console.log(error);
        }

        if (!rendered && target.isConnected)
        {
            showCatalogStatus(target, 'Could not load the newest records.', () => this.loadNewest());
        }
    }

    // Shows the picks listed in staff-picks.js, in that order. A pick the shop no longer sells is skipped.
    async loadStaffPicks()
    {
        const target = document.getElementById('staff-picks');
        if (!target) return;

        showLoading(target);
        let rendered = false;

        try
        {
            const products = await this.getAllProducts();
            const picks = staffPicks.flatMap(({ name, note }) => {
                const product = products.find(candidate => candidate.name === name);
                return product ? [{ ...product, note }] : [];
            });
            if (!picks.length)
            {
                target.closest('section').remove();
                return;
            }
            rendered = await this.renderCards(target, picks, false, () => target.isConnected);
        }
        catch (error)
        {
            console.log(error);
        }

        if (!rendered && target.isConnected)
        {
            showCatalogStatus(target, 'Could not load the staff picks.', () => this.loadStaffPicks());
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
            const kinds = { 1: 'is-vinyl', 2: 'is-cd' };
            const data = { ...product, ...this.splitName(product.name), kind: kinds[product.categoryId] ?? '' };
            rendered = await templateBuilder.build('product-detail', data, 'main', () => {
                this.loadCover(main.querySelector('img[data-cover]'), product.imageUrl);
                this.enableButtons();
                this.loadTracks(productId);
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

    // Accessories have no songs, so their page shows no tracklist.
    async loadTracks(productId)
    {
        const target = document.getElementById('tracklist');

        try
        {
            const { data: tracks } = await axios.get(`${config.baseUrl}/products/${productId}/tracks`);
            if (!tracks.length || !target.isConnected) return;

            const totalSeconds = tracks.reduce((sum, track) => sum + track.durationSeconds, 0);
            const songs = tracks.length === 1 ? '1 song' : `${tracks.length} songs`;
            const data = {
                summary: `${songs}, ${Math.round(totalSeconds / 60)} min`,
                tracks: tracks.map(track => ({
                    ...track,
                    previewUrl: track.previewUrl ?? '',
                    noPreview: !track.previewUrl,
                    length: this.formatLength(track.durationSeconds)
                }))
            };
            await templateBuilder.build('tracklist', data, target.id, null, () => target.isConnected);
        }
        catch (error)
        {
            // The rest of the page still works without the songs.
            console.log(error);
        }
    }

    // Turns 259 seconds into 4:19.
    formatLength(seconds)
    {
        const minutes = Math.floor(seconds / 60);
        const remaining = String(seconds % 60).padStart(2, '0');
        return `${minutes}:${remaining}`;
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
