


function loadCategories(categories)
{
    const select = document.getElementById('category-select');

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
    for (const { subCategory } of products)
    {
        if (typeof subCategory !== 'string' || !subCategory.trim()) continue;

        const key = subCategory.toLowerCase();
        if (!subcategories.has(key)) subcategories.set(key, subCategory);
    }

    const values = [...subcategories.values()].sort((a, b) => a.localeCompare(b));
    select.append(...values.map(value => new Option(value, value)));
    select.disabled = values.length === 0;
}
