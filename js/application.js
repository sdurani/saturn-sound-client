
let currentPage = 'shop';

function setCurrentPage(page)
{
    currentPage = page;
    highlightCurrentPage();
}

function highlightCurrentPage()
{
    for (const link of document.querySelectorAll('header [data-page]'))
    {
        link.classList.toggle('current', link.dataset.page === currentPage);
    }
}

function showLoginForm()
{
    templateBuilder.build('login-form', {}, 'login');
}

function hideModalForm()
{
    templateBuilder.clear('login');
}

async function login(event)
{
    event.preventDefault();

    const form = event.currentTarget;
    const submit = form.querySelector('button[type="submit"]');
    if (submit.disabled) return;

    const errorMessage = form.querySelector('#login-error');
    const username = form.elements.username.value;
    const password = form.elements.password.value;
    submit.disabled = true;
    errorMessage.textContent = '';

    try
    {
        const user = await userService.authenticate(username, password);
        if (!form.isConnected) return;

        userService.startSession(user);
        hideModalForm();
    }
    catch (error)
    {
        if (!form.isConnected) return;

        if (error.response?.status === 401)
        {
            errorMessage.textContent = 'Incorrect username or password. Try again.';
            form.elements.password.value = '';
            form.elements.password.focus();
        }
        else
        {
            errorMessage.textContent = 'Sign-in is unavailable. Try again.';
        }
    }
    finally
    {
        if (form.isConnected) submit.disabled = false;
    }
}

function showImageDetailForm(product, imageUrl)
{
    const imageDetail = {
        name: product,
        imageUrl: imageUrl
    };

    templateBuilder.build('image-detail',imageDetail,'login')
}

function showCatalogStatus(target, message, retry)
{
    const notice = document.createElement('div');
    notice.className = 'catalog-empty';
    const text = document.createElement('p');
    text.setAttribute('role', 'status');
    text.textContent = message;
    notice.appendChild(text);

    if (retry)
    {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn btn-outline-secondary';
        button.textContent = 'Retry';
        button.addEventListener('click', retry);
        notice.appendChild(button);
    }

    target.replaceChildren(notice);
    return notice;
}

async function loadHome()
{
    setCurrentPage('shop');
    const main = document.getElementById('main');
    const loading = showCatalogStatus(main, 'Loading catalog…');

    const mounted = await templateBuilder.build('home', {}, 'main', null, () => loading.isConnected);
    if (!mounted)
    {
        if (loading.isConnected) showCatalogStatus(main, 'Could not open the catalog.', loadHome);
        return;
    }

    productService.resetFilters();
    const categorySelect = document.getElementById('category-select');
    const categoriesRequest = categoryService.getAllCategories(categories => loadCategories(categorySelect, categories));
    productService.search(products => {
        if (!categorySelect.isConnected) return;
        loadPriceFilters(products);
        categoriesRequest.then(categories => {
            if (categorySelect.isConnected && categories)
            {
                loadGenreAndColorFilters(products, categories, categorySelect.value);
                categorySelect.disabled = false;
            }
        });
    });
}

function editProfile()
{
    profileService.loadProfile();
}

function saveProfile()
{
    const firstName = document.getElementById("firstName").value;
    const lastName = document.getElementById("lastName").value;
    const phone = document.getElementById("phone").value;
    const email = document.getElementById("email").value;
    const address = document.getElementById("address").value;
    const city = document.getElementById("city").value;
    const state = document.getElementById("state").value;
    const zip = document.getElementById("zip").value;

    const profile = {
        firstName,
        lastName,
        phone,
        email,
        address,
        city,
        state,
        zip
    };

    profileService.updateProfile(profile);
}

function showCart()
{
    setCurrentPage('cart');
    cartService.loadCartPage();
}

function clearCart()
{
    cartService.clearCart();
    cartService.loadCartPage();
}

function setCategory(control)
{
    productService.addCategoryFilter(control.value);
    productService.addSubcategoryFilter(updateSubcategoryControls(control.value));
    productService.search();

}

function setSubcategory(control)
{
    const otherId = control.id === 'color-select' ? 'subcategory-select' : 'color-select';
    const other = document.getElementById(otherId);
    if (control.value) other.value = '';
    productService.addSubcategoryFilter(control.value || other.value);
    productService.search();

}

function previewPriceRange(control)
{
    const min = document.getElementById('min-price');
    const max = document.getElementById('max-price');
    if (min.valueAsNumber > max.valueAsNumber)
    {
        control.value = control === min ? max.value : min.value;
    }

    const noMaximum = max.value === max.max;
    const maxLabel = noMaximum ? 'No limit' : `$${max.value}`;
    document.getElementById('min-price-display').textContent = `$${min.value}`;
    document.getElementById('max-price-display').textContent = maxLabel;
    max.setAttribute('aria-valuetext', maxLabel);

    return { minPrice: min.value, maxPrice: noMaximum ? '' : max.value };
}

function setPriceRange(control)
{
    const { minPrice, maxPrice } = previewPriceRange(control);
    productService.addMinPriceFilter(minPrice);
    productService.addMaxPriceFilter(maxPrice);
    productService.search();
}

function closeError(control)
{
    setTimeout(() => {
        control.click();
    },3000);
}

document.addEventListener('DOMContentLoaded', () => {

    loadHome();
});
