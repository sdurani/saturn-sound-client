let productService;

class ProductService {

    photos = [];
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

    constructor() {

        //load list of photos into memory
        axios.get("./images/products/photos.json")
            .then(response => {
                this.photos = response.data;
            });
    }

    hasPhoto(photo){
        return this.photos.filter(p => p == photo).length > 0;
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

    search(onProductsLoaded)
    {
        const results = document.getElementById('catalog-results');
        if (!results) return;

        const searchId = ++this.latestSearch;
        const shouldRender = () => results.isConnected && searchId === this.latestSearch;
        const query = this.queryString();
        const url = `${config.baseUrl}/products${query}`;

        axios.get(url)
             .then(response => {
                 if (!results.isConnected) return;

                 const products = response.data;
                 onProductsLoaded?.(products);
                 if (!shouldRender()) return;

                 const data = {
                     products,
                     noMatches: products.length === 0 && Boolean(query),
                     catalogEmpty: products.length === 0 && !query
                 };

                 data.products.forEach(product => {
                     console.log(product)

                     if(!this.hasPhoto(product.imageUrl))
                     {
                         product.imageUrl = "no-image.jpg";
                     }
                 })

                 templateBuilder.build('product', data, results.id, this.enableButtons, shouldRender);

             })
            .catch(error => {
                if (!shouldRender()) return;

                console.log(error);

                const data = {
                    error: "Searching products failed."
                };

                templateBuilder.append("error", data, "errors")
            });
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
