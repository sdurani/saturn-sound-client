


function loadCategories(select, categories)
{
    if (!select.isConnected) return;

    categories.forEach(c => {
        const option = document.createElement('option');
        option.setAttribute('value', c.categoryId);
        option.innerText = c.name;
        select.appendChild(option);
    })
}

function loadSubcategories(select, products)
{
    if (!select?.isConnected) return;

    const subcategories = new Map();
    const categoryIds = new Set();
    for (const { categoryId, subCategory } of products)
    {
        if (typeof subCategory !== 'string' || !subCategory.trim()) continue;

        categoryIds.add(categoryId);
        const key = subCategory.toLowerCase();
        if (!subcategories.has(key)) subcategories.set(key, subCategory);
    }

    const values = [...subcategories.values()].sort((a, b) => a.localeCompare(b));
    select.append(...values.map(value => new Option(value, value)));
    select.dataset.categoryIds = [...categoryIds].join(',');
}

function loadGenreAndColorFilters(products, categories, categoryId)
{
    // The API uses subCategory for album genres and accessory colors.
    const musicIds = new Set(categories
        .filter(category => ['vinyl records', 'cds'].includes(category.name.toLowerCase()))
        .map(category => category.categoryId));
    const accessoryIds = new Set(categories
        .filter(category => category.name.toLowerCase() === 'music accessories')
        .map(category => category.categoryId));

    loadSubcategories(document.getElementById('subcategory-select'),
        products.filter(product => musicIds.has(product.categoryId)));
    loadSubcategories(document.getElementById('color-select'),
        products.filter(product => accessoryIds.has(product.categoryId)));
    updateSubcategoryControls(categoryId);
}

function updateSubcategoryControls(categoryId)
{
    const genre = document.getElementById('subcategory-select');
    const color = document.getElementById('color-select');
    for (const select of [genre, color])
    {
        const categoryIds = select.dataset.categoryIds?.split(',');
        select.disabled = select.options.length < 2 ||
            (categoryId !== '0' && !categoryIds?.includes(categoryId));
        if (select.disabled) select.value = '';
    }
    return genre.value || color.value;
}

function loadPriceFilters(products)
{
    const ceiling = products.reduce((highest, { price }) =>
        Number.isFinite(price) ? Math.max(highest, Math.ceil(price)) : highest, 1);
    const min = document.getElementById('min-price');
    const max = document.getElementById('max-price');
    min.max = max.max = String(ceiling);
    max.value = max.max;
    min.disabled = max.disabled = false;
}
